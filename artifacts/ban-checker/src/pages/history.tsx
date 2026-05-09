import { Layout } from "../components/layout";

export default function History() {
  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-bold neon-text uppercase tracking-widest">Scan Logs</h2>
          <p className="text-muted-foreground font-mono text-sm mt-1">ARCHIVED OPERATIONS</p>
        </div>

        <div className="text-center p-12 font-mono text-muted-foreground border border-dashed border-primary/20 rounded-lg">
          NO HISTORY SAVED
        </div>
      </div>
    </Layout>
  );
}
