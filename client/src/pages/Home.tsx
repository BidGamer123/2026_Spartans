import { SiteLayout } from "@/components/pulseguard/SiteLayout";
import { ParticleField, CountUpStat } from "@/components/pulseguard/shared";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Eye,
  Headphones,
  Lock,
  MessagesSquare,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { Link } from "wouter";

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-60px" },
  transition: { duration: 0.6, ease: [0.23, 1, 0.32, 1] as const },
};

const STATS = [
  { value: 893.35, suffix: "M", label: "US AI-fraud losses, 2025 (FBI IC3)", display: 893, decimals: 2 },
  { value: 40, suffix: "B", label: "Projected GenAI fraud losses by 2027 (Deloitte)", display: 40, decimals: 0 },
  { value: 55, suffix: "%", label: "Average human deepfake detection accuracy", display: 55, decimals: 0 },
  { value: 25.5, suffix: "M", label: "Largest live-call deepfake fraud — Arup (USD)", display: 25, decimals: 1 },
];

function StatCard({ stat, i }: { stat: (typeof STATS)[number]; i: number }) {
  return (
    <motion.div
      {...fadeUp}
      transition={{ ...fadeUp.transition, delay: i * 0.08 }}
      className="group rounded-xl border border-border bg-card/60 p-5 backdrop-blur-sm transition-colors hover:border-neon-cyan/40"
    >
      <div className="font-mono text-3xl font-bold text-neon-cyan text-glow-cyan">
        ${stat.decimals > 0 ? stat.display + (stat.decimals === 2 ? ".35" : ".5") : stat.display}
        {stat.suffix}
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{stat.label}</p>
    </motion.div>
  );
}

const DIFFS = [
  {
    icon: Radar,
    title: "Present during the call",
    body: "Competitors verify uploads or gate enterprise streams. PulseGuard watches the live call — the moment that actually matters — and intervenes before money moves.",
  },
  {
    icon: Activity,
    title: "Three-signal fusion",
    body: "Audio spoof detection, physiological rPPG video analysis, and conversational risk patterns fuse into one composite band — no single fragile signal decides your safety.",
  },
  {
    icon: ShieldAlert,
    title: "Intervenes, doesn't just score",
    body: "A hard stop fires only on compound risk: elevated media signals plus a high-risk ask. Copy says \u201cverify before you act\u201d — never \u201cthis is fake.\u201d",
  },
  {
    icon: Lock,
    title: "Private by default",
    body: "Transient processing, no persistent recording without explicit opt-in, and a visible Analysis Active indicator in every state where capture runs.",
  },
];

const SIGNALS = [
  { icon: Headphones, color: "text-neon-green", title: "Audio Authenticity", body: "Spectral + learned spoof features on a rolling 4s window, refreshed every second." },
  { icon: Eye, color: "text-neon-cyan", title: "Video rPPG", body: "Remote photoplethysmography reads the invisible pulse in real skin — synthetic faces can't fake it consistently." },
  { icon: MessagesSquare, color: "text-neon-amber", title: "Linguistic Risk", body: "Streaming transcript scanned for urgency, secrecy, authority framing, and financial asks. \u201cDon't verify\u201d is the loudest alarm." },
];

export default function Home() {
  return (
    <SiteLayout>
      {/* ---------- HERO ---------- */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(34,224,255,0.12),transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_80%_20%,rgba(57,255,133,0.07),transparent)]" />

        <div className="container relative flex min-h-[82vh] flex-col items-center justify-center py-20 text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-1.5 text-xs font-medium tracking-wide text-neon-cyan"
          >
            <Zap className="h-3.5 w-3.5" />
            Real-time protection for the moment that matters — the live call
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08, ease: [0.23, 1, 0.32, 1] }}
            className="font-display text-4xl font-black uppercase leading-[1.05] tracking-tight sm:text-6xl lg:text-7xl"
          >
            Is the person on the{" "}
            <span className="text-neon-cyan text-glow-cyan">other end</span>
            <br />
            really who they{" "}
            <span className="text-neon-green text-glow-green">claim</span> to be?
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg"
          >
            PulseGuard fuses audio spoof detection, physiological video analysis, and
            conversational risk patterns into one continuously updating trust indicator —
            and interrupts with a plain-language nudge to verify{" "}
            <em className="text-neon-amber">before the money moves</em>.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.24, ease: [0.23, 1, 0.32, 1] }}
            className="mt-9 flex flex-col items-center gap-3 sm:flex-row"
          >
            <Link href="/demo">
              <Button size="lg" className="h-12 gap-2 px-7 text-base glow-green">
                Enter the Demo <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/monitor">
              <Button size="lg" variant="outline" className="h-12 gap-2 px-7 text-base border-neon-cyan/40 text-neon-cyan hover:bg-neon-cyan/10">
                <Radar className="h-4 w-4" /> Live Monitor
              </Button>
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.5 }}
            className="mt-12 w-full max-w-3xl rounded-xl border border-border bg-card/50 p-4 backdrop-blur-sm"
          >
            <div className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-neon-green" /> Never asserts "this is fake"</span>
              <span className="flex items-center gap-1.5"><Lock className="h-3.5 w-3.5 text-neon-cyan" /> Transient processing by default</span>
              <span className="flex items-center gap-1.5"><Radar className="h-3.5 w-3.5 text-neon-amber" /> Works with audio-only calls</span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ---------- THREAT STATS ---------- */}
      <section className="relative border-y border-border/60 bg-background/70 py-16">
        <div className="container">
          <motion.div {...fadeUp} className="mb-10 text-center">
            <h2 className="font-display text-2xl font-bold uppercase tracking-wide sm:text-3xl">
              The threat is <span className="text-neon-red text-glow-red">no longer theoretical</span>
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-muted-foreground">
              Sourceable numbers from the FBI, Deloitte, Gartner, and documented incidents — not vendor telemetry.
            </p>
          </motion.div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STATS.map((stat, i) => (
              <StatCard key={stat.label} stat={stat} i={i} />
            ))}
          </div>
          <motion.p {...fadeUp} transition={{ ...fadeUp.transition, delay: 0.35 }} className="mt-6 text-center text-xs text-muted-foreground">
            A peer-reviewed meta-analysis of 56 studies puts average human deepfake-detection accuracy at ~55% — a coin flip. Humans cannot gut-check their way out of this.
          </motion.p>
        </div>
      </section>

      {/* ---------- SIGNAL LANES INTRO ---------- */}
      <section className="relative py-20">
        <div className="container">
          <motion.div {...fadeUp} className="mb-12 text-center">
            <h2 className="font-display text-2xl font-bold uppercase tracking-wide sm:text-3xl">
              Three independent signals, <span className="text-neon-cyan text-glow-cyan">one honest verdict</span>
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-muted-foreground">
              Single-signal detectors collapse from high-90s lab accuracy to ~65% in the real world. Fusion is the defense.
            </p>
          </motion.div>
          <div className="grid gap-5 md:grid-cols-3">
            {SIGNALS.map((s, i) => (
              <motion.div
                key={s.title}
                {...fadeUp}
                transition={{ ...fadeUp.transition, delay: i * 0.1 }}
                className="rounded-xl border border-border bg-card/60 p-6 backdrop-blur-sm transition-colors hover:border-neon-green/30"
              >
                <s.icon className={`h-7 w-7 ${s.color}`} />
                <h3 className="mt-4 font-display text-sm font-semibold uppercase tracking-wider">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- DIFFERENTIATORS ---------- */}
      <section className="relative border-y border-border/60 bg-background/70 py-20">
        <div className="container">
          <motion.div {...fadeUp} className="mb-12">
            <h2 className="font-display text-2xl font-bold uppercase tracking-wide sm:text-3xl">
              Built for the gap <span className="text-neon-green text-glow-green">everyone else leaves open</span>
            </h2>
          </motion.div>
          <div className="grid gap-5 md:grid-cols-2">
            {DIFFS.map((d, i) => (
              <motion.div
                key={d.title}
                {...fadeUp}
                transition={{ ...fadeUp.transition, delay: i * 0.08 }}
                className="flex gap-4 rounded-xl border border-border bg-card/60 p-6 backdrop-blur-sm"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-neon-cyan/30 bg-neon-cyan/10">
                  <d.icon className="h-5 w-5 text-neon-cyan" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-semibold uppercase tracking-wider">{d.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{d.body}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section className="relative overflow-hidden py-20">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_70%_at_50%_50%,rgba(57,255,133,0.08),transparent)]" />
        <div className="container relative text-center">
          <motion.div {...fadeUp}>
            <h2 className="font-display text-2xl font-bold uppercase tracking-wide sm:text-4xl">
              See it work before the <span className="text-neon-red text-glow-red">bad call</span> arrives
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm text-muted-foreground">
              Walk through the three scripted scenarios judges ask for: a genuine call that stays green, an attack that escalates to a hard stop, and a verification that closes the loop.
            </p>
            <Link href="/demo">
              <Button size="lg" className="mt-8 h-13 gap-2 px-8 glow-green">
                Run the Demo <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>
    </SiteLayout>
  );
}
