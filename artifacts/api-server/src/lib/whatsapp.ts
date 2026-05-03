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

  async checkNumber(e164: string): Promise<"BANNED" | "SAFE" | "UNKNOWN"> {
    if (!this.sock || this.state.status !== "connected") {
      return "UNKNOWN";
    }
    try {
      const digits = e164.replace(/[^\d]/g, "");
      const jid = digits + "@s.whatsapp.net";
      const [result] = await this.sock.onWhatsApp(jid);
      if (result?.exists) return "SAFE";
      return "BANNED";
    } catch (err) {
      logger.error({ err }, "onWhatsApp check failed");
      return "UNKNOWN";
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
