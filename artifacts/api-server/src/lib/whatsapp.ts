import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  type WASocket,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import { logger } from "./logger";
import path from "path";
import { EventEmitter } from "events";

export type WaStatus = "disconnected" | "connecting" | "qr" | "connected";

interface WaState {
  status: WaStatus;
  qr: string | null;
  phoneNumber: string | null;
}

export interface CheckResult {
  status: "BANNED" | "SAFE" | "UNKNOWN";
  reason: string | null;
  banType: string | null;
}

class WhatsAppManager extends EventEmitter {
  private sock: WASocket | null = null;
  private state: WaState = { status: "disconnected", qr: null, phoneNumber: null };
  private authDir: string;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    super();
    this.authDir = path.join(process.cwd(), ".wa-auth");
  }

  getState(): WaState {
    return { ...this.state };
  }

  private setState(partial: Partial<WaState>) {
    this.state = { ...this.state, ...partial };
    this.emit("state", this.state);
  }

  async connect() {
    if (this.sock) {
      try { this.sock.end(undefined); } catch { /* ignore */ }
      this.sock = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.setState({ status: "connecting", qr: null });

    const { state, saveCreds } = await useMultiFileAuthState(this.authDir);
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
      version,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, logger as Parameters<typeof makeCacheableSignalKeyStore>[1]),
      },
      printQRInTerminal: false,
      logger: logger as Parameters<typeof makeWASocket>[0]["logger"],
      browser: ["LxZy Ban Checker", "Chrome", "120.0.0"],
      connectTimeoutMs: 60_000,
      defaultQueryTimeoutMs: 30_000,
      generateHighQualityLinkPreview: false,
      syncFullHistory: false,
    });

    this.sock = sock;

    sock.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        const QRCode = (await import("qrcode")).default;
        const dataUrl = await QRCode.toDataURL(qr, { margin: 2, width: 256 });
        this.setState({ status: "qr", qr: dataUrl });
        logger.info("WhatsApp QR code ready");
      }

      if (connection === "open") {
        const phone = sock.user?.id?.split(":")[0] ?? null;
        this.setState({ status: "connected", qr: null, phoneNumber: phone });
        logger.info({ phone }, "WhatsApp connected");
      }

      if (connection === "close") {
        const err = (lastDisconnect?.error as Boom)?.output?.statusCode;
        const shouldReconnect = err !== DisconnectReason.loggedOut;
        logger.info({ err, shouldReconnect }, "WhatsApp connection closed");

        if (shouldReconnect) {
          this.setState({ status: "connecting", qr: null });
          this.reconnectTimer = setTimeout(() => this.connect(), 5000);
        } else {
          this.setState({ status: "disconnected", qr: null, phoneNumber: null });
        }
      }
    });

    sock.ev.on("creds.update", saveCreds);
  }

  async checkNumber(e164: string): Promise<CheckResult> {
    if (!this.sock || this.state.status !== "connected") {
      return { status: "UNKNOWN", reason: "WhatsApp session not connected — scan QR code in Settings", banType: null };
    }

    const sock = this.sock;

    try {
      // ── Signal 1: Is the number registered on WhatsApp? ────────────────
      // Pass E.164 phone number directly (Baileys handles JID conversion)
      const waResults = await sock.onWhatsApp(e164);
      const waResult = waResults?.[0];

      if (!waResult?.exists) {
        // Number not in WhatsApp registry at all — definitely banned or never registered
        return {
          status: "BANNED",
          reason: "Account not found on WhatsApp",
          banType: "Permanent",
        };
      }

      // Number exists in registry — now run deeper signals
      const jid = waResult.jid;
      let bannedSignals = 0;
      let safeSignals = 0;

      // ── Signal 2: Fetch user status / about text ───────────────────────
      // Banned accounts often have errors fetching their status.
      // Normal accounts with privacy OFF also have errors — weight accordingly.
      try {
        await sock.fetchStatus(jid);
        safeSignals += 1; // Successfully fetched status = account likely active
      } catch (err: unknown) {
        const code = (err as { output?: { statusCode?: number }; message?: string })?.output?.statusCode;
        const msg = String((err as { message?: string })?.message ?? "");
        // 404 "item-not-found" is a strong banned signal — very unusual for non-banned
        if (code === 404 || msg.includes("item-not-found")) {
          bannedSignals += 2;
        }
        // 401 "not-authorized" could be ban or privacy
        if (code === 401 || msg.includes("not-authorized")) {
          bannedSignals += 1;
        }
      }

      // ── Signal 3: Fetch profile picture ───────────────────────────────
      // Banned accounts can't have a profile picture. Note: privacy settings
      // also block this, so only count "item-not-found" as a strong signal.
      try {
        await sock.getProfilePictureUrl(jid, "image");
        safeSignals += 1; // Has profile picture — active account
      } catch (err: unknown) {
        const code = (err as { output?: { statusCode?: number }; message?: string })?.output?.statusCode;
        const msg = String((err as { message?: string })?.message ?? "");
        if (code === 404 || msg.includes("item-not-found")) {
          bannedSignals += 2; // Strong ban signal
        }
        // Regular privacy errors (401/403) are neutral — don't count them
      }

      // ── Signal 4: Presence subscription ───────────────────────────────
      // Try to subscribe to the number's presence. Banned accounts may return
      // specific errors or never respond.
      try {
        await sock.presenceSubscribe(jid);
        // Successfully subscribed — account is reachable
        safeSignals += 1;
      } catch (err: unknown) {
        const msg = String((err as { message?: string })?.message ?? "");
        if (msg.includes("not-authorized") || msg.includes("forbidden")) {
          bannedSignals += 1;
        }
      }

      logger.info({ jid, bannedSignals, safeSignals }, "Ban check signals");

      // ── Decision ──────────────────────────────────────────────────────
      // Need at least 3 banned signals AND more banned than safe signals
      if (bannedSignals >= 3 && bannedSignals > safeSignals) {
        return { status: "BANNED", reason: "Account access restricted", banType: "Detected" };
      }
      if (bannedSignals >= 4) {
        return { status: "BANNED", reason: "Violation Detected", banType: "Permanent" };
      }

      // Account is registered and accessible
      return { status: "SAFE", reason: null, banType: null };
    } catch (err) {
      logger.error({ err }, "onWhatsApp check failed");
      return { status: "UNKNOWN", reason: "Check failed — try again", banType: null };
    }
  }

  async disconnect() {
    if (this.sock) {
      try { await this.sock.logout(); } catch { /* ignore */ }
      this.sock = null;
    }
    this.setState({ status: "disconnected", qr: null, phoneNumber: null });
  }
}

export const waManager = new WhatsAppManager();
