import { useEffect, useRef, useState } from "react";
import { Layout } from "../components/layout";
import { useHealthCheck, getHealthCheckQueryKey } from "@workspace/api-client-react";
import { Activity, Wifi, WifiOff, Loader2, QrCode, PhoneOff } from "lucide-react";

type WaStatus = "disconnected" | "connecting" | "qr" | "connected";

interface WaState {
  status: WaStatus;
  qr: string | null;
  phoneNumber: string | null;
}

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

export default function Settings() {
  const { data: health } = useHealthCheck({ query: { queryKey: getHealthCheckQueryKey() } });
  const [waState, setWaState] = useState<WaState>({ status: "connecting", qr: null, phoneNumber: null });
  const wsRef = useRef<WebSocket | null>(null);

  // Connect to WebSocket for real-time WA status
  useEffect(() => {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${proto}//${window.location.host}${BASE}/api/ws/wa-status`;

    function connect() {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      ws.onmessage = (e) => {
        try { setWaState(JSON.parse(e.data as string) as WaState); } catch { /* ignore */ }
      };
      ws.onclose = () => {
        setTimeout(connect, 3000);
      };
    }
    connect();
    return () => { wsRef.current?.close(); };
  }, []);

  const triggerConnect = async () => {
    await fetch(`${BASE}/api/wa-connect`, { method: "POST" });
  };

  const triggerDisconnect = async () => {
    await fetch(`${BASE}/api/wa-disconnect`, { method: "POST" });
  };

  const statusColor: Record<WaStatus, string> = {
    disconnected: "text-destructive",
    connecting: "text-yellow-400",
    qr: "text-yellow-400",
    connected: "text-green-500",
  };

  const statusLabel: Record<WaStatus, string> = {
    disconnected: "DISCONNECTED",
    connecting: "CONNECTING...",
    qr: "SCAN QR CODE",
    connected: "CONNECTED",
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-bold neon-text uppercase tracking-widest">Configuration</h2>
          <p className="text-muted-foreground font-mono text-sm mt-1">SYSTEM PARAMETERS</p>
        </div>

        {/* WhatsApp Session */}
        <div className="bg-card border border-primary/20 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-primary/20 flex items-center justify-between">
            <div className="flex items-center gap-3">
              {waState.status === "connected" ? (
                <Wifi className="w-5 h-5 text-green-500" />
              ) : waState.status === "disconnected" ? (
                <WifiOff className="w-5 h-5 text-destructive" />
              ) : (
                <QrCode className="w-5 h-5 text-yellow-400" />
              )}
              <h3 className="font-bold font-mono tracking-wider">WHATSAPP SESSION</h3>
            </div>
            <span className={`font-mono text-xs font-bold ${statusColor[waState.status]}`}>
              {statusLabel[waState.status]}
            </span>
          </div>

          <div className="p-5 space-y-5">
            {/* QR code panel */}
            {waState.status === "qr" && waState.qr && (
              <div className="flex flex-col items-center gap-3">
                <p className="text-sm font-mono text-yellow-400 text-center">
                  Open WhatsApp on your phone → Linked Devices → Link a Device → scan this QR code
                </p>
                <div className="p-3 bg-white rounded-xl inline-block neon-glow">
                  <img src={waState.qr} alt="WhatsApp QR Code" className="w-52 h-52" />
                </div>
                <p className="text-xs font-mono text-muted-foreground text-center">
                  Once connected, all ban checks will use your WhatsApp account
                </p>
              </div>
            )}

            {/* Connecting spinner */}
            {waState.status === "connecting" && (
              <div className="flex flex-col items-center gap-3 py-4">
                <Loader2 className="w-10 h-10 text-primary animate-spin" />
                <p className="font-mono text-sm text-muted-foreground">Connecting to WhatsApp servers...</p>
              </div>
            )}

            {/* Connected info */}
            {waState.status === "connected" && (
              <div className="space-y-3 font-mono text-sm">
                <div className="flex justify-between items-center p-3 bg-green-500/10 rounded border border-green-500/30">
                  <span className="text-muted-foreground">Connected as</span>
                  <span className="text-green-400">+{waState.phoneNumber}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-black/30 rounded border border-white/5">
                  <span className="text-muted-foreground">Ban checks</span>
                  <span className="text-green-400">REAL — using onWhatsApp()</span>
                </div>
              </div>
            )}

            {/* Disconnected info */}
            {waState.status === "disconnected" && (
              <div className="space-y-3 font-mono text-sm">
                <p className="text-muted-foreground text-center text-xs">
                  Connect a WhatsApp account to enable real ban detection.
                  Without a session, checks will return UNKNOWN.
                </p>
              </div>
            )}

            {/* Action buttons */}
            <div className="flex gap-3">
              {(waState.status === "disconnected") && (
                <button
                  onClick={triggerConnect}
                  className="flex-1 py-2 px-4 bg-primary/20 text-primary border border-primary/50 rounded font-mono text-sm hover:bg-primary hover:text-white transition-colors"
                >
                  CONNECT
                </button>
              )}
              {waState.status === "connected" && (
                <button
                  onClick={triggerDisconnect}
                  className="flex-1 py-2 px-4 bg-destructive/20 text-destructive border border-destructive/50 rounded font-mono text-sm hover:bg-destructive hover:text-white transition-colors flex items-center justify-center gap-2"
                >
                  <PhoneOff className="w-4 h-4" /> DISCONNECT
                </button>
              )}
            </div>
          </div>
        </div>

        {/* System status */}
        <div className="bg-card border border-primary/20 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-primary/20 flex items-center gap-3">
            <Activity className="w-5 h-5 text-primary" />
            <h3 className="font-bold font-mono tracking-wider">SYSTEM STATUS</h3>
          </div>
          <div className="p-4 font-mono text-sm space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">API Connection</span>
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-green-500">ONLINE</span>
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Health Check</span>
              <span className="text-foreground">{health?.status ?? "WAITING..."}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-muted-foreground">Detection Method</span>
              <span className="text-primary">
                {waState.status === "connected" ? "Baileys / onWhatsApp()" : "OFFLINE"}
              </span>
            </div>
          </div>
        </div>

        <div className="text-center pt-4">
          <div className="text-xs font-mono text-muted-foreground">LxZy scribe BAN CHECKER v2.0.0</div>
          <div className="text-[10px] font-mono text-primary/50 mt-1">POWERED BY WHISKEYSOCKETS/BAILEYS</div>
        </div>
      </div>
    </Layout>
  );
}
