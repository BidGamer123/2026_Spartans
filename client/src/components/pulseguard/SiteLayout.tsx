import { Button } from "@/components/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { motion } from "framer-motion";
import { LogOut, Menu, ShieldCheck, X } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useState } from "react";
import { ParticleField } from "./shared";

const NAV = [
  { href: "/monitor", label: "Live Monitor" },
  { href: "/analyze", label: "Upload & Analyze" },
  { href: "/demo", label: "Demo Mode" },
  { href: "/dashboard", label: "Dashboard" },
];

export function SiteLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="relative min-h-screen cyber-grid">
      <ParticleField intensity={22} />

      {/* Nav */}
      <header className="sticky top-0 z-50 border-b border-border/70 bg-background/80 backdrop-blur-md">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-neon-green/50 bg-neon-green/10 glow-green">
              <ShieldCheck className="h-5 w-5 text-neon-green" />
            </span>
            <span className="font-display text-lg font-bold tracking-widest text-foreground">
              PULSE<span className="text-neon-green text-glow-green">GUARD</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map(item => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  location === item.href
                    ? "bg-neon-green/10 text-neon-green"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {isAuthenticated ? (
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  Hi, <span className="font-medium text-foreground">{user?.name ?? "friend"}</span>
                </span>
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => logout()}>
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </Button>
              </div>
            ) : (
              <Button size="sm" onClick={() => startLogin()} className="glow-green">
                Sign in
              </Button>
            )}
          </div>

          <button
            className="md:hidden"
            onClick={() => setMobileOpen(v => !v)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {mobileOpen && (
          <motion.nav
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="container border-t border-border/70 pb-4 pt-2 md:hidden"
          >
            {NAV.map(item => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block rounded-lg px-3 py-2.5 text-sm font-medium ${
                  location === item.href ? "text-neon-green" : "text-muted-foreground"
                }`}
              >
                {item.label}
              </Link>
            ))}
            {!isAuthenticated && (
              <Button size="sm" className="mt-2 w-full glow-green" onClick={() => startLogin()}>
                Sign in
              </Button>
            )}
          </motion.nav>
        )}
      </header>

      <main className="relative">{children}</main>

      <footer className="relative mt-16 border-t border-border/70 bg-background/60 py-8">
        <div className="container flex flex-col items-center justify-between gap-4 md:flex-row">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-neon-green" />
            <span className="font-display text-sm font-semibold tracking-widest">PULSEGUARD</span>
          </div>
          <p className="max-w-xl text-center text-xs text-muted-foreground md:text-right">
            PulseGuard signals risk — it never asserts certainty. Verify through a separate, trusted channel before acting on any request made during a call.
          </p>
        </div>
      </footer>
    </div>
  );
}
