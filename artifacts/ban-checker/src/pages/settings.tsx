import { Layout } from "../components/layout";
import { useHealthCheck, getHealthCheckQueryKey } from "@workspace/api-client-react";
import { Activity, Shield, Terminal, Key } from "lucide-react";

export default function Settings() {
  const { data: health } = useHealthCheck({ query: { queryKey: getHealthCheckQueryKey() } });

  return (
    <Layout>
      <div className="space-y-8">
        <div>
          <h2 className="text-3xl font-bold neon-text uppercase tracking-widest">Configuration</h2>
          <p className="text-muted-foreground font-mono text-sm mt-1">SYSTEM PARAMETERS</p>
        </div>

        <div className="space-y-6">
          <div className="bg-card border border-primary/20 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-primary/20 flex items-center gap-3">
              <Activity className="w-5 h-5 text-primary" />
              <h3 className="font-bold font-mono tracking-wider">SYSTEM STATUS</h3>
            </div>
            <div className="p-4 font-mono text-sm space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">API Connection</span>
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                  <span className="text-green-500">ONLINE</span>
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Health Check</span>
                <span className="text-foreground">{health?.status || "WAITING..."}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Encryption</span>
                <span className="text-primary">AES-256-GCM</span>
              </div>
            </div>
          </div>

          <div className="bg-card border border-primary/20 rounded-lg overflow-hidden">
            <div className="p-4 border-b border-primary/20 flex items-center gap-3">
              <Key className="w-5 h-5 text-primary" />
              <h3 className="font-bold font-mono tracking-wider">API KEYS</h3>
            </div>
            <div className="p-4 space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-mono text-muted-foreground">PRIMARY ACCESS TOKEN</label>
                <div className="flex gap-2">
                  <input 
                    type="password" 
                    value="••••••••••••••••••••••••••••" 
                    readOnly 
                    className="flex-1 bg-black/50 border border-primary/30 rounded px-3 py-2 font-mono text-sm text-primary"
                  />
                  <button className="bg-primary/20 text-primary px-4 rounded border border-primary/50 font-mono text-xs hover:bg-primary hover:text-white transition-colors">
                    ROTATE
                  </button>
                </div>
              </div>
            </div>
          </div>
          
          <div className="text-center pt-8">
             <div className="text-xs font-mono text-muted-foreground">LxZy scribe BAN CHECKER v1.0.0</div>
             <div className="text-[10px] font-mono text-primary/50 mt-1">FOR EDUCATIONAL PURPOSES ONLY</div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
