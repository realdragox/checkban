import { Layout } from "../components/layout";
import { useListBanChecks, getListBanChecksQueryKey } from "@workspace/api-client-react";
import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { format } from "date-fns";

export default function History() {
  const { data, isLoading } = useListBanChecks({ limit: 50 }, { query: { queryKey: getListBanChecksQueryKey({ limit: 50 }) } });

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-bold neon-text uppercase tracking-widest">Scan Logs</h2>
          <p className="text-muted-foreground font-mono text-sm mt-1">ARCHIVED OPERATIONS</p>
        </div>

        {isLoading ? (
          <div className="flex justify-center p-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="space-y-3">
            {data?.items.map((item) => (
              <div 
                key={item.id} 
                className="flex items-center justify-between p-4 rounded-lg bg-card/80 border border-primary/20 hover:border-primary/50 transition-colors group"
              >
                <div className="flex items-center gap-4">
                  {item.status === "BANNED" ? (
                    <ShieldAlert className="w-5 h-5 text-destructive" />
                  ) : (
                    <ShieldCheck className="w-5 h-5 text-green-500" />
                  )}
                  <div>
                    <div className="font-mono font-bold tracking-wider">{item.phoneNumber}</div>
                    <div className="text-xs text-muted-foreground font-mono mt-1">
                      {format(new Date(item.checkedAt), 'yyyy-MM-dd HH:mm:ss')} • METHOD: {item.method.toUpperCase()}
                    </div>
                  </div>
                </div>
                <div className="text-right flex flex-col items-end gap-2">
                  <span className={`text-xs font-mono px-2 py-1 rounded border ${
                    item.status === "BANNED" 
                      ? 'bg-destructive/10 text-destructive border-destructive/30' 
                      : 'bg-green-500/10 text-green-500 border-green-500/30'
                  }`}>
                    {item.status}
                  </span>
                  {item.reason && <span className="text-[10px] text-muted-foreground font-mono max-w-[150px] truncate">{item.reason}</span>}
                </div>
              </div>
            ))}
            {(!data?.items || data.items.length === 0) && (
              <div className="text-center p-12 font-mono text-muted-foreground border border-dashed border-primary/20 rounded-lg">
                NO RECORDS FOUND
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}
