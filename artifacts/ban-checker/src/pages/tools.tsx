import { Layout } from "../components/layout";
import { Zap, Database, Fingerprint, Smartphone } from "lucide-react";
import { useGetBanStats, getGetBanStatsQueryKey } from "@workspace/api-client-react";

export default function Tools() {
  const { data: stats } = useGetBanStats({ query: { queryKey: getGetBanStatsQueryKey() } });

  const tools = [
    { name: "FAST CHECKER", desc: "Quick surface scan for ban status", icon: Zap, active: true },
    { name: "DEEP CHECKER", desc: "Advanced forensic analysis (Requires Pro)", icon: Database, active: false },
    { name: "ID GENERATOR", desc: "Spoof hardware identifiers", icon: Fingerprint, active: false },
    { name: "DEVICE INFO", desc: "Extract metadata from target", icon: Smartphone, active: false },
  ];

  return (
    <Layout>
      <div className="space-y-8">
        <div>
          <h2 className="text-3xl font-bold neon-text uppercase tracking-widest">Arsenal</h2>
          <p className="text-muted-foreground font-mono text-sm mt-1">SYSTEM MODULES & DIAGNOSTICS</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-card p-4 rounded-lg border border-primary/20 flex flex-col">
            <span className="text-xs text-muted-foreground font-mono">TOTAL SCANS</span>
            <span className="text-2xl font-bold font-mono mt-1 text-primary neon-text">{stats?.total || 0}</span>
          </div>
          <div className="bg-card p-4 rounded-lg border border-primary/20 flex flex-col">
            <span className="text-xs text-muted-foreground font-mono">ELIMINATED</span>
            <span className="text-2xl font-bold font-mono mt-1 text-destructive drop-shadow-[0_0_5px_rgba(239,68,68,0.8)]">{stats?.banned || 0}</span>
          </div>
          <div className="bg-card p-4 rounded-lg border border-primary/20 flex flex-col">
            <span className="text-xs text-muted-foreground font-mono">SUCCESS RATE</span>
            <span className="text-2xl font-bold font-mono mt-1 text-green-500">{stats?.bannedPercent ? `${Math.round(stats.bannedPercent)}%` : '0%'}</span>
          </div>
          <div className="bg-card p-4 rounded-lg border border-primary/20 flex flex-col">
            <span className="text-xs text-muted-foreground font-mono">TODAY</span>
            <span className="text-2xl font-bold font-mono mt-1 text-primary">{stats?.todayChecks || 0}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tools.map((tool, i) => (
            <div 
              key={i} 
              className={`p-6 rounded-lg border flex items-start gap-4 transition-all ${
                tool.active 
                  ? 'bg-card/50 border-primary/40 hover:bg-card hover:border-primary/80 hover:shadow-[0_0_15px_rgba(168,85,247,0.2)] cursor-pointer' 
                  : 'bg-card/20 border-white/5 opacity-50 cursor-not-allowed'
              }`}
            >
              <div className={`p-3 rounded-lg ${tool.active ? 'bg-primary/20 text-primary' : 'bg-white/5 text-muted-foreground'}`}>
                <tool.icon className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold font-mono tracking-wider">{tool.name}</h3>
                <p className="text-sm text-muted-foreground mt-1">{tool.desc}</p>
                {!tool.active && <span className="inline-block mt-2 text-[10px] font-mono bg-destructive/20 text-destructive px-2 py-0.5 rounded border border-destructive/30">OFFLINE</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
}
