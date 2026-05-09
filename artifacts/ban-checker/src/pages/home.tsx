import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCheckBan } from "@workspace/api-client-react";
import { Loader2, ShieldAlert, ShieldCheck, Search } from "lucide-react";
import { Layout } from "../components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function Home() {
  const [phoneNumber, setPhoneNumber] = useState("");
  const checkBan = useCheckBan();

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber) return;
    checkBan.mutate({ data: { phoneNumber, method: "fast" } });
  };

  const status = checkBan.data?.status;

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-8 mt-8">
        <div className="text-center space-y-2">
          <h2 className="text-4xl font-bold neon-text tracking-widest" style={{ fontFamily: "'STIX Two Text', 'Noto Sans Tai Viet', Georgia, serif" }}>𝑺𝒄𝒓𝒊𝒃𝒆 check ban</h2>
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
              "CONTROLLA BAN ADESSO"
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
              className={`p-10 rounded-lg border backdrop-blur-md flex flex-col items-center justify-center gap-4 ${
                status === "BANNED"
                  ? "bg-destructive/10 border-destructive/50 shadow-[0_0_40px_rgba(239,68,68,0.25)]"
                  : status === "SAFE"
                  ? "bg-green-500/10 border-green-500/50 shadow-[0_0_40px_rgba(16,185,129,0.25)]"
                  : "bg-yellow-500/10 border-yellow-500/50 shadow-[0_0_40px_rgba(234,179,8,0.2)]"
              }`}
            >
              {status === "BANNED" && (
                <>
                  <ShieldAlert className="w-16 h-16 text-destructive animate-pulse" />
                  <span className="text-3xl font-bold tracking-widest text-destructive drop-shadow-[0_0_12px_rgba(239,68,68,0.9)]" style={{ fontFamily: "'STIX Two Text', 'Noto Sans Tai Viet', Georgia, serif" }}>
                    Fucked by 𝑺𝒄𝒓𝒊𝒃eꫂ
                  </span>
                </>
              )}
              {status === "SAFE" && (
                <>
                  <ShieldCheck className="w-16 h-16 text-green-500" />
                  <span className="text-2xl font-bold tracking-widest text-green-500 drop-shadow-[0_0_12px_rgba(16,185,129,0.9)] text-center" style={{ fontFamily: "'STIX Two Text', 'Noto Sans Tai Viet', Georgia, serif" }}>
                    Se non sai bannare chiedi a 𝑺𝒄𝒓𝒊𝒃e
                  </span>
                </>
              )}
              {status === "UNKNOWN" && (
                <span className="text-xl font-mono text-yellow-400 text-center">
                  {checkBan.data.reason ?? "Could not determine status — try again"}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
