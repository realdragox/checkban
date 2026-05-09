import { logger } from "./logger";

const HOST = "whatsapp-data1.p.rapidapi.com";

export interface CheckerResult {
  status: "BANNED" | "SAFE" | "UNKNOWN";
  reason: string | null;
  banType: string | null;
}

export async function checkNumberViaApi(phone: string): Promise<CheckerResult> {
  const key = process.env.RAPIDAPI_KEY;
  if (!key) {
    logger.warn("RAPIDAPI_KEY not set");
    return { status: "UNKNOWN", reason: "API key not configured", banType: null };
  }

  // Strip everything except digits
  const digits = phone.replace(/[^\d]/g, "");

  try {
    const res = await fetch(`https://${HOST}/number/${digits}`, {
      headers: {
        "x-rapidapi-key": key,
        "x-rapidapi-host": HOST,
      },
      signal: AbortSignal.timeout(15_000),
    });

    const json = (await res.json()) as {
      exists?: boolean;
      error?: string;
      success?: null;
      reason?: string;
    };

    logger.info({ phone, exists: json.exists, reason: json.reason, error: json.error }, "RapidAPI check");

    // Invalid number format
    if (json.success === null && json.error) {
      return { status: "UNKNOWN", reason: "Invalid phone number format", banType: null };
    }

    // Number not on WhatsApp → banned or never registered
    if (json.exists === false) {
      return {
        status: "BANNED",
        reason: json.error ?? "Account not found on WhatsApp",
        banType: "Permanent",
      };
    }

    // Number exists and is active on WhatsApp
    if (json.exists === true) {
      return { status: "SAFE", reason: null, banType: null };
    }

    return { status: "UNKNOWN", reason: "Unexpected API response", banType: null };
  } catch (err) {
    logger.error({ err, phone }, "RapidAPI check failed");
    return { status: "UNKNOWN", reason: "API request failed — try again", banType: null };
  }
}
