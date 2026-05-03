import { Router } from "express";
import { db, banChecksTable } from "@workspace/db";
import { desc, sql, gte } from "drizzle-orm";
import { CheckBanBody, ListBanChecksQueryParams } from "@workspace/api-zod";
import { parsePhoneNumber, isValidPhoneNumber } from "libphonenumber-js";
import { waManager } from "../lib/whatsapp";

const router = Router();

async function checkWhatsAppBan(
  rawPhone: string,
  method: string,
): Promise<{ status: "BANNED" | "SAFE" | "UNKNOWN"; reason: string | null; banType: string | null }> {

  // Normalize to E.164
  let e164 = rawPhone.trim();
  if (!e164.startsWith("+")) e164 = "+" + e164.replace(/[^\d]/g, "");

  if (!isValidPhoneNumber(e164)) {
    return { status: "UNKNOWN", reason: "Invalid phone number format", banType: null };
  }

  const parsed = parsePhoneNumber(e164);
  const numberType = parsed.getType();

  // Landlines / toll-free cannot have WhatsApp accounts
  if (
    numberType === "FIXED_LINE" ||
    numberType === "TOLL_FREE" ||
    numberType === "PREMIUM_RATE" ||
    numberType === "SHARED_COST"
  ) {
    return { status: "UNKNOWN", reason: "Number type cannot have WhatsApp", banType: null };
  }

  // ── Primary check: use Baileys (real WhatsApp session) ─────────────────
  const waState = waManager.getState();
  if (waState.status === "connected") {
    const result = await waManager.checkNumber(e164);
    if (result === "SAFE") {
      return { status: "SAFE", reason: null, banType: null };
    }
    if (result === "BANNED") {
      // onWhatsApp returned false → number not registered on WhatsApp
      // This means it was banned (or never had WA, but for existing contacts this is a ban)
      return {
        status: "BANNED",
        reason: "Account not registered on WhatsApp",
        banType: method === "deep" ? "Permanent" : "Detected",
      };
    }
    // UNKNOWN from Baileys → fall through to fallback
  }

  // ── Fallback when WhatsApp session not connected ───────────────────────
  // Without a real session we cannot reliably determine ban status.
  // We validate the number format and return UNKNOWN rather than guess.
  return {
    status: "UNKNOWN",
    reason: "WhatsApp session not connected — scan QR code in Settings to enable real checks",
    banType: null,
  };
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
