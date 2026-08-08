import { SiteLayout } from "@/components/pulseguard/SiteLayout";
import {
  AnalysisActiveIndicator,
  DataPolicyDialog,
  InterventionModal,
  SignalLane,
  TrustBadge,
  WaveformVisualizer,
} from "@/components/pulseguard/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { trpc } from "@/lib/trpc";
import { fuseSignals, scoreToBand, type RiskBand } from "@shared/detection";
import { DEMO_SCENARIOS, type DemoScenario } from "@shared/scenarios";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, CheckCircle2, Eye, Headphones, MessagesSquare, Play, RotateCcw, Square, Waves } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type Tag = { id: number; category: string; phrase: string };

const DEMO_TAG_BG: Record<string, string> = {
  urgency: "bg-neon-amber/15 text-neon-amber border-neon-amber/40",
  secrecy: "bg-neon-red/15 text-neon-red border-neon-red/40",
  authority: "bg-neon-cyan/15 text-neon-cyan border-neon-cyan/40",
  financial: "bg-neon-red/20 text-neon-red border-neon-red/50",
};
const DEMO_TAG_TEXT: Record<string, string> = {
  urgency: "text-neon-amber",
  secrecy: "text-neon-red",
  authority: "text-neon-cyan",
  financial: "text-neon-red",
};
type Line = { id: number; text: string; risk: boolean; at: number };

export default function Demo() {
  const { data: scenarios } = trpc.demo.scenarios.useQuery();
  const [selected, setSelected] = useState<DemoScenario | null>(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [readings, setReadings] = useState({ audio: 5, video: 7, linguistic: 2 });
  const [band, setBand] = useState<RiskBand>("low");
  const [composite, setComposite] = useState(8);
  const [lines, setLines] = useState<Line[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [phaseLabel, setPhaseLabel] = useState<string | null>(null);
  const [interventionOpen, setInterventionOpen] = useState(false);
  const [verified, setVerified] = useState(false);
  const [ended, setEnded] = useState(false);
  const [dataPolicyOpen, setDataPolicyOpen] = useState(false);
  const [optedIn, setOptedIn] = useState(false);
  const tRef = useRef(0);
  const seenAt = useRef<Set<number>>(new Set());
  const tagId = useRef(0);
  const lineId = useRef(0);
  const scenarioRef = useRef<DemoScenario | null>(null);
  const readingsRef = useRef({ audio: 5, video: 7, linguistic: 2 });
  const bandRef = useRef<RiskBand>("low");
  const intervened = useRef(false);

  const open = (s: DemoScenario) => {
    scenarioRef.current = s;
    setSelected(s);
    setPlaying(false);
    resetState();
  };

  const utils = trpc.useUtils();
  const startSessionMut = trpc.sessions.start.useMutation();
  const finishSessionMut = trpc.sessions.finish.useMutation({
    onSuccess: () => utils.sessions.list.invalidate(),
  });
  const runSessionId = useRef<number | null>(null);

  const resetState = () => {
    setElapsed(0);
    setReadings({ audio: 5, video: 7, linguistic: 2 });
    readingsRef.current = { audio: 5, video: 7, linguistic: 2 };
    setBand("low");
    bandRef.current = "low";
    setComposite(8);
    setLines([]);
    setTags([]);
    setPhaseLabel(null);
    setInterventionOpen(false);
    setVerified(false);
    setEnded(false);
    tRef.current = 0;
    seenAt.current = new Set();
    tagId.current = 0;
    lineId.current = 0;
    intervened.current = false;
  };

  const stop = () => {
    setPlaying(false);
  };

  const run = async () => {
    if (!selected) return;
    resetState();
    setPlaying(true);
    if (optedIn) {
      try {
        const { id } = await startSessionMut.mutateAsync({ kind: "demo", label: `Demo: ${selected.title}`, optedIn: true });
        runSessionId.current = id;
      } catch {
        /* best-effort session recording */
      }
    }
    toast.success(`Playing “${selected.title}” — fully scripted, stable for live judging.`);
  };

  /* tick driver */
  useEffect(() => {
    if (!playing || !selected) return;
    const iv = setInterval(() => {
      const t = tRef.current + 1;
      tRef.current = t;
      setElapsed(t);
      const s = scenarioRef.current ?? selected;
      for (const ev of s.events) {
        if (seenAt.current.has(ev.at)) continue;
        if (ev.at === t || (ev.at < t && t - ev.at < 1)) {
          seenAt.current.add(ev.at);
          if (ev.readings) {
            readingsRef.current = ev.readings;
            setReadings(ev.readings);
            const fused = fuseSignals(ev.readings);
            bandRef.current = fused.band;
            setBand(fused.band);
            setComposite(Math.round(fused.composite));
          }
          if (ev.line) {
            const matchesRisk = /\b(wire|money|account|secret|don't tell|don't call|right now|hold on)\b/i.test(ev.line);
            lineId.current += 1;
            setLines(prev => [...prev.slice(-8), { id: lineId.current, text: ev.line!, risk: matchesRisk, at: t }]);
          }
          if (ev.threats && ev.threats.length > 0) {
            setTags(prev => [
              ...prev,
              ...ev.threats!.map(x => ({ id: tagId.current++, category: x.category, phrase: x.phrase })),
            ]);
          }
          if (ev.phaseLabel) {
            setPhaseLabel(ev.phaseLabel);
          }
          if (ev.end) {
            setPlaying(false);
            setEnded(true);
            if (runSessionId.current) {
              void finishSessionMut.mutateAsync({ id: runSessionId.current, riskBand: null, durationSeconds: elapsed });
              runSessionId.current = null;
            }
            return;
          }
        }
      }

      // small jitter while between scripted points
      const jitter = () => (Math.random() - 0.5) * 2;
      const base = readingsRef.current;
      const drifted = { audio: base.audio + jitter(), video: base.video + jitter(), linguistic: base.linguistic + jitter() * 0.5 };
      readingsRef.current = drifted;
      setReadings(drifted);
      const fused = fuseSignals(drifted);
      bandRef.current = fused.band;
      setBand(fused.band);
      setComposite(Math.round(fused.composite));

      // intervention on attack scenario escalation (at t>=36 readings put us in high)
      if (s.id === "attack" && fused.band === "high" && t >= 37 && !intervened.current) {
        intervened.current = true;
        setInterventionOpen(true);
      }
      if (s.id === "resolution" && t >= 14 && !intervened.current) {
        intervened.current = true;
        setVerified(true);
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [playing, selected]);

  const meterColor = band === "low" ? "#39ff85" : band === "elevated" ? "#ffc93c" : "#ff3355";

  return (
    <SiteLayout>
      <div className="container py-10">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold uppercase tracking-wide sm:text-3xl">
              Demo <span className="text-neon-green text-glow-green">Mode</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Three fully scripted scenarios — stable and safe for live judging with no dependency on live data or network conditions. Click a scenario, then press play.
            </p>
          </div>
          <AnalysisActiveIndicator />
        </div>
        <div className="mb-4 flex items-center gap-3">
          <button onClick={() => setDataPolicyOpen(true)} className="text-xs text-neon-cyan underline-offset-2 hover:underline">
            View data policy
          </button>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <Switch checked={optedIn} onCheckedChange={setOptedIn} />
            Save demo runs (off by default — transient processing)
          </label>
        </div>

        {/* Scenario selector */}
        <div className="mb-8 grid gap-4 md:grid-cols-3">
          {scenarios?.map((s, i) => {
            const active = selected?.id === s.id;
            const cardCls = s.phase === "genuine"
              ? (active ? "border-neon-green/60 bg-neon-green/10" : "border-border bg-card/60 hover:border-neon-cyan/40")
              : s.phase === "attack"
                ? (active ? "border-neon-red/60 bg-neon-red/10" : "border-border bg-card/60 hover:border-neon-cyan/40")
                : (active ? "border-neon-cyan/60 bg-neon-cyan/10" : "border-border bg-card/60 hover:border-neon-cyan/40");
            const badgeCls = s.phase === "genuine"
              ? "bg-neon-green/15 text-neon-green border-neon-green/40"
              : s.phase === "attack"
                ? "bg-neon-red/15 text-neon-red border-neon-red/40"
                : "bg-neon-cyan/15 text-neon-cyan border-neon-cyan/40";
            return (
              <motion.button
                key={s.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08, duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
                onClick={() => open(s)}
                className={`group rounded-xl border p-5 text-left transition-all ${cardCls}`}
              >
                <div className="flex items-center justify-between">
                  <Badge className={`border ${badgeCls}`}>
                    {s.phase}
                  </Badge>
                  {active && <Play className="h-4 w-4 text-foreground" />}
                </div>
                <h3 className="mt-3 font-display text-sm font-semibold uppercase tracking-wider">{s.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{s.description}</p>
                <p className="mt-3 font-mono text-[10px] text-muted-foreground/70">
                  ~{Math.round(s.durationSeconds / 60)}:{String(s.durationSeconds % 60).padStart(2, "0")} scripted runtime
                </p>
              </motion.button>
            );
          })}
        </div>

        {/* Player */}
        {selected && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
            className="rounded-2xl border border-border bg-card/60 p-6 backdrop-blur-sm"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="font-display text-lg font-semibold uppercase tracking-wider">{selected.title}</h2>
                {phaseLabel && (
                  <Badge className="animate-in fade-in slide-in-from-bottom-1 border-neon-cyan/40 bg-neon-cyan/15 text-neon-cyan">
                    {phaseLabel}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                {!playing ? (
                  <Button className="gap-2 glow-green" onClick={run}>
                    <Play className="h-4 w-4" /> {ended || lines.length > 0 ? "Replay" : "Play scenario"}
                  </Button>
                ) : (
                  <Button variant="outline" className="gap-2" onClick={stop}>
                    <Square className="h-4 w-4" /> Pause
                  </Button>
                )}
                <Button variant="outline" size="icon" onClick={() => { open(selected); }} aria-label="Reset">
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="mb-5 flex items-center gap-2 font-mono text-xs text-muted-foreground">
              <Waves className="h-3.5 w-3.5 text-neon-cyan" />
              <span>ELAPSED</span>
              <span className="text-foreground">0:{String(elapsed % 60).padStart(2, "0")}</span>
              <span className="ml-2">/ {Math.round(selected.durationSeconds / 60)}:{String(selected.durationSeconds % 60).padStart(2, "0")}</span>
            </div>

            {/* Trust row + meter */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <TrustBadge band={band} label="Trust" large />
              <div className="w-full max-w-md flex-1 min-w-[240px]">
                <div className="relative h-2.5 overflow-hidden rounded-full bg-secondary">
                  <div className="absolute inset-y-0 left-[39%] w-px bg-border" />
                  <div className="absolute inset-y-0 left-[67%] w-px bg-border" />
                  <motion.div
                    className="h-full rounded-full"
                    animate={{ width: `${Math.max(3, composite)}%`, backgroundColor: meterColor }}
                    transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
                    style={{ boxShadow: `0 0 14px ${meterColor}88` }}
                  />
                </div>
                <div className="mt-1 flex justify-between text-[9px] font-semibold uppercase tracking-widest text-muted-foreground">
                  <span className="text-neon-green">Low</span>
                  <span className="text-neon-amber">Elevated</span>
                  <span className="text-neon-red">High</span>
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <SignalLane label="Audio Authenticity" value={readings.audio} band={bandFrom(readings.audio)} icon={Headphones} delay={0} />
              <SignalLane label="Video rPPG" value={readings.video} band={bandFrom(readings.video)} icon={Eye} delay={0.08} />
              <SignalLane label="Linguistic Patterns" value={readings.linguistic} band={bandFrom(readings.linguistic)} icon={MessagesSquare} delay={0.16} />
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-border bg-background/60 p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-neon-green">Simulated waveform</p>
                <div className="h-20">
                  <WaveformVisualizer active={playing} band={band} />
                </div>
              </div>
              <div className="rounded-xl border border-border bg-background/60 p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-neon-amber">Streaming transcript</p>
                <div className="h-20 space-y-1.5 overflow-hidden text-xs">
                  <AnimatePresence>
                    {lines.slice(-3).map(line => (
                      <motion.p
                        key={line.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className={line.risk ? "font-medium text-neon-amber" : "text-muted-foreground"}
                      >
                        {line.text}
                        {line.risk && <span className="ml-2 text-[10px] text-neon-red">● risk phrase</span>}
                      </motion.p>
                    ))}
                  </AnimatePresence>
                  {lines.length === 0 && (
                    <p className="text-muted-foreground/60 italic">Press play to start the scenario…</p>
                  )}
                </div>
              </div>
            </div>

            {/* Threat feed */}
            <div className="mt-4 flex min-h-[84px] flex-wrap gap-2">
              <AnimatePresence>
                {tags.map(tag => (
                  <motion.div
                    key={tag.id}
                    initial={{ opacity: 0, scale: 0.95, y: 6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                    className={`rounded-lg border px-3 py-2 text-xs ${DEMO_TAG_BG[tag.category] ?? "bg-secondary text-foreground border-border"}`}
                  >
                    <span className={`mr-2 font-mono text-[10px] font-semibold uppercase ${DEMO_TAG_TEXT[tag.category] ?? "text-foreground"}`}>
                      {tag.category}
                    </span>
                    “{tag.phrase}”
                  </motion.div>
                ))}
              </AnimatePresence>
              {tags.length === 0 && (
                <p className="m-auto text-xs text-muted-foreground/60">Threat events appear here as the linguistic layer scans the stream.</p>
              )}
            </div>

            {verified && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 rounded-lg border border-neon-green/40 bg-neon-green/10 p-3 text-sm font-medium text-neon-green"
              >
                <CheckCircle2 className="mr-2 inline h-4 w-4" /> Loop closed — verified via separate channel, no money moved.
              </motion.div>
            )}
          </motion.div>
        )}
      </div>

      <DataPolicyDialog open={dataPolicyOpen} onOpenChange={setDataPolicyOpen} />
      <InterventionModal
        open={interventionOpen}
        explanation={selected?.id === "attack" ? "This scenario shows compound risk: high composite readings together with high-risk conversational patterns. The correct response is to pause and verify — end the call and reach the person through a known, trusted number. Never use any number provided during the call itself." : "The scenario reached an elevated risk state. This demo shows the hard-stop mechanism — the right response is always to verify through a separate, trusted channel."}
        onVerify={() => {
          setInterventionOpen(false);
          setVerified(true);
          toast.success("Verified through a separate channel — harm prevented.");
        }}
        onDismiss={() => setInterventionOpen(false)}
      />
    </SiteLayout>
  );
}

function bandFrom(score: number): RiskBand {
  return score >= 68 ? "high" : score >= 40 ? "elevated" : "low";
}
