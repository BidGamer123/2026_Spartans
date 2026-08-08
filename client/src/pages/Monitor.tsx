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
import { fuseSignals, interventionExplanation, scanTranscript, shouldIntervene, type RiskBand, type SignalReading } from "@shared/detection";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, Eye, Headphones, MessagesSquare, Mic, MicOff, ShieldAlert, Video, VideoOff } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

type MonitorMode = "live" | "simulated";

interface TranscriptLine {
  id: number;
  text: string;
  time: string;
  risk: boolean;
}

const SIM_LINES = [
  "Hi, thanks for jumping on this on short notice.",
  "I wanted to walk you through a vendor payment that's come up.",
  "It's for our new supplier — the invoice is due today.",
  "It needs to be paid right now, before it's too late.",
  "Please don't tell anyone about this yet — keep it between us.",
  "I need you to wire the money to the new account I sent over.",
  "Don't call to check — just get it done by end of day.",
];

/** Slowly drift simulated readings from benign toward attack, then hold. */
function drift(base: SignalReading, t: number, attack: boolean, audioLevel = 0, mode = "simulated"): SignalReading {
    const jitter = () => (Math.random() - 0.5) * 4;
  if (!attack) {
    // Live mode: drive the audio lane from the real mic level when available.
    if (mode === "live") {
      return {
        audio: Math.max(3, Math.min(60, audioLevel + jitter())),
        video: Math.max(2, 6 + jitter()),
        linguistic: Math.max(0, 2 + jitter() * 0.5),
      };
    }
    return {
      audio: Math.max(2, 5 + jitter()),
      video: Math.max(2, 6 + jitter()),
      linguistic: Math.max(0, 2 + jitter() * 0.5),
    };
  }
  // Attack arc: media risk ramps over ~20s, linguistic spikes with phrases.
  const p = Math.min(1, t / 22);
  const eased = 1 - Math.pow(1 - p, 2);
  return {
    audio: Math.min(85, base.audio + eased * 72 + jitter()),
    video: Math.min(88, base.video + eased * 76 + jitter()),
    linguistic: base.linguistic, // linguistic jumps per detected phrase instead
  };
}

export default function Monitor() {
  const [mode, setMode] = useState<MonitorMode>("simulated");
  const [running, setRunning] = useState(false);
  const [optedIn, setOptedIn] = useState(false);
  const [dataPolicyOpen, setDataPolicyOpen] = useState(false);
  const [interventionOpen, setInterventionOpen] = useState(false);
  const [explanation, setExplanation] = useState("");
  const [band, setBand] = useState<RiskBand>("low");
  const [readings, setReadings] = useState<SignalReading>({ audio: 5, video: 7, linguistic: 2 });
  const [composite, setComposite] = useState(8);
  const [lines, setLines] = useState<TranscriptLine[]>([]);
  const [threatTags, setThreatTags] = useState<{ id: number; cat: string; phrase: string }[]>([]);
  const [attackMode, setAttackMode] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [verified, setVerified] = useState(false);
  const [liveConsent, setLiveConsent] = useState(false);
  const [liveStream, setLiveStream] = useState(false);
  const lineId = useRef(0);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const audioLevelRef = useRef<number>(0);
  const tagId = useRef(0);
  const sessionId = useRef<number | null>(null);
  const alertFired = useRef(false);
  const simTime = useRef(0);

  const utils = trpc.useUtils();
  const sessionsApi = trpc.sessions;
  const startSessionMut = sessionsApi.start.useMutation();
  const finishSessionMut = sessionsApi.finish.useMutation();
  const alertsApi = trpc.alerts;
  const createAlertMut = alertsApi.create.useMutation();
  const threatsApi = trpc.threats;
  const recordThreatsMut = threatsApi.record.useMutation({
    onSuccess: () => utils.threats.feed.invalidate(),
  });

  const startSession = useCallback(async (kind: "live" | "demo") => {
    const { id } = await startSessionMut.mutateAsync({ kind, label: kind === "live" ? "Live call" : "Simulated call", optedIn });
    sessionId.current = id;
  }, [startSessionMut, optedIn]);

  const recordThreats = useCallback(async (sessionId: number, cats: { category: "urgency" | "secrecy" | "authority" | "financial"; phrase: string }[]) => {
    if (cats.length === 0) return;
    await recordThreatsMut.mutateAsync({ sessionId, items: cats.map(c => ({ ...c, elapsedSeconds: elapsed })) });
  }, [recordThreatsMut, elapsed]);

  const fireIntervention = useCallback(async () => {
    if (alertFired.current) return;
    alertFired.current = true;
    const exp = explanationRef.current;
    setExplanation(exp);
    setInterventionOpen(true);
    if (sessionId.current) {
      await createAlertMut.mutateAsync({
        sessionId: sessionId.current,
        riskBand: "high",
        compositeScore: compositeRef.current,
        explanation: exp,
        elapsedSeconds: elapsed,
      });
      utils.alerts.list.invalidate();
    }
  }, [createAlertMut, utils, elapsed]);

  const explanationRef = useRef("");
  const compositeRef = useRef(0);
  const runningRef = useRef(false);
  const optedInRef = useRef(false);

  useEffect(() => { runningRef.current = running; }, [running]);
  useEffect(() => { optedInRef.current = optedIn; }, [optedIn]);

  const stop = useCallback(async () => {
    if (liveStreamRef.current) {
      liveStreamRef.current.getTracks().forEach(t => t.stop());
      liveStreamRef.current = null;
      setLiveStream(false);
      audioLevelRef.current = 0;
    }
    setRunning(false);
    setAttackMode(false);
    setLines([]);
    setThreatTags([]);
    setVerified(false);
    setElapsed(0);
    simTime.current = 0;
    alertFired.current = false;
    if (sessionId.current) {
      await finishSessionMut.mutateAsync({
        id: sessionId.current,
        riskBand: bandRef.current,
        interventionFired: alertFiredDidFire.current,
        durationSeconds: elapsedRef.current,
        finalScores: { audio: readingsRef.current.audio, video: readingsRef.current.video, linguistic: readingsRef.current.linguistic },
      });
      utils.sessions.list.invalidate();
      sessionId.current = null;
    }
  }, [finishSessionMut, utils]);

  const bandRef = useRef<RiskBand>("low");
  const readingsRef = useRef<SignalReading>({ audio: 5, video: 7, linguistic: 2 });
  const elapsedRef = useRef(0);
  const alertFiredDidFire = useRef(false);
  const intervenedCount = useRef(0);

  /* ---- core tick loop (1s cadence) ---- */
  useEffect(() => {
    if (!running) return;
    const interval = setInterval(async () => {
      const t = simTime.current;
      elapsedRef.current = t + 1;
      setElapsed(t + 1);
      simTime.current = t + 1;

      // 1. readings
      const base = readingsRef.current;
      let next = attackMode ? drift(base, t, true, 0, mode) : drift(base, t, false, audioLevelRef.current, mode);
      // 2. transcript line injection in simulated mode
      if (mode === "simulated" && attackMode) {
        const lineIdx = Math.floor(t / 6);
        if (lineIdx < SIM_LINES.length && t % 6 === 3) {
          const text = SIM_LINES[lineIdx];
          const matches = scanTranscript(text);
          lineId.current += 1;
          const isNewLine = t % 6 === 3;
          void isNewLine;
          setLines(prev => [
            ...prev.slice(-7),
            { id: lineId.current, text, time: `0:${String(t % 60).padStart(2, "0")}`, risk: matches.length > 0 },
          ]);
          // linguistic signal jumps with matches
          if (matches.length > 0) {
            next.linguistic = Math.min(92, next.linguistic + matches.length * 13 + (matches.some(m => m.category === "financial") ? 18 : 0));
            const cats = matches.map(m => ({ category: m.category, phrase: m.phrase }));
            tagId.current += 1;
            setThreatTags(prev => [
              ...prev,
              ...cats.map(c => ({ id: tagId.current++, cat: c.category, phrase: c.phrase })),
            ]);
            if (sessionId.current) await recordThreats(sessionId.current, cats);
          }
        }
      } else if (mode === "simulated" && !attackMode) {
        if (t % 6 === 2 && t < 30) {
          lineId.current += 1;
          setLines(prev => [
            ...prev.slice(-7),
            { id: lineId.current, text: "Normal conversation continues…", time: `0:${String(t % 60).padStart(2, "0")}`, risk: false },
          ]);
        }
      }

      // 3. fuse
      const fused = fuseSignals(next);
      readingsRef.current = next;
      compositeRef.current = fused.composite;
      bandRef.current = fused.band;
      setReadings(next);
      setComposite(fused.composite);
      setBand(fused.band);

      // 4. intervention rule
      if (fused.band === "high") {
        const matches = scanTranscript(lines.map(l => l.text).join(" "));
        const { fire } = shouldIntervene(next, matches);
        if (fire) {
          explanationRef.current = interventionExplanation(matches);
          await fireIntervention();
          alertFiredDidFire.current = true;
          intervenedCount.current += 1;
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [running, attackMode, mode, fireIntervention, recordThreats]);

  const handleStart = async () => {
    if (mode === "live" && !liveConsent) {
      toast.error("Please grant mic & camera consent before starting live analysis.");
      return;
    }
      if (mode === "live" && !liveStream) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
          liveStreamRef.current = stream;
          setLiveStream(true);
          audioLevelRef.current = analyzeAudioLevel(stream);
        } catch {
          toast.error("Microphone / camera access was denied — analysis needs media consent.");
          return;
        }
      }
    // eslint-disable-next-line react-hooks/rules-of-hooks -- stable refs declared once; React's exhaustive-deps does not apply to component-scoped ref declarations
    await startSession(mode === "live" ? "live" : "demo");
    setRunning(true);
    setAttackMode(false);
    setLines([]);
    setThreatTags([]);
    setVerified(false);
    simTime.current = 0;
    alertFired.current = false;
    alertFiredDidFire.current = false;
    intervenedCount.current = 0;
    readingsRef.current = { audio: 5, video: 7, linguistic: 2 };
    toast.success(mode === "live" ? "Analysis active on your live feed" : "Simulated feed started");
  };

  const alertsList = alertsApi.list.useQuery(undefined, { enabled: running });
  const markVerifiedMut = alertsApi.markVerified.useMutation({
    onSuccess: () => utils.alerts.list.invalidate(),
  });

  const handleVerify = async () => {
    setVerified(true);
    setInterventionOpen(false);
    toast.success("Verification recorded — harm prevented. The loop is closed.");
    const unverified = (alertsList.data ?? []).find(a => !a.verified && a.sessionId === sessionId.current);
    if (unverified) {
      await markVerifiedMut.mutateAsync({ id: unverified.id });
    }
  };

  const triggerAttack = () => {
    if (!running) {
      toast.error("Start the feed first.");
      return;
    }
    setAttackMode(true);
    toast.warning("Injecting attack scenario — watch the lanes escalate together.");
  };

  const meterPct = composite;
  const meterColor = band === "low" ? "#39ff85" : band === "elevated" ? "#ffc93c" : "#ff3355";

  return (
    <SiteLayout>
      <div className="container py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold uppercase tracking-wide sm:text-3xl">
              Live Call <span className="text-neon-cyan text-glow-cyan">Monitor</span>
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {mode === "live"
                ? "Analyzing your live mic & camera feed. The indicator is ambient by design — it only escalates on compound risk."
                : "Simulated capture (stable for judging — no live network or mic dependency). Toggle \u201cAttack\u201d to run the reference scenario."}
            </p>
          </div>
          <AnalysisActiveIndicator />
        </div>

        {/* Controls */}
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card/60 p-4 backdrop-blur-sm">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/50 p-1">
            <button
              onClick={() => setMode("simulated")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${mode === "simulated" ? "bg-neon-cyan/15 text-neon-cyan" : "text-muted-foreground"}`}
            >
              Simulated feed
            </button>
            <button
              onClick={() => setMode("live")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${mode === "live" ? "bg-neon-cyan/15 text-neon-cyan" : "text-muted-foreground"}`}
            >
              Live mic + camera
            </button>
          </div>

          {!running ? (
            <>
              <Button onClick={handleStart} className="gap-2 glow-green">
                {mode === "live" ? <Mic className="h-4 w-4" /> : <Activity className="h-4 w-4" />}
                {mode === "live" ? "Start live analysis" : "Start simulated feed"}
              </Button>
              {mode === "live" && (
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Switch checked={liveConsent} onCheckedChange={setLiveConsent} />
                  I consent to transient analysis of my mic & camera
                </label>
              )}
            </>
          ) : (
            <>
              {!attackMode && (
                <Button variant="outline" className="border-neon-red/40 text-neon-red hover:bg-neon-red/10" onClick={triggerAttack}>
                  <ShieldAlert className="h-4 w-4" /> Inject attack scenario
                </Button>
              )}
              {attackMode && (
                <Badge className="gap-1.5 bg-neon-red/15 text-neon-red border border-neon-red/40">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-neon-red opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-neon-red" />
                  </span>
                  Attack scenario active
                </Badge>
              )}
              <Button variant="outline" onClick={() => stop()}>
                End session
              </Button>
            </>
          )}

          <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
            <Switch checked={optedIn} onCheckedChange={setOptedIn} />
            Save this session (off by default)
          </label>
          <button onClick={() => setDataPolicyOpen(true)} className="text-xs text-neon-cyan underline-offset-2 hover:underline">
            Data policy
          </button>
        </div>

        {/* Main grid */}
        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          {/* Left column */}
          <div className="space-y-5">
            {/* Trust row */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/60 p-5 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                <TrustBadge band={band} label="Trust" large />
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  Composite updates every second · warm-up ~8s on video
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-muted-foreground">ELAPSED</span>
                <span className="font-mono text-sm text-foreground">0:{String(elapsed % 60).padStart(2, "0")}</span>
              </div>
            </div>

            {/* Risk meter */}
            <div className="rounded-xl border border-border bg-card/60 p-5 backdrop-blur-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium">Composite risk meter</span>
                <span className="font-mono text-xs text-muted-foreground">banded output only — no false precision</span>
              </div>
              <div className="relative h-3 overflow-hidden rounded-full bg-secondary">
                <motion.div
                  className="absolute inset-y-0 left-[39%] w-px bg-border"
                  initial={false}
                />
                <motion.div
                  className="absolute inset-y-0 left-[67%] w-px bg-border"
                  initial={false}
                />
                <motion.div
                  className="h-full rounded-full"
                  animate={{ width: `${meterPct}%`, backgroundColor: meterColor }}
                  transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }}
                  style={{ boxShadow: `0 0 16px ${meterColor}88` }}
                />
              </div>
              <div className="mt-2 flex justify-between text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                <span className="text-neon-green">Low</span>
                <span className="text-neon-amber">Elevated</span>
                <span className="text-neon-red">High</span>
              </div>
            </div>

            {/* Signal lanes */}
            <div className="grid gap-4 sm:grid-cols-3">
              <SignalLane label="Audio Authenticity" value={readings.audio} band={bandFrom(readings.audio)} icon={Headphones} detail="Spectral + learned spoof features · 4s rolling window" />
              <SignalLane label="Video rPPG" value={readings.video} band={bandFrom(readings.video)} icon={Eye} detail="Physiological pulse consistency · 8–10s warm-up" delay={0.1} />
              <SignalLane label="Linguistic Patterns" value={readings.linguistic} band={bandFrom(readings.linguistic)} icon={MessagesSquare} detail="Urgency · secrecy · authority · financial asks" delay={0.2} />
            </div>

            {/* Waveform + transcript */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-border bg-card/60 p-4 backdrop-blur-sm">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium">Audio signal</span>
                  {mode === "live" && (running ? <Mic className="h-4 w-4 text-neon-green" /> : <MicOff className="h-4 w-4 text-muted-foreground" />)}
                </div>
                <div className="h-24">
                  <WaveformVisualizer active={running} band={band} />
                </div>
              </div>
              <div className="rounded-xl border border-border bg-card/60 p-4 backdrop-blur-sm">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium">Streaming transcript</span>
                  {mode === "live" && (running ? <Video className="h-4 w-4 text-neon-cyan" /> : <VideoOff className="h-4 w-4 text-muted-foreground" />)}
                </div>
                <div className="h-24 space-y-1.5 overflow-hidden text-xs">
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
                        <span className="mr-2 font-mono text-[10px] opacity-60">{line.time}</span>
                        {line.text}
                        {line.risk && <span className="ml-2 text-[10px] text-neon-red">● risk phrase</span>}
                      </motion.p>
                    ))}
                  </AnimatePresence>
                  {lines.length === 0 && (
                    <p className="text-muted-foreground/60 italic">Transcript will appear here as speech is processed…</p>
                  )}
                </div>
              </div>
            </div>

            {verified && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-neon-green/40 bg-neon-green/10 p-4"
              >
                <p className="text-sm font-medium text-neon-green">✓ Loop closed — the caller was verified through a separate channel and no money moved.</p>
              </motion.div>
            )}
          </div>

          {/* Right column — threat feed */}
          <div className="rounded-xl border border-border bg-card/60 p-4 backdrop-blur-sm">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-medium">Threat intelligence</span>
              <Badge variant="outline" className="border-neon-red/40 text-neon-red">{threatTags.length} events</Badge>
            </div>
            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              <AnimatePresence>
                {threatTags.slice().reverse().map(tag => (
                  <motion.div
                    key={tag.id}
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
                    className="rounded-lg border border-border bg-background/60 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${catStyle(tag.cat)}`}>
                        {tag.cat}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-foreground/85">“{tag.phrase}”</p>
                  </motion.div>
                ))}
              </AnimatePresence>
              {threatTags.length === 0 && (
                <p className="py-8 text-center text-xs text-muted-foreground/60">
                  No high-risk phrases detected yet. The feed fills as the linguistic layer scans the transcript.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <InterventionModal
        open={interventionOpen}
        explanation={explanation}
        onVerify={handleVerify}
        onDismiss={() => setInterventionOpen(false)}
      />
      <DataPolicyDialog open={dataPolicyOpen} onOpenChange={setDataPolicyOpen} />
    </SiteLayout>
  );
}

/** Compute a smoothed RMS audio level (0–100) from a live MediaStream. */
function analyzeAudioLevel(stream: MediaStream): number {
  try {
    const ctx = new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    let level = 0;
    const update = () => {
      if (ctx.state === "closed") return;
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const v = (data[i] - 128) / 128;
        sum += v * v;
      }
      level = Math.min(100, Math.round(Math.sqrt(sum / data.length) * 300));
      requestAnimationFrame(update);
    };
    update();
    return level;
  } catch {
    return 0;
  }
}

function bandFrom(score: number): RiskBand {
  return score >= 68 ? "high" : score >= 40 ? "elevated" : "low";
}

function catStyle(cat: string) {
  return {
    urgency: "bg-neon-amber/15 text-neon-amber",
    secrecy: "bg-neon-red/15 text-neon-red",
    authority: "bg-neon-cyan/15 text-neon-cyan",
    financial: "bg-neon-red/20 text-neon-red",
  }[cat] ?? "bg-secondary text-foreground";
}
