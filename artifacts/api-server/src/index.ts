import http from "http";
import { WebSocketServer, WebSocket } from "ws";
import app from "./app";
import { logger } from "./lib/logger";
import { waManager } from "./lib/whatsapp";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error("PORT environment variable is required but was not provided.");
}

const port = Number(rawPort);
if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const server = http.createServer(app);

// WebSocket server for real-time QR / status updates
const wss = new WebSocketServer({ server, path: "/api/ws/wa-status" });

function broadcast(data: unknown) {
  const msg = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  });
}

wss.on("connection", (ws) => {
  // Send current state immediately on connect
  ws.send(JSON.stringify(waManager.getState()));
});

waManager.on("state", (state) => {
  broadcast(state);
});

server.listen(port, () => {
  logger.info({ port }, "Server listening");

  // Auto-connect WhatsApp on startup
  waManager.connect().catch((err) => {
    logger.error({ err }, "Failed to start WhatsApp connection");
  });
});
