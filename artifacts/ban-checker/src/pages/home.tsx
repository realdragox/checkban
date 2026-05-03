import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCheckBan } from "@workspace/api-client-react";
import { Loader2, ShieldAlert, ShieldCheck, ShieldQuestion, Search } from "lucide-react";
import { Layout } from "../components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";

export default function Home() {
  const [phoneNumber, setPhoneNumber] = useState("");
  const checkBan = useCheckBan();
  const [, navigate] = useLocation();

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber) return;
    checkBan.mutate({ data: { phoneNumber, method: "fast" } });
  };

  const status = checkBan.data?.status;

  const cardStyle = {
    BANNED: "bg-destructive/10 border-destructive/50 shadow-[0_0_30px_rgba(239,68,68,0.2)]",
    SAFE:   "bg-green-500/10 border-green-500/50 shadow-[0_0_30px_rgba(16,185,129,0.2)]",
    UNKNOWN:"bg-yellow-500/10 border-yellow-500/50 shadow-[0_0_30px_rgba(234,179,8,0.2)]",
  };

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-8 mt-8">
        <div className="text-center space-y-2">
          <h2 className="text-4xl font-bold neon-text uppercase tracking-widest">Target Acquisition</h2>
          <p className="text-muted-foreground font-mono text-sm">POWERFUL • SECURE • UNSTOPPABLE</p>
        </div>

        <form onSubmit={handleCheck} className="space-y-4 relative">
          <div className="relative group">
            <div className="absolute inset-0 bg-primary/20 blur-xl group-hover:bg-primary/30 transition-all rounded-lg -z-10" />
            <Input
              type="text"
              placeholder="+1234567890"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="h-16 text-2xl font-mono bg-card/80 border-primary/50 focus-visible:ring-primary text-center tracking-widest placeholder:text-muted-foreground/50"
            />
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-primary/50 w-6 h-6" />
          </div>

          <Button
            type="submit"
            disabled={checkBan.isPending || !phoneNumber}
            className="w-full h-14 text-lg font-bold tracking-widest neon-glow bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            {checkBan.isPending ? (
              <span className="flex items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin" /> CHECKING TARGET...
              </span>
            ) : (
              "EXECUTE SCAN"
            )}
          </Button>
        </form>

        <AnimatePresence mode="wait">
          {checkBan.data && (
            <motion.div
              key={checkBan.data.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`p-6 rounded-lg border backdrop-blur-md shadow-2xl relative overflow-hidden ${cardStyle[status as keyof typeof cardStyle] ?? cardStyle.UNKNOWN}`}
            >
              <div className="flex items-start justify-between mb-6 border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  {status === "BANNED" && <ShieldAlert className="w-8 h-8 text-destructive animate-pulse" />}
                  {status === "SAFE"   && <ShieldCheck  className="w-8 h-8 text-green-500" />}
                  {status === "UNKNOWN"&& <ShieldQuestion className="w-8 h-8 text-yellow-400 animate-pulse" />}
                  <div>
                    <h3 className="text-xl font-bold font-mono tracking-wider">
                      {status === "BANNED" && (
                        <span className="text-destructive drop-shadow-[0_0_8px_rgba(239,68,68,0.8)]">USER IS BANNED</span>
                      )}
                      {status === "SAFE" && (
                        <span className="text-green-500 drop-shadow-[0_0_8px_rgba(16,185,129,0.8)]">USER IS SAFE</span>
                      )}
                      {status === "UNKNOWN" && (
                        <span className="text-yellow-400 drop-shadow-[0_0_8px_rgba(234,179,8,0.8)]">SCAN REQUIRED</span>
                      )}
                    </h3>
                    <p className="text-muted-foreground font-mono text-sm">{checkBan.data.phoneNumber}</p>
                  </div>
                </div>
                <div className="text-right font-mono text-xs text-muted-foreground">
                  <div>ID: {checkBan.data.id.toString().padStart(6, "0")}</div>
                  <div>{new Date(checkBan.data.checkedAt).toLocaleTimeString()}</div>
                </div>
              </div>

              {status === "UNKNOWN" ? (
                <div className="space-y-3">
                  <p className="text-yellow-400 font-mono text-sm text-center">
                    {checkBan.data.reason ?? "Could not determine ban status — try again"}
                  </p>
                  <button
                    onClick={() => checkBan.mutate({ data: { phoneNumber, method: "deep" } })}
                    className="w-full py-2 px-4 bg-yellow-500/20 text-yellow-400 border border-yellow-500/50 rounded font-mono text-sm hover:bg-yellow-500 hover:text-black transition-colors"
                  >
                    RETRY WITH DEEP SCAN
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4 font-mono text-sm">
                  <div className="p-3 bg-black/40 rounded border border-white/5">
                    <div className="text-muted-foreground text-xs mb-1">STATUS</div>
                    <div className={status === "BANNED" ? "text-destructive font-bold" : "text-green-400 font-bold"}>
                      {status}
                    </div>
                  </div>
                  <div className="p-3 bg-black/40 rounded border border-white/5">
                    <div className="text-muted-foreground text-xs mb-1">REASON</div>
                    <div className="text-foreground">{checkBan.data.reason ?? "—"}</div>
                  </div>
                  <div className="p-3 bg-black/40 rounded border border-white/5">
                    <div className="text-muted-foreground text-xs mb-1">BAN TYPE</div>
                    <div className="text-foreground">{checkBan.data.banType ?? "N/A"}</div>
                  </div>
                  <div className="p-3 bg-black/40 rounded border border-white/5">
                    <div className="text-muted-foreground text-xs mb-1">METHOD</div>
                    <div className="text-foreground uppercase">{checkBan.data.method}</div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
