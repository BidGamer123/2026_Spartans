import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { motion } from "framer-motion";
import { Activity, FileText, Lock, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BAND_COLORS, BAND_LABELS, type RiskBand } from "@shared/detection";

/* ------------------------------------------------------------------ */
/* Static class maps (dynamic string-built classes get purged by JIT)  */
/* ------------------------------------------------------------------ */

export const BAND_TEXT: Record<RiskBand, string> = {
  low: "text-neon-green",
  elevated: "text-neon-amber",
  high: "text-neon-red",
};

export const BAND_BORDER: Record<RiskBand, string> = {
  low: "border-neon-green/50",
  elevated: "border-neon-amber/50",
  high: "border-neon-red/50",
};

export const BAND_BG: Record<RiskBand, string> = {
  low: "bg-neon-green/10",
  elevated: "bg-neon-amber/10",
  high: "bg-neon-red/10",
};

export const BAND_BG_TAG: Record<RiskBand, string> = {
  low: "bg-neon-green/15",
  elevated: "bg-neon-amber/15",
  high: "bg-neon-red/15",
};

export const BAND_BAR: Record<RiskBand, string> = {
  low: "bg-neon-green",
  elevated: "bg-neon-amber",
  high: "bg-neon-red",
};

export const BAND_GLOW_BAR: Record<RiskBand, string> = {
  low: "shadow-[0_0_12px_rgba(57,255,133,0.5)]",
  elevated: "shadow-[0_0_12px_rgba(255,201,60,0.5)]",
  high: "shadow-[0_0_12px_rgba(255,51,85,0.55)]",
};

export const PULSE_ANIM: Record<RiskBand, string> = {
  low: "animate-pulse-glow-green",
  elevated: "animate-pulse-glow-amber",
  high: "animate-pulse-glow-red",
};

/* ------------------------------------------------------------------ */
/* Particle field background                                           */
/* ------------------------------------------------------------------ */

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hue: number;
}

export function ParticleField({ intensity = 45 }: { intensity?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let particles: Particle[] = [];

    const resize = () => {
      canvas.width = canvas.offsetWidth * window.devicePixelRatio;
      canvas.height = canvas.offsetHeight * window.devicePixelRatio;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    };
    resize();
    window.addEventListener("resize", resize);

    const W = () => canvas.offsetWidth;
    const H = () => canvas.offsetHeight;

    particles = Array.from({ length: intensity }, () => ({
      x: Math.random() * W(),
      y: Math.random() * H(),
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      r: Math.random() * 1.6 + 0.5,
      hue: Math.random() > 0.5 ? 175 : 145,
    }));

    const draw = () => {
      ctx.clearRect(0, 0, W(), H());
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = W();
        if (p.x > W()) p.x = 0;
        if (p.y < 0) p.y = H();
        if (p.y > H()) p.y = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.hue === 175 ? "rgba(34,224,255,0.55)" : "rgba(57,255,133,0.5)";
        ctx.fill();
      }
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const a = particles[i];
          const b = particles[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 110) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(34,224,255,${0.09 * (1 - d / 110)})`;
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [intensity]);

  return <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" aria-hidden />;
}

/* ------------------------------------------------------------------ */
/* Analysis Active indicator (required on every analysis screen)       */
/* ------------------------------------------------------------------ */

export function AnalysisActiveIndicator() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="inline-flex items-center gap-2 rounded-full border border-neon-green/40 bg-neon-green/10 px-3 py-1.5 text-xs font-medium text-neon-green"
    >
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-neon-green opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-neon-green" />
      </span>
      Analysis Active — transient processing, nothing persisted without your opt-in
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Trust badge (ambient, pulsing)                                      */
/* ------------------------------------------------------------------ */

const bandIcon = {
  low: ShieldCheck,
  elevated: ShieldAlert,
  high: ShieldX,
} as const;

export function TrustBadge({
  band,
  label = "Trust",
  large = false,
}: {
  band: RiskBand;
  label?: string;
  large?: boolean;
}) {
  const Icon = bandIcon[band];
  const pulseClass = PULSE_ANIM[band];

  return (
    <motion.div
      key={band}
      initial={{ scale: 0.95, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
      className={`inline-flex items-center gap-2 rounded-full border ${BAND_BORDER[band]} ${BAND_BG[band]} ${pulseClass} ${large ? "px-4 py-2" : "px-3 py-1.5"}`}
    >
      <Icon className={`${large ? "h-5 w-5" : "h-4 w-4"} ${BAND_TEXT[band]}`} />
      <span className={`font-display font-semibold tracking-wider uppercase ${large ? "text-sm" : "text-xs"} ${BAND_TEXT[band]}`}>
        {label}: {BAND_LABELS[band]}
      </span>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Signal lane — animated progress bar with confidence band label      */
/* ------------------------------------------------------------------ */

export function SignalLane({
  label,
  value,
  band,
  icon: Icon,
  detail,
  delay = 0,
}: {
  label: string;
  value: number;
  band: RiskBand;
  icon: typeof Activity;
  detail?: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: [0.23, 1, 0.32, 1] }}
      className="rounded-xl border border-border bg-card/70 p-4 backdrop-blur-sm"
    >
      <div className="mb-2.5 flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Icon className={`h-4 w-4 ${BAND_TEXT[band]}`} />
          {label}
        </span>
        <span className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold ${BAND_BG_TAG[band]} ${BAND_TEXT[band]}`}>
          {BAND_LABELS[band]}
        </span>
      </div>
      <div className="relative h-2 overflow-hidden rounded-full bg-secondary">
        <motion.div
          className={`h-full rounded-full ${BAND_BAR[band]} ${BAND_GLOW_BAR[band]}`}
          animate={{ width: `${Math.max(3, value)}%` }}
          transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
        />
      </div>
      {detail && <p className="mt-2 text-xs text-muted-foreground">{detail}</p>}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Hard-stop intervention modal                                        */
/* ------------------------------------------------------------------ */

export function InterventionModal({
  open,
  explanation,
  onVerify,
  onDismiss,
}: {
  open: boolean;
  explanation: string;
  onVerify: () => void;
  onDismiss: () => void;
}) {
  if (!open) return null;
  return (
    <Dialog open={open} onOpenChange={o => !o && onDismiss()}>
      <DialogContent className="border-neon-red/50 bg-background sm:max-w-lg">
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
          className="space-y-4"
        >
          <DialogHeader>
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full border border-neon-red/60 bg-neon-red/15 animate-pulse-glow-red">
              <ShieldAlert className="h-7 w-7 text-neon-red" />
            </div>
            <DialogTitle className="text-center font-display text-xl tracking-wide text-neon-red">
              Pause — Verify Before You Act
            </DialogTitle>
            <DialogDescription className="text-center text-sm leading-relaxed text-foreground/90">
              {explanation}
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-border bg-card/60 p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-neon-amber">Recommended next step</p>
            <p className="text-sm text-foreground/85">
              End this call and contact the person directly using a known, trusted number — not any number provided during this conversation. For family, use your pre-agreed safe word.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={onVerify}
              className="flex-1 rounded-lg bg-neon-red px-4 py-3 text-sm font-semibold text-white transition-transform hover:brightness-110 active:scale-[0.97]"
              style={{ boxShadow: "0 0 20px rgba(255,51,85,0.35)" }}
            >
              I verified through a separate channel
            </button>
            <button
              onClick={onDismiss}
              className="rounded-lg border border-border px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary active:scale-[0.97]"
            >
              Dismiss
            </button>
          </div>
          <p className="text-center text-[11px] text-muted-foreground">
            PulseGuard never asserts certainty — this is a signal to verify, not a verdict.
          </p>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Data policy modal (accessible from every analysis screen)           */
/* ------------------------------------------------------------------ */

export function DataPolicyDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-neon-cyan/40 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-base tracking-wide">
            <Lock className="h-4 w-4 text-neon-cyan" />
            PulseGuard Data Policy
          </DialogTitle>
          <DialogDescription>
            How we handle your audio, video, and transcripts.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm text-foreground/85">
          <div className="flex gap-3 rounded-lg border border-border bg-card/60 p-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-neon-green" />
            <div>
              <p className="font-medium">Transient processing by default</p>
              <p className="text-xs text-muted-foreground">
                Audio and video are analyzed in rolling buffers and discarded after scores are computed. Raw media is never stored.
              </p>
            </div>
          </div>
          <div className="flex gap-3 rounded-lg border border-border bg-card/60 p-3">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-neon-cyan" />
            <div>
              <p className="font-medium">Opt-in session saving only</p>
              <p className="text-xs text-muted-foreground">
                A session is persisted only when you explicitly toggle saving on. Otherwise, only anonymized risk events are retained.
              </p>
            </div>
          </div>
          <div className="flex gap-3 rounded-lg border border-border bg-card/60 p-3">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-neon-amber" />
            <div>
              <p className="font-medium">No third-party sharing</p>
              <p className="text-xs text-muted-foreground">
                Buffers are encrypted in transit and at rest. No media is shared with any third party beyond the declared analysis pipeline.
              </p>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">
            PulseGuard is a defensive tool that protects the person using it. It can never be installed as a hidden monitor on someone else's device.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Audio waveform visualizer                                           */
/* ------------------------------------------------------------------ */

export function WaveformVisualizer({ active, band }: { active: boolean; band: RiskBand }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;

    const color = {
      low: [57, 255, 133],
      elevated: [255, 201, 60],
      high: [255, 51, 85],
    }[band];

    const draw = () => {
      const W = canvas.offsetWidth;
      const H = canvas.offsetHeight;
      canvas.width = W * window.devicePixelRatio;
      canvas.height = H * window.devicePixelRatio;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
      ctx.clearRect(0, 0, W, H);

      const bars = Math.floor(W / 5);
      for (let i = 0; i < bars; i++) {
        const t = tRef.current;
        const x = (i / bars) * W;
        let amp = active ? 0.55 : 0.08;
        amp *= Math.sin(i * 0.35 + t * 2.2) * 0.5 + 0.5;
        amp *= Math.sin(i * 0.12 - t * 1.1) * 0.3 + 0.7;
        if (active) amp = Math.max(amp, 0.12);
        const h = Math.max(1.5, amp * H * 0.9);
        const y = (H - h) / 2;
        ctx.fillStyle = `rgba(${color[0]},${color[1]},${color[2]},${active ? 0.75 : 0.25})`;
        ctx.fillRect(x, y, 2.5, h);
      }
      tRef.current += 0.016;
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [active, band]);

  return <canvas ref={canvasRef} className="h-full w-full" aria-label="Audio waveform" />;
}

/* ------------------------------------------------------------------ */
/* Animated count-up stat (IntersectionObserver based)                 */
/* ------------------------------------------------------------------ */

export function CountUpStat({
  value,
  suffix = "",
  className = "",
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started.current) {
          started.current = true;
          const start = performance.now();
          const dur = 1400;
          const tick = (now: number) => {
            const p = Math.min(1, (now - start) / dur);
            const eased = 1 - Math.pow(1 - p, 3);
            setDisplay(Math.round(value * eased));
            if (p < 1) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }
      },
      { threshold: 0.4 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [value]);

  return (
    <span ref={ref} className={`font-mono tabular-nums ${className}`}>
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}
