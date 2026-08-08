import { SiteLayout } from "@/components/pulseguard/SiteLayout";
import {
  AnalysisActiveIndicator,
  BAND_BAR,
  BAND_BORDER,
  BAND_BG_TAG,
  BAND_GLOW_BAR,
  BAND_TEXT,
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
import { scoreToBand, type RiskBand } from "@shared/detection";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, CheckCircle2, Eye, FileAudio, FileVideo, Headphones, Loader2, MessagesSquare, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

const ACCEPT = "audio/*,video/*";
const MAX_BYTES = 12 * 1024 * 1024;

const STAGES = [
  "Uploading securely",
  "Transcribing speech",
  "Scanning conversational patterns",
  "Running LLM risk assessment",
  "Assembling report",
];

export default function Analyze() {
  const [file, setFile] = useState<File | null>(null);
  const [stage, setStage] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [optedIn, setOptedIn] = useState(false);
  const [dataPolicyOpen, setDataPolicyOpen] = useState(false);
  const [interventionOpen, setInterventionOpen] = useState(false);
  const [interventionExplanation, setInterventionExplanation] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const analyzeMut = trpc.uploads.analyze.useMutation();

  const reset = () => {
    setFile(null);
    setStage(null);
    setError(null);
    setInterventionOpen(false);
  };

  const runAnalysis = async (f: File) => {
    if (f.size > MAX_BYTES) {
      setError("File exceeds the 12MB limit. Try a shorter clip.");
      return;
    }
    setStage(0);
    setError(null);
    setInterventionOpen(false);

    try {
      // Simulate pipeline-stage progression for perceptual smoothness.
      setStage(0);
      await new Promise(r => setTimeout(r, 450));
      const dataUrl = await fileToDataUrl(f);
      setStage(1);
      await new Promise(r => setTimeout(r, 350));
      setStage(2);
      const report = await analyzeMut.mutateAsync({
        file: dataUrl,
        filename: f.name,
        mimeType: f.type || undefined,
        optedIn,
      });
      setStage(3);
      await new Promise(r => setTimeout(r, 400));
      setStage(4);

      toast.success("Report ready", { description: "All findings are banded — no raw percentages." });

      if (report.report.composite.band === "high" && report.report.detectedPhrases.length > 0) {
        setInterventionExplanation(
          `This recording shows compound risk signals: high composite risk with high-risk conversational patterns (${report.report.detectedPhrases.map(p => p.category).join(", ")}). Do not act on any request made in this recording without verifying the requester through a separate, trusted channel.`,
        );
        setInterventionOpen(true);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Analysis failed";
      setError(msg);
      toast.error("Analysis failed", { description: msg });
      setStage(null);
    }
  };

  const onFileSelected = (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("audio/") && !f.type.startsWith("video/")) {
      setError("Only audio and video files are supported.");
      return;
    }
    setFile(f);
    runAnalysis(f);
  };

  const report = analyzeMut.data?.report;
  const compositeBand: RiskBand = report ? report.composite.band : "low";

  return (
    <SiteLayout>
      <div className="container py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold uppercase tracking-wide sm:text-3xl">
              Upload & <span className="text-neon-cyan text-glow-cyan">Analyze</span>
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Drop a call recording and PulseGuard returns a structured post-call report: per-signal bands, a plain-language explanation, and concrete verification steps. Audio and video are transcribed and scored — raw media is discarded unless you opt in.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2">
            <AnalysisActiveIndicator />
            <button onClick={() => setDataPolicyOpen(true)} className="text-xs text-neon-cyan underline-offset-2 hover:underline">
              View data policy
            </button>
          </div>
        </div>

        {!report && !analyzeMut.isPending && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
          >
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={e => { e.preventDefault(); setDragOver(false); onFileSelected(e.dataTransfer.files?.[0]); }}
              className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-12 text-center transition-colors ${
                dragOver
                  ? "border-neon-cyan bg-neon-cyan/10"
                  : "border-border bg-card/50 hover:border-neon-green/40"
              }`}
            >
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-neon-cyan/40 bg-neon-cyan/10">
                <Upload className="h-7 w-7 text-neon-cyan" />
              </div>
              <h2 className="font-display text-lg font-semibold uppercase tracking-wider">Drop a recording</h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Audio or video, up to 12MB. MP3, WAV, M4A, WebM, and MP4 work best.
              </p>
              <Button className="mt-5 gap-2 glow-green" onClick={() => inputRef.current?.click()}>
                <FileAudio className="h-4 w-4" /> Choose file
              </Button>
              <input
                ref={inputRef}
                type="file"
                accept={ACCEPT}
                className="hidden"
                onChange={e => onFileSelected(e.target.files?.[0])}
              />
              {error && (
                <p className="mt-4 flex items-center gap-2 text-sm text-neon-red">
                  <X className="h-4 w-4" /> {error}
                </p>
              )}
              <label className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
                <Switch checked={optedIn} onCheckedChange={setOptedIn} />
                Save this session for later review (off by default — transient processing)
              </label>
            </div>

            {/* Feature chips */}
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              {[
                { icon: FileAudio, title: "Speech transcription", body: "Full transcript extraction for linguistic scanning." },
                { icon: MessagesSquare, title: "Pattern scanning", body: "Urgency, secrecy, authority framing, and financial asks." },
                { icon: Eye, title: "LLM risk assessment", body: "Structured per-signal evaluation with verification steps." },
              ].map((c, i) => (
                <motion.div
                  key={c.title}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.08, duration: 0.35 }}
                  className="rounded-xl border border-border bg-card/60 p-4"
                >
                  <c.icon className="h-5 w-5 text-neon-green" />
                  <p className="mt-2 text-sm font-semibold">{c.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{c.body}</p>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}

        {analyzeMut.isPending && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-border bg-card/60 p-8 backdrop-blur-sm"
          >
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-neon-cyan/40 bg-neon-cyan/10">
                <Loader2 className="h-6 w-6 animate-spin text-neon-cyan" />
              </div>
              <div>
                <p className="font-display text-sm font-semibold uppercase tracking-wider">Analyzing “{file?.name}”</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Stages complete automatically — audio and video are scored together.
                </p>
              </div>
            </div>
            <div className="mt-6 space-y-2.5">
              {STAGES.map((s, i) => (
                <div key={s} className="flex items-center gap-3">
                  {i < (stage ?? 0) ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-neon-green" />
                  ) : i === (stage ?? 0) ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-neon-cyan" />
                  ) : (
                    <span className="h-4 w-4 shrink-0 rounded-full border border-border" />
                  )}
                  <span className={`text-sm ${i <= (stage ?? -1) ? "text-foreground" : "text-muted-foreground/60"}`}>{s}</span>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {report && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
            className="space-y-5"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card/60 p-5 backdrop-blur-sm">
              <div className="flex items-center gap-3">
                <TrustBadge band={compositeBand} label="Overall risk" large />
                <Badge variant="outline" className="border-border text-muted-foreground">
                  {file?.name}
                </Badge>
              </div>
              <Button variant="outline" size="sm" onClick={reset}>
                Analyze another file
              </Button>
            </div>

            {/* Meter */}
            <div className="rounded-xl border border-border bg-card/60 p-5 backdrop-blur-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium">Composite risk meter</span>
                <span className="font-mono text-xs text-muted-foreground">banded output only</span>
              </div>
              <div className="relative h-3 overflow-hidden rounded-full bg-secondary">
                <div className="absolute inset-y-0 left-[39%] w-px bg-border" />
                <div className="absolute inset-y-0 left-[67%] w-px bg-border" />
                <motion.div
                  className="h-full rounded-full"
                  initial={{ width: "3%" }}
                  animate={{ width: `${Math.max(5, Math.round(report.composite.composite))}%` }}
                  transition={{ duration: 0.9, ease: [0.23, 1, 0.32, 1] }}
                  style={{
                    backgroundColor: compositeBand === "low" ? "#39ff85" : compositeBand === "elevated" ? "#ffc93c" : "#ff3355",
                    boxShadow:
                      compositeBand === "low"
                        ? "0 0 16px rgba(57,255,133,0.5)"
                        : compositeBand === "elevated"
                          ? "0 0 16px rgba(255,201,60,0.5)"
                          : "0 0 16px rgba(255,51,85,0.55)",
                  }}
                />
              </div>
              <div className="mt-2 flex justify-between text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                <span className="text-neon-green">Low</span>
                <span className="text-neon-amber">Elevated</span>
                <span className="text-neon-red">High</span>
              </div>
            </div>

            {/* Signal lanes from report */}
            <div className="grid gap-4 sm:grid-cols-3">
              {report.signals.map((s, i) => (
                <SignalLane
                  key={s.signal}
                  label={s.label}
                  value={report.readings[s.signal]}
                  band={scoreToBand(report.readings[s.signal])}
                  icon={s.signal === "audio" ? Headphones : s.signal === "video" ? Eye : Activity}
                  detail={s.assessment}
                  delay={i * 0.1}
                />
              ))}
            </div>

            {/* Explanation + actions */}
            <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
              <div className="rounded-xl border border-border bg-card/60 p-5 backdrop-blur-sm">
                <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-neon-cyan">Plain-language explanation</p>
                <p className="text-sm leading-relaxed text-foreground/90">{report.explanation}</p>
                <p className="mt-3 rounded-lg border border-border bg-background/50 p-3 text-xs text-muted-foreground">
                  {report.confidenceNote}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-card/60 p-5 backdrop-blur-sm">
                <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-neon-amber">Recommended verification steps</p>
                <ul className="space-y-2.5">
                  {report.recommendedActions.map((a, i) => (
                    <motion.li
                      key={i}
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3 + i * 0.1, duration: 0.3 }}
                      className="flex gap-2.5 text-sm text-foreground/85"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-neon-green" />
                      {a}
                    </motion.li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Transcript preview */}
            {report.transcript && (
              <div className="rounded-xl border border-border bg-card/60 p-5 backdrop-blur-sm">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-semibold uppercase tracking-wider text-neon-green">Transcript</p>
                  {report.detectedPhrases.length > 0 && (
                    <Badge className="border border-neon-red/40 bg-neon-red/15 text-neon-red">
                      {report.detectedPhrases.length} risk pattern(s)
                    </Badge>
                  )}
                </div>
                <div className="mb-3 h-16 rounded-lg border border-border bg-background/60 p-2">
                  <WaveformVisualizer active={false} band={compositeBand} />
                </div>
                <p className="max-h-32 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground">
                  {report.transcript}
                </p>
                {report.detectedPhrases.length > 0 && (
                  <div className="mt-4 space-y-2">
                    {report.detectedPhrases.map((p, i) => (
                      <div key={i} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-background/50 p-2.5 text-xs">
                        <span className={`rounded px-1.5 py-0.5 font-mono font-semibold uppercase ${p.category === "urgency" || p.category === "authority" ? "bg-neon-amber/15 text-neon-amber" : "bg-neon-red/15 text-neon-red"}`}>
                          {p.category}
                        </span>
                        <span className="text-foreground/80">“{p.phrase}”</span>
                        {p.note && <span className="text-muted-foreground">{p.note}</span>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </div>

      <InterventionModal
        open={interventionOpen}
        explanation={interventionExplanation}
        onVerify={() => {
          setInterventionOpen(false);
          toast.success("Verification recorded — the loop is closed.");
        }}
        onDismiss={() => setInterventionOpen(false)}
      />
      <DataPolicyDialog open={dataPolicyOpen} onOpenChange={setDataPolicyOpen} />
    </SiteLayout>
  );
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
