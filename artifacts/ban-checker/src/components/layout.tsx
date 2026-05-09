import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Home, History } from "lucide-react";
import { motion } from "framer-motion";

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", icon: Home, label: "Home" },
    { href: "/history", icon: History, label: "History" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col cyber-grid relative overflow-hidden font-sans">
      <div className="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/20 rounded-full blur-[100px] pointer-events-none" />
      <div className="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary/10 rounded-full blur-[100px] pointer-events-none" />

      <header className="px-4 py-3 sm:p-6 border-b border-primary/20 bg-background/80 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-wider flex items-baseline gap-1 neon-text">
              LxZy <span className="text-xs sm:text-sm font-mono text-primary/80 align-super">scribe</span>
            </h1>
            <div className="text-[10px] sm:text-xs font-mono text-muted-foreground tracking-[0.3em]">BAN CHECKER</div>
          </div>
          <div className="flex items-center gap-2 border border-primary/30 px-2 py-1 sm:px-3 rounded bg-primary/5">
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-[9px] sm:text-xs font-mono text-green-500">STATUS: UNDETECTED</span>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-4 sm:p-6 pb-24 relative z-0">
        {children}
      </main>

      <nav className="fixed bottom-0 w-full bg-background/90 backdrop-blur-md border-t border-primary/30 z-20">
        <div className="max-w-md mx-auto flex justify-around px-6 py-2 sm:py-3">
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <div className={`flex flex-col items-center justify-center px-8 py-2 rounded-lg transition-colors cursor-pointer relative ${isActive ? 'text-primary' : 'text-muted-foreground hover:text-primary/70'}`}>
                  <item.icon className={`w-5 h-5 sm:w-6 sm:h-6 mb-0.5 ${isActive ? 'drop-shadow-[0_0_8px_rgba(168,85,247,0.8)]' : ''}`} />
                  <span className="text-[9px] sm:text-[10px] font-mono uppercase tracking-wider">{item.label}</span>
                  {isActive && (
                    <motion.div layoutId="nav-indicator" className="absolute bottom-0 w-10 h-0.5 bg-primary rounded-t-full shadow-[0_-2px_10px_rgba(168,85,247,1)]" />
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
