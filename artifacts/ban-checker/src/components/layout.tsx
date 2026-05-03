import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Home, History, Wrench, Settings } from "lucide-react";
import { motion } from "framer-motion";

export function Layout({ children }: { children: ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", icon: Home, label: "Home" },
    { href: "/history", icon: History, label: "History" },
    { href: "/tools", icon: Wrench, label: "Tools" },
    { href: "/settings", icon: Settings, label: "Settings" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col cyber-grid relative overflow-hidden font-sans">
      {/* Ambient glows */}
      <div className="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/20 rounded-full blur-[100px] pointer-events-none" />
      <div className="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary/10 rounded-full blur-[100px] pointer-events-none" />

      <header className="p-6 border-b border-primary/20 bg-background/80 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-wider flex items-baseline gap-1 neon-text">
              LxZy <span className="text-sm font-mono text-primary/80 align-super">scribe</span>
            </h1>
            <div className="text-xs font-mono text-muted-foreground tracking-[0.3em]">BAN CHECKER</div>
          </div>
          <div className="hidden md:flex items-center gap-2 border border-primary/30 px-3 py-1 rounded bg-primary/5">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs font-mono text-green-500">STATUS: UNDETECTED</span>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto p-6 pb-24 relative z-0">
        {children}
      </main>

      <nav className="fixed bottom-0 w-full bg-background/90 backdrop-blur-md border-t border-primary/30 z-20">
        <div className="max-w-md mx-auto flex justify-between px-6 py-3">
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <div className={`flex flex-col items-center justify-center p-2 rounded-lg transition-colors cursor-pointer ${isActive ? 'text-primary' : 'text-muted-foreground hover:text-primary/70'}`}>
                  <item.icon className={`w-6 h-6 mb-1 ${isActive ? 'drop-shadow-[0_0_8px_rgba(168,85,247,0.8)]' : ''}`} />
                  <span className="text-[10px] font-mono uppercase tracking-wider">{item.label}</span>
                  {isActive && (
                    <motion.div layoutId="nav-indicator" className="absolute bottom-0 w-12 h-1 bg-primary rounded-t-full shadow-[0_-2px_10px_rgba(168,85,247,1)]" />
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
