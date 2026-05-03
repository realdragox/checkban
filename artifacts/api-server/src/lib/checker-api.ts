import { logger } from "./logger";

const BASE_URL = "http://checker.irbots.com:2021";

export interface CheckerResult {
  status: "BANNED" | "SAFE" | "UNKNOWN";
  reason: string | null;
  banType: string | null;
}

/**
 * Check one or more phone numbers via the irbots Checker API.
 * Returns true  → number is active on WhatsApp  (SAFE)
 * Returns "error" → number not found / banned       (BANNED)
 */
export async function checkNumberViaApi(phone: string): Promise<CheckerResult> {
  const key = process.env.CHECKER_API_KEY;
  if (!key) {
    logger.warn("CHECKER_API_KEY not set");
    return { status: "UNKNOWN", reason: "Checker API key not configured", banType: null };
  }

  // Normalise: strip leading +, keep digits only
  const digits = phone.replace(/[^\d]/g, "");

  try {
    const url = `${BASE_URL}/check?key=${encodeURIComponent(key)}&numbers=${digits}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });

    if (!res.ok) {
      logger.error({ status: res.status }, "Checker API HTTP error");
      return { status: "UNKNOWN", reason: `API error: HTTP ${res.status}`, banType: null };
    }

    const json = (await res.json()) as {
      status: string;
      data?: Record<string, boolean | string>;
      msg?: string;
    };

    logger.info({ phone, json }, "Checker API response");

    if (json.status !== "ok" || !json.data) {
      return {
        status: "UNKNOWN",
        reason: json.msg ?? "API returned non-ok status",
        banType: null,
      };
    }

    // The key in data may come back with or without leading +
    const value =
      json.data[`+${digits}`] ??
      json.data[digits] ??
      Object.values(json.data)[0];

    // true = active on WhatsApp
    // "session" = number exists on WhatsApp but has privacy restrictions (still SAFE)
    if (value === true || value === "session") {
      return { status: "SAFE", reason: null, banType: null };
    }

    // "error" = number not found on WhatsApp → banned or never registered
    if (value === "error") {
      return {
        status: "BANNED",
        reason: "Account not found on WhatsApp (banned or unregistered)",
        banType: "Permanent",
      };
    }

    // Unknown value from API
    return {
      status: "UNKNOWN",
      reason: `Unexpected API response: ${value}`,
      banType: null,
    };
  } catch (err) {
    logger.error({ err, phone }, "Checker API fetch failed");
    return { status: "UNKNOWN", reason: "API request failed — try again", banType: null };
  }
}
