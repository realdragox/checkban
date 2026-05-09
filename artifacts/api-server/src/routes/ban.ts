import { Router } from "express";
import { CheckBanBody } from "@workspace/api-zod";
import { parsePhoneNumber, isValidPhoneNumber } from "libphonenumber-js";
import { checkNumberViaApi } from "../lib/checker-api";

const router = Router();

async function checkWhatsAppBan(
  rawPhone: string,
  _method: string,
): Promise<{ status: "BANNED" | "SAFE" | "UNKNOWN"; reason: string | null; banType: string | null }> {
  let e164 = rawPhone.trim();
  if (!e164.startsWith("+")) e164 = "+" + e164.replace(/[^\d]/g, "");

  if (!isValidPhoneNumber(e164)) {
    return { status: "UNKNOWN", reason: "Invalid phone number format", banType: null };
  }

  const parsed = parsePhoneNumber(e164);
  const numberType = parsed.getType();

  if (
    numberType === "FIXED_LINE" ||
    numberType === "TOLL_FREE" ||
    numberType === "PREMIUM_RATE" ||
    numberType === "SHARED_COST"
  ) {
    return { status: "UNKNOWN", reason: "Number type cannot have WhatsApp", banType: null };
  }

  return await checkNumberViaApi(e164);
}

router.post("/ban-check", async (req, res) => {
  const parsed = CheckBanBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { phoneNumber, method = "fast" } = parsed.data;
  const result = await checkWhatsAppBan(phoneNumber, method);

  res.json({
    id: Date.now().toString(),
    phoneNumber,
    status: result.status,
    reason: result.reason ?? null,
    banType: result.banType ?? null,
    method,
    checkedAt: new Date().toISOString(),
  });
});

router.get("/ban-checks", async (_req, res) => {
  res.json({ items: [], total: 0 });
});

router.get("/ban-checks/stats", async (_req, res) => {
  res.json({
    total: 0,
    banned: 0,
    safe: 0,
    unknown: 0,
    bannedPercent: 0,
    todayChecks: 0,
  });
});

export default router;
