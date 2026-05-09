import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCheckBan } from "@workspace/api-client-react";
import { Loader2, ShieldAlert, ShieldCheck, Search } from "lucide-react";
import { Layout } from "../components/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const scriptFont: React.CSSProperties = {
  fontFamily: "'STIX Two Text', 'Noto Sans Tai Viet', Georgia, serif",
};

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
      <div className="max-w-2xl mx-auto space-y-5 sm:space-y-8 mt-4 sm:mt-8">

        {/* Title */}
        <div className="text-center">
          <h2
            className="text-2xl sm:text-4xl font-bold neon-text"
            style={scriptFont}
          >
            𝑺𝒄𝒓𝒊𝒃𝒆 check ban
          </h2>
        </div>

        {/* Form */}
        <form onSubmit={handleCheck} className="space-y-3 sm:space-y-4">
          <div className="relative group">
            <div className="absolute inset-0 bg-primary/20 blur-xl group-hover:bg-primary/30 transition-all rounded-lg -z-10" />
            <Input
              type="tel"
              inputMode="tel"
              placeholder="+1234567890"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="h-12 sm:h-16 text-lg sm:text-2xl font-mono bg-card/80 border-primary/50 focus-visible:ring-primary text-center tracking-widest placeholder:text-muted-foreground/50 pl-10 sm:pl-12"
            />
            <Search className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 text-primary/50 w-5 h-5 sm:w-6 sm:h-6" />
          </div>

          <Button
            type="submit"
            disabled={checkBan.isPending || !phoneNumber}
            className="w-full h-12 sm:h-14 text-base sm:text-lg font-bold tracking-widest neon-glow bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            {checkBan.isPending ? (
              <span className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
                CHECKING...
              </span>
            ) : (
              "CONTROLLA BAN ADESSO"
            )}
          </Button>
        </form>

        {/* Result */}
        <AnimatePresence mode="wait">
          {checkBan.data && (
            <motion.div
              key={checkBan.data.id}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className={`p-6 sm:p-10 rounded-xl border backdrop-blur-md flex flex-col items-center justify-center gap-3 sm:gap-4 ${
                status === "BANNED"
                  ? "bg-destructive/10 border-destructive/50 shadow-[0_0_40px_rgba(239,68,68,0.25)]"
                  : status === "SAFE"
                  ? "bg-green-500/10 border-green-500/50 shadow-[0_0_40px_rgba(16,185,129,0.25)]"
                  : "bg-yellow-500/10 border-yellow-500/50 shadow-[0_0_40px_rgba(234,179,8,0.2)]"
              }`}
            >
              {status === "BANNED" && (
                <>
                  <ShieldAlert className="w-12 h-12 sm:w-16 sm:h-16 text-destructive animate-pulse" />
                  <span
                    className="text-2xl sm:text-3xl font-bold text-destructive drop-shadow-[0_0_12px_rgba(239,68,68,0.9)] text-center"
                    style={scriptFont}
                  >
                    Fucked by 𝑺𝒄𝒓𝒊𝒃eꫂ
                  </span>
                </>
              )}
              {status === "SAFE" && (
                <>
                  <ShieldCheck className="w-12 h-12 sm:w-16 sm:h-16 text-green-500" />
                  <span
                    className="text-xl sm:text-2xl font-bold text-green-500 drop-shadow-[0_0_12px_rgba(16,185,129,0.9)] text-center leading-snug"
                    style={scriptFont}
                  >
                    Se non sai bannare chiedi a 𝑺𝒄𝒓𝒊𝒃e
                  </span>
                </>
              )}
              {status === "UNKNOWN" && (
                <span className="text-base sm:text-xl font-mono text-yellow-400 text-center">
                  {checkBan.data.reason ?? "Impossibile determinare lo status — riprova"}
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  );
}
