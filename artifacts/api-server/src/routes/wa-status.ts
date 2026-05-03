import { Router } from "express";
import { waManager } from "../lib/whatsapp";

const router = Router();

// GET /api/wa-status — current WhatsApp connection state
router.get("/wa-status", (_req, res) => {
  const state = waManager.getState();
  res.json(state);
});

// POST /api/wa-connect — trigger (re)connect
router.post("/wa-connect", (_req, res) => {
  waManager.connect().catch(() => {});
  res.json({ ok: true });
});

// POST /api/wa-disconnect — logout
router.post("/wa-disconnect", async (_req, res) => {
  await waManager.disconnect();
  res.json({ ok: true });
});

export default router;
