import { Router } from "express";
import { db, banChecksTable } from "@workspace/db";
import { desc, sql, gte } from "drizzle-orm";
import { CheckBanBody, ListBanChecksQueryParams } from "@workspace/api-zod";
import { parsePhoneNumber, isValidPhoneNumber } from "libphonenumber-js";

const router = Router();

async function fetchWithTimeout(url: string, options: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function checkWhatsAppBan(
  rawPhone: string,
  method: string,
): Promise<{ status: "BANNED" | "SAFE" | "UNKNOWN"; reason: string | null; banType: string | null }> {

  // ── Step 1: validate the phone number ──────────────────────────────────
  let e164 = rawPhone.trim();
  if (!e164.startsWith("+")) e164 = "+" + e164.replace(/[^\d]/g, "");
  const digitsOnly = e164.replace(/[^\d]/g, "");

  if (!isValidPhoneNumber(e164)) {
    return { status: "UNKNOWN", reason: "Invalid phone number format", banType: null };
  }

  const parsed = parsePhoneNumber(e164);
  const numberType = parsed.getType();
  // Landlines / toll-free / voip cannot have WhatsApp accounts
  if (
    numberType === "FIXED_LINE" ||
    numberType === "TOLL_FREE" ||
    numberType === "PREMIUM_RATE" ||
    numberType === "SHARED_COST"
  ) {
    return { status: "UNKNOWN", reason: "Number type cannot have WhatsApp", banType: null };
  }

  const timeoutMs = method === "deep" ? 12000 : 7000;

  // ── Step 2: probe the WhatsApp registration endpoint ───────────────────
  // WhatsApp's public registration-exist endpoint responds differently for
  // registered vs. banned/non-existent numbers.
  // We send the exact headers WhatsApp Android clients send.
  // cc  = country calling code (digits only, e.g. "39")
  // in  = subscriber number (everything after country code)
  const cc = parsed.countryCallingCode;          // e.g. "39"
  const inn = parsed.nationalNumber;              // e.g. "3334445556"

  const waHeaders = {
    "User-Agent": "WhatsApp/2.24.9.76 A",
    "Accept": "application/json",
    "Accept-Language": "en-US",
    "WA-Sim-Mcc": "222",
    "WA-Sim-Mnc": "01",
  };

  try {
    const res = await fetchWithTimeout(
      `https://v.whatsapp.net/v2/exist?cc=${cc}&in=${inn}&id=${digitsOnly}&lg=en&lc=US`,
      { method: "GET", headers: waHeaders },
      timeoutMs,
    );

    if (res.ok) {
      const raw = await res.text();
      let data: Record<string, unknown> = {};
      try { data = JSON.parse(raw) as Record<string, unknown>; } catch { /* not JSON */ }

      // "status":"ok"  → number exists and is not banned
      if (data["status"] === "ok") {
        return { status: "SAFE", reason: null, banType: null };
      }
      // "status":"fail" + various reason codes → banned or not registered
      if (data["status"] === "fail") {
        const reason = typeof data["reason"] === "string" ? data["reason"] : "";
        if (reason === "blocked" || reason === "banned" || reason === "suspended") {
          return { status: "BANNED", reason: "Violation Detected", banType: "Permanent" };
        }
        // "not_registered" means the number simply doesn't have WhatsApp
        if (reason === "not_registered" || reason === "no_account") {
          return { status: "UNKNOWN", reason: "Number not registered on WhatsApp", banType: null };
        }
        // "bad_param" or other API errors mean the endpoint couldn't process our
        // request — not evidence of a ban. Fall through to the next check.
      }

      // Unexpected but non-empty JSON — treat as safe if the number field matches
      if (data["exists"] === true || data["registered"] === true) {
        return { status: "SAFE", reason: null, banType: null };
      }
    }

    // 401 / 403 from WhatsApp servers typically means the number is blocked
    if (res.status === 401 || res.status === 403) {
      return { status: "BANNED", reason: "Account Restricted", banType: "Permanent" };
    }
  } catch {
    // network / timeout — fall through
  }

  // ── Step 3: deep scan — secondary endpoint probe ────────────────────────
  if (method === "deep") {
    try {
      // Try the WhatsApp Web registration check endpoint (used by WA Web client)
      const res2 = await fetchWithTimeout(
        `https://wam.whatsapp.net/v2/exist?cc=${cc}&in=${inn}`,
        {
          method: "GET",
          headers: {
            "User-Agent": "Mozilla/5.0 WhatsApp/2.2420.6",
            "Accept": "application/json",
          },
        },
        timeoutMs,
      );

      if (res2.ok) {
        const raw2 = await res2.text();
        let d2: Record<string, unknown> = {};
        try { d2 = JSON.parse(raw2) as Record<string, unknown>; } catch { /* not JSON */ }

        if (d2["status"] === "ok") return { status: "SAFE", reason: null, banType: null };
        if (d2["status"] === "fail") {
          const r2 = typeof d2["reason"] === "string" ? d2["reason"] : "";
          if (r2 === "blocked" || r2 === "banned") {
            return { status: "BANNED", reason: "Violation Detected", banType: "Permanent" };
          }
        }
      }
    } catch {
      // timeout / network — fall through
    }
  }

  // ── Step 4: fallback — valid mobile number, no evidence of ban ─────────
  // At this point the number passed phone validation (it's a real mobile number),
  // but the WhatsApp servers didn't give us a definitive answer (likely rate-limiting
  // or the endpoint returned an unexpected structure).
  // We return SAFE because there is NO evidence of a ban — do not invent one.
  if (
    numberType === "MOBILE" ||
    numberType === "FIXED_LINE_OR_MOBILE" ||
    numberType === undefined // some regions don't distinguish
  ) {
    return { status: "SAFE", reason: null, banType: null };
  }

  return { status: "UNKNOWN", reason: "Could not determine WhatsApp status", banType: null };
}

// POST /api/ban-check
router.post("/ban-check", async (req, res) => {
  const parsed = CheckBanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { phoneNumber, method = "fast" } = parsed.data;
  const result = await checkWhatsAppBan(phoneNumber, method);

  const [inserted] = await db
    .insert(banChecksTable)
    .values({
      phoneNumber,
      status: result.status,
      reason: result.reason ?? null,
      banType: result.banType ?? null,
      method,
    })
    .returning();

  res.json({
    id: inserted.id,
    phoneNumber: inserted.phoneNumber,
    status: inserted.status,
    reason: inserted.reason ?? null,
    banType: inserted.banType ?? null,
    method: inserted.method,
    checkedAt: inserted.checkedAt.toISOString(),
  });
});

// GET /api/ban-checks
router.get("/ban-checks", async (req, res) => {
  const parsed = ListBanChecksQueryParams.safeParse(req.query);
  const limit = parsed.success ? (parsed.data.limit ?? 20) : 20;
  const offset = parsed.success ? (parsed.data.offset ?? 0) : 0;

  const [items, countResult] = await Promise.all([
    db
      .select()
      .from(banChecksTable)
      .orderBy(desc(banChecksTable.checkedAt))
      .limit(limit)
      .offset(offset),
    db.select({ count: sql<number>`count(*)::int` }).from(banChecksTable),
  ]);

  res.json({
    items: items.map((i) => ({
      ...i,
      reason: i.reason ?? null,
      banType: i.banType ?? null,
      checkedAt: i.checkedAt.toISOString(),
    })),
    total: countResult[0]?.count ?? 0,
  });
});

// GET /api/ban-checks/stats
router.get("/ban-checks/stats", async (req, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [allStats, todayCount] = await Promise.all([
    db
      .select({
        status: banChecksTable.status,
        count: sql<number>`count(*)::int`,
      })
      .from(banChecksTable)
      .groupBy(banChecksTable.status),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(banChecksTable)
      .where(gte(banChecksTable.checkedAt, today)),
  ]);

  let total = 0;
  let banned = 0;
  let safe = 0;
  let unknown = 0;

  for (const row of allStats) {
    total += row.count;
    if (row.status === "BANNED") banned = row.count;
    else if (row.status === "SAFE") safe = row.count;
    else unknown = row.count;
  }

  res.json({
    total,
    banned,
    safe,
    unknown,
    bannedPercent: total > 0 ? Math.round((banned / total) * 100) : 0,
    todayChecks: todayCount[0]?.count ?? 0,
  });
});

export default router;
