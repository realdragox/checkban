import { chromium } from "playwright";
import { logger } from "./logger";

const CHROMIUM_PATH =
  "/nix/store/0n9rl5l9syy808xi9bk4f6dhnfrvhkww-playwright-browsers-chromium/chromium-1080/chrome-linux/chrome";

export interface HeadlessResult {
  status: "BANNED" | "SAFE" | "UNKNOWN";
  reason: string | null;
  banType: string | null;
}

// Signals that indicate a number is NOT on WhatsApp (banned or unregistered)
const BANNED_SIGNALS = [
  "the phone number shared via url is invalid",
  "phone number is not on whatsapp",
  "invalid phone number",
  "this phone number is invalid",
  "phone number not supported",
  "sorry, this link is not working",
];

// Signals that indicate a number IS on WhatsApp (active account)
const SAFE_SIGNALS = [
  "continue to chat",
  "open whatsapp",
  "send message",
  "chat with",
  "message",
];

export async function checkViaHeadless(phone: string, timeoutMs = 20000): Promise<HeadlessResult> {
  const digits = phone.replace(/[^\d]/g, "");
  const url = `https://wa.me/${digits}`;

  let browser = null;
  try {
    browser = await chromium.launch({
      executablePath: CHROMIUM_PATH,
      headless: true,
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--single-process",
        "--no-zygote",
        "--disable-features=VizDisplayCompositor",
      ],
    });

    const context = await browser.newContext({
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      locale: "en-US",
    });

    const page = await context.newPage();

    // Intercept and block heavy resources to speed up loading
    await page.route("**/*.{png,jpg,jpeg,gif,svg,ico,woff,woff2,ttf,mp4,webm}", (route) =>
      route.abort(),
    );

    await page.goto(url, { waitUntil: "domcontentloaded", timeout: timeoutMs });

    // Wait for WhatsApp's JS to execute and update the DOM
    // The key selector changes depending on whether the number is valid or not
    try {
      await page.waitForFunction(
        () => {
          const body = document.body.innerText.toLowerCase();
          return (
            body.includes("continue to chat") ||
            body.includes("open whatsapp") ||
            body.includes("invalid") ||
            body.includes("sorry") ||
            body.includes("send message") ||
            body.includes("chat with") ||
            // WhatsApp renders a button when the number is valid
            document.querySelector("a[href^='whatsapp://']") !== null ||
            document.querySelector("[data-testid='link-device-intro-qr-code']") !== null
          );
        },
        { timeout: timeoutMs - 5000 },
      );
    } catch {
      // waitForFunction timed out — page still partially loaded, fall through
    }

    const bodyText = await page.evaluate(() => document.body.innerText.toLowerCase());
    const hasWhatsappLink = await page.evaluate(
      () => !!document.querySelector("a[href^='whatsapp://'], a[href*='api.whatsapp.com/send']"),
    );

    logger.info({ phone, bodyText: bodyText.slice(0, 200), hasWhatsappLink }, "Headless WA check");

    // Check for banned signals first
    if (BANNED_SIGNALS.some((s) => bodyText.includes(s))) {
      return { status: "BANNED", reason: "Account not found on WhatsApp", banType: "Permanent" };
    }

    // Check for safe signals
    if (SAFE_SIGNALS.some((s) => bodyText.includes(s)) || hasWhatsappLink) {
      return { status: "SAFE", reason: null, banType: null };
    }

    return { status: "UNKNOWN", reason: "Could not determine status from page content", banType: null };
  } catch (err) {
    logger.error({ err, phone }, "Headless check failed");
    return { status: "UNKNOWN", reason: "Browser check failed — try again", banType: null };
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}
