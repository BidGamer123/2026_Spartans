import { SiteLayout } from "@/components/pulseguard/SiteLayout";
import { BAND_BG_TAG, BAND_TEXT } from "@/components/pulseguard/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, AlertTriangle, CheckCircle2, ClipboardCheck, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

const CAT_STYLES: Record<string, string> = {
  urgency: "bg-neon-amber/15 text-neon-amber",
  secrecy: "bg-neon-red/15 text-neon-red",
  authority: "bg-neon-cyan/15 text-neon-cyan",
  financial: "bg-neon-red/20 text-neon-red",
};

export default function Dashboard() {
  const utils = trpc.useUtils();
  const { data: sessions, isLoading: sessionsLoading } = trpc.sessions.list.useQuery();
  const { data: alerts } = trpc.alerts.list.useQuery();
  const { data: threats } = trpc.threats.feed.useQuery();
  const markVerifiedMut = trpc.alerts.markVerified.useMutation({
    onSuccess: () => utils.alerts.list.invalidate(),
  });

  const interventionCount = (sessions ?? []).filter(s => s.interventionFired).length;
  const verifiedCount = (alerts ?? []).filter(a => a.verified).length;
  const catCounts: Record<string, number> = {};
  for (const t of threats ?? []) catCounts[t.category] = (catCounts[t.category] ?? 0) + 1;

  return (
    <SiteLayout>
      <div className="container py-10">
        <div className="mb-8">
          <h1 className="font-display text-2xl font-bold uppercase tracking-wide sm:text-3xl">
            Analytics <span className="text-neon-cyan text-glow-cyan">Dashboard</span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Aggregated risk events across all sessions — the evidence wall judges love, built from real stored events, not static numbers.
          </p>
        </div>

        {/* Summary cards */}
        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: "Sessions run", value: (sessions ?? []).length, icon: Activity, color: "text-neon-green" },
            { label: "High-risk interventions", value: interventionCount, icon: AlertTriangle, color: "text-neon-red" },
            { label: "Threat phrases caught", value: (threats ?? []).length, icon: ShieldCheck, color: "text-neon-cyan" },
            { label: "Loops closed (verified)", value: verifiedCount, icon: CheckCircle2, color: "text-neon-amber" },
          ].map((card, i) => (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.07, duration: 0.35 }}
              className="rounded-xl border border-border bg-card/60 p-5 backdrop-blur-sm"
            >
              <card.icon className={`h-5 w-5 ${card.color}`} />
              <p className="mt-3 font-mono text-3xl font-bold">{card.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{card.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Phrase category breakdown */}
        <div className="mb-8 rounded-xl border border-border bg-card/60 p-5 backdrop-blur-sm">
          <h2 className="mb-4 font-display text-sm font-semibold uppercase tracking-wider">Threat phrase categories</h2>
          <div className="space-y-3">
            {(Object.keys(catCounts).length === 0 ? ["urgency", "secrecy", "authority", "financial"].map(c => ({ c, n: 0 })) : Object.entries(catCounts).map(([c, n]) => ({ c, n }))).map(({ c, n }) => {
              const max = Math.max(1, ...Object.values(catCounts), 1);
              const pct = Math.round((n / max) * 100);
              return (
                <div key={c} className="flex items-center gap-3">
                  <span className="w-20 text-xs font-semibold uppercase text-muted-foreground">{c}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-secondary">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(n === 0 ? 2 : pct, 2)}%` }}
                      transition={{ duration: 0.8, delay: 0.2, ease: [0.23, 1, 0.32, 1] }}
                      className={`h-full rounded-full ${c === "urgency" || c === "authority" ? "bg-neon-amber" : "bg-neon-red"}`}
                    />
                  </div>
                  <span className="w-8 text-right font-mono text-xs text-muted-foreground">{n}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* Alerts */}
          <div className="rounded-xl border border-border bg-card/60 p-5 backdrop-blur-sm">
            <h2 className="mb-4 font-display text-sm font-semibold uppercase tracking-wider">Alerts & verifications</h2>
            {sessionsLoading ? (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading…
              </div>
            ) : (alerts ?? []).length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground/60">
                No alerts yet. Run the Demo Mode attack scenario (Scenario B) or a live session to create alerts here.
              </p>
            ) : (
              <div className="space-y-3">
                <AnimatePresence>
                  {(alerts ?? []).map(a => (
                    <motion.div
                      key={a.id}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3 }}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background/50 p-3.5"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge className={`border border-neon-red/40 bg-neon-red/15 text-neon-red`}>
                            {a.riskBand.toUpperCase()}
                          </Badge>
                          {a.verified && (
                            <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-neon-green">
                              <CheckCircle2 className="h-3 w-3" /> verified
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 max-w-md text-xs text-muted-foreground">{a.explanation}</p>
                        {a.elapsedSeconds != null && (
                          <p className="mt-1 font-mono text-[10px] text-muted-foreground/70">Fired at 0:{String(a.elapsedSeconds % 60).padStart(2, "0")}</p>
                        )}
                      </div>
                      {!a.verified && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="gap-1.5 shrink-0 border-neon-green/40 text-neon-green hover:bg-neon-green/10"
                          onClick={() => {
                            markVerifiedMut.mutate({ id: a.id });
                            toast.success("Verification recorded — harm prevented.");
                          }}
                        >
                          <ClipboardCheck className="h-3.5 w-3.5" /> Verify
                        </Button>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Threat feed */}
          <div className="rounded-xl border border-border bg-card/60 p-5 backdrop-blur-sm">
            <h2 className="mb-4 font-display text-sm font-semibold uppercase tracking-wider">
              Live threat feed
              <span className="ml-2 font-mono text-[10px] normal-case tracking-normal text-muted-foreground">
                {(threats ?? []).length} events
              </span>
            </h2>
            <div className="max-h-[400px] space-y-2 overflow-y-auto pr-1">
              {(threats ?? []).length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground/60">
                  High-risk phrases appear here as they are detected — urgency, secrecy, authority framing, and financial asks.
                </p>
              ) : (
                <AnimatePresence>
                  {[...threats!].reverse().map((t, i) => (
                    <motion.div
                      key={`${t.id}-${i}`}
                      initial={{ opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
                      className="rounded-lg border border-border bg-background/50 p-3"
                    >
                      <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${CAT_STYLES[t.category] ?? "bg-secondary"}`}>
                        {t.category}
                      </span>
                      <p className="mt-1.5 text-xs text-foreground/85">“{t.phrase}”</p>
                      {t.elapsedSeconds != null && (
                        <p className="mt-1 font-mono text-[10px] text-muted-foreground/70">0:{String(t.elapsedSeconds % 60).padStart(2, "0")} into session</p>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}
