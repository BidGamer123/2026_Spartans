/**
 * Server-side clip analysis pipeline (PRD §6.1 REQ-07).
 * 1. Transcribe the uploaded audio/video with Whisper.
 * 2. Score linguistic risk via the shared phrase dictionary.
 * 3. Ask the LLM for a structured post-call report: per-signal assessment,
 *    plain-language explanation, recommended verification steps.
 * Raw media is stored only transiently for analysis; nothing is persisted
 * beyond the report unless the user opts in.
 */
import {
  fuseSignals,
  scanTranscript,
  scoreToBand,
  type PhraseCategory,
  type RiskBand,
  type SignalReading,
} from "@shared/detection";
import { invokeLLM } from "./_core/llm";
import { transcribeAudio } from "./_core/voiceTranscription";

export interface SignalReport {
  signal: "audio" | "video" | "linguistic";
  label: string;
  band: RiskBand;
  assessment: string;
}

export interface ClipReport {
  transcript: string;
  detectedPhrases: { category: PhraseCategory; phrase: string; note: string }[];
  signals: SignalReport[];
  readings: SignalReading;
  composite: { composite: number; band: RiskBand };
  explanation: string;
  recommendedActions: string[];
  confidenceNote: string;
}

function heuristicReadings(transcript: string): SignalReading {
  const matches = scanTranscript(transcript);
  const phraseCount = matches.length;
  const categories = new Set(matches.map((m) => m.category));
  // Linguistic lane drives directly from detected risk patterns.
  const linguistic = Math.min(95, phraseCount * 16 + (categories.has("financial") ? 18 : 0));
  // Without lab forensic access on a compressed clip, audio/video lanes report
  // honest uncertainty bands — matching the PRD's "confidence bands, not false
  // certainty" rule.
  const audio = phraseCount >= 3 ? 46 : phraseCount >= 1 ? 30 : 12;
  const video = 20; // single modal — insufficient signal
  return { audio, video, linguistic };
}

function signalLabel(id: "audio" | "video" | "linguistic"): string {
  return {
    audio: "Audio Authenticity",
    video: "Video rPPG",
    linguistic: "Linguistic Patterns",
  }[id];
}

const SCORING_NOTE =
  "Respond with calibrated, conservative scores. Never assert certainty or claim a file is definitively fake. Express each signal as a risk band: Low (score 0-39), Elevated (40-67), or High (68-100). Compression and single-modality limits must lower confidence. If no suspicious patterns are found, keep bands Low and say the clip shows no detected risk patterns.";

function buildStructuredAnalysis(transcript: string): Promise<ClipReport | null> {
  const readings = heuristicReadings(transcript);
  const detectedPhrases = scanTranscript(transcript);
  const composite = fuseSignals(readings);

  return (async () => {
    try {
      const response = await invokeLLM({
        messages: [
          {
            role: "system",
            content: `You are PulseGuard, a deepfake-aware call analysis assistant. ${SCORING_NOTE}
Return JSON only. For each signal, explain what evidence supports the band in one or two sentences, and never use the phrase "this is fake" — say "signals consistent with manipulation" or "no detected risk patterns" instead. Recommend one clear verification action (e.g., call back on a known trusted number, confirm via a separate channel, use a pre-agreed safe word).`,
          },
          {
            role: "user",
            content: `Analyze this call transcript for deepfake and social-engineering risk.

TRANSCRIPT:
"""
${transcript || "(no speech detected)"}
"""

Detected high-risk phrase matches so far: ${detectedPhrases.length ? JSON.stringify(detectedPhrases) : "none"}.`,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "clip_report",
            strict: true,
            schema: {
              type: "object",
              properties: {
                audioAssessment: { type: "string", description: "Audio spoof analysis in 1-2 sentences" },
                audioBand: { type: "string", enum: ["low", "elevated", "high"] },
                videoAssessment: { type: "string", description: "Video authenticity analysis; note if video unavailable" },
                videoBand: { type: "string", enum: ["low", "elevated", "high"] },
                linguisticAssessment: { type: "string", description: "Conversational risk analysis in 1-2 sentences" },
                linguisticBand: { type: "string", enum: ["low", "elevated", "high"] },
                explanation: { type: "string", description: "Plain-language overall explanation for the user" },
                recommendedActions: { type: "array", items: { type: "string" }, description: "1-3 concrete verification actions" },
                confidenceNote: { type: "string", description: "One sentence about confidence limits (compression, single modality)" },
              },
              required: [
                "audioAssessment",
                "audioBand",
                "videoAssessment",
                "videoBand",
                "linguisticAssessment",
                "linguisticBand",
                "explanation",
                "recommendedActions",
                "confidenceNote",
              ],
              additionalProperties: false,
            },
          },
        },
      });
      const content = response.choices?.[0]?.message?.content;
      if (!content) return null;
      const parsed = JSON.parse(content as string) as {
        audioAssessment: string;
        audioBand: string;
        videoAssessment: string;
        videoBand: string;
        linguisticAssessment: string;
        linguisticBand: string;
        explanation: string;
        recommendedActions: string[];
        confidenceNote: string;
      };
      const signals: SignalReport[] = [
        { signal: "audio", label: signalLabel("audio"), band: parsed.audioBand as RiskBand, assessment: parsed.audioAssessment },
        { signal: "video", label: signalLabel("video"), band: parsed.videoBand as RiskBand, assessment: parsed.videoAssessment },
        { signal: "linguistic", label: signalLabel("linguistic"), band: parsed.linguisticBand as RiskBand, assessment: parsed.linguisticAssessment },
      ];
      return {
        transcript: transcript || "(no speech detected)",
        detectedPhrases,
        signals,
        readings,
        composite,
        explanation: parsed.explanation,
        recommendedActions: parsed.recommendedActions.slice(0, 3),
        confidenceNote: parsed.confidenceNote,
      };
    } catch (err) {
      console.error("[Analyzer] LLM report failed:", err);
      // Fallback: deterministic report from the phrase dictionary.
      const signals: SignalReport[] = (["audio", "video", "linguistic"] as const).map((s) => ({
        signal: s,
        label: signalLabel(s),
        band: scoreToBand(readings[s]),
        assessment:
          s === "linguistic"
            ? `Detected ${detectedPhrases.length} high-risk conversational pattern(s) in the transcript.`
            : "Limited signal available on this modality from a single uploaded clip.",
      }));
      return {
        transcript: transcript || "(no speech detected)",
        detectedPhrases,
        signals,
        readings,
        composite,
        explanation:
          detectedPhrases.length > 0
            ? `We detected conversational patterns consistent with social-engineering pressure: ${detectedPhrases.map((m) => m.category).join(", ")}. We recommend verifying this person through a different, trusted channel before acting on any request.`
            : "No high-risk conversational patterns were detected in this clip. This is not a guarantee of authenticity — verify through a separate, trusted channel for high-stakes requests.",
        recommendedActions: ["Call back using a known, trusted number", "Confirm through a separate communication channel", "Use a pre-agreed safe word with trusted contacts"],
        confidenceNote: "Analysis is based on linguistic patterns and metadata; audio/video forensic signals on compressed uploads are limited.",
      };
    }
  })();
}

/** Main entry point: transcribe (audio-like types) then analyze. */
export async function analyzeClip(fileUrl: string, mimeType?: string | null): Promise<ClipReport> {
  const isAudioLike = !mimeType || mimeType.startsWith("audio/") || mimeType.startsWith("video/");
  let transcript = "";
  if (isAudioLike) {
    try {
      const result = await transcribeAudio({ audioUrl: fileUrl });
      if (result && "text" in result) {
        transcript = result.text || "";
      } else {
        console.warn("[Analyzer] Transcription returned an error:", (result as { error?: string })?.error);
      }
    } catch (err) {
      console.warn("[Analyzer] Transcription failed:", err);
    }
  }
  const report = await buildStructuredAnalysis(transcript);
  if (!report) {
    throw new Error("Analysis failed — could not generate a report for this clip.");
  }
  return report;
}

export type { RiskBand, PhraseCategory, SignalReading };
