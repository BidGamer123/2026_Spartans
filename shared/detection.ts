/**
 * Shared PulseGuard detection logic — runs identically on server and client.
 *
 * Design rules from the PRD:
 * - Composite risk is always a BAND (Low / Elevated / High), never a raw
 *   percentage as the primary UI element.
 * - A hard-stop intervention requires BOTH elevated composite risk AND a
 *   high-risk conversational trigger. Media risk alone never fires.
 * - Copy never asserts binary certainty ("this is fake").
 */

export type RiskBand = "low" | "elevated" | "high";
export type SignalId = "audio" | "video" | "linguistic";
export type PhraseCategory = "urgency" | "secrecy" | "authority" | "financial";

export interface SignalReading {
  audio: number; // 0-100 spoof likelihood
  video: number; // 0-100 synthetic likelihood
  linguistic: number; // 0-100 conversational risk
}

export interface CompositeReading {
  composite: number; // 0-100
  band: RiskBand;
}

export interface PhraseMatch {
  category: PhraseCategory;
  phrase: string;
  note: string;
}

/** 0–100 raw score -> band. Thresholds are deliberately conservative. */
export function scoreToBand(score: number): RiskBand {
  if (score >= 68) return "high";
  if (score >= 40) return "elevated";
  return "low";
}

/**
 * Weighted fusion of the three signal lanes.
 * Weights reflect the PRD's finding that the conversational "ask" is the most
 * stable and detectable signal, while single media signals degrade under
 * real-world compression (lab-to-field drops of 5–30 points).
 */
export const SIGNAL_WEIGHTS = {
  audio: 0.3,
  video: 0.3,
  linguistic: 0.4,
} as const;

export function fuseSignals(readings: SignalReading): CompositeReading {
  const composite =
    readings.audio * SIGNAL_WEIGHTS.audio +
    readings.video * SIGNAL_WEIGHTS.video +
    readings.linguistic * SIGNAL_WEIGHTS.linguistic;
  return { composite, band: scoreToBand(composite) };
}

/**
 * High-risk linguistic patterns. These detect the *ask*, not the deepfake —
 * the stable structure of social-engineering pressure. The instruction to NOT
 * verify is the single highest-value signal (a legitimate request essentially
 * never asks someone not to check).
 */
export const RISK_PATTERNS: { category: PhraseCategory; patterns: RegExp[]; note: string }[] = [
  {
    category: "urgency",
    patterns: [
      /right now\b/i,
      /immediately\b/i,
      /before it'?s too late/i,
      /by end of day/i,
      /before (the|COB|EOD)/i,
      /urgent/i,
      /time ?-?sensitive/i,
      /as soon as possible\b/i,
      /asap\b/i,
      /today\b/i,
    ],
    note: "Artificial urgency compresses decision time — a classic social-engineering lever.",
  },
  {
    category: "secrecy",
    patterns: [
      /don'?t tell anyone/i,
      /don'?t call/i,
      /don'?t ask/i,
      /keep this between us/i,
      /don'?t let anyone know/i,
      /off the record/i,
      /keep it quiet/i,
      /don'?t verify/i,
      /don'?t talk to/i,
      /no one else needs to know/i,
      /keep this confidential\b/i,
    ],
    note: "The request to NOT verify through another channel is the single most reliable fraud indicator.",
  },
  {
    category: "authority",
    patterns: [
      /this is (your )?(ceo|cfo|coo|boss|director|president)/i,
      /as (your )?(ceo|cfo|coo|boss|director|president)/i,
      /the (ceo|cfo|coo|boss) asked me/i,
      /from the (ceo|cfo|coo|boss)/i,
      /i'?m (your )?(ceo|cfo|coo|boss)/i,
      /this is the (bank|fraud department|security team)/i,
      /mandated by (the|our) (ceo|cfo|board|executive)/i,
    ],
    note: "Authority framing exploits deference to leadership; verify the person's identity on a separate channel.",
  },
  {
    category: "financial",
    patterns: [
      /wire (the )?money/i,
      /wire (a )?transfer/i,
      /send (the )?money/i,
      /gift cards?\b/i,
      /one-?time (code|password|token)/i,
      /verification code/i,
      /otp\b|one time (pin|code)/i,
      /cryptocurrency\b|crypto\b/i,
      /bitcoin\b|btc\b/i,
      /wire funds/i,
      /transfer (the )?funds/i,
      /bail money/i,
      /password\b/i,
      /share (your )?(code|password|pin)/i,
      /new (bank )?account (number|details)/i,
      /purchase gift/i,
    ],
    note: "Direct financial or credential action requests — the moment money or access can move.",
  },
];

/** Scan transcript text; returns matches with category + plain-language notes. */
export function scanTranscript(text: string): PhraseMatch[] {
  const normalized = text.trim();
  if (!normalized) return [];
  const matches: PhraseMatch[] = [];
  for (const rule of RISK_PATTERNS) {
    for (const pattern of rule.patterns) {
      const hit = normalized.match(pattern);
      if (hit) {
        const already = matches.find((m) => m.category === rule.category);
        if (!already) {
          matches.push({ category: rule.category, phrase: hit[0], note: rule.note });
        }
        break;
      }
    }
  }
  return matches;
}

/**
 * Intervention rule from PRD §7.6 / REQ-06:
 * Fires only when composite risk is High AND a financial or credential (or
 * secrecy) trigger has fired in the current conversation window.
 * Never fires on media risk alone.
 */
export function shouldIntervene(
  readings: SignalReading,
  matches: PhraseMatch[],
): { fire: boolean; categories: PhraseCategory[] } {
  const { band } = fuseSignals(readings);
  const triggerCategories = matches.map((m) => m.category);
  const actionable = triggerCategories.some((c) => c === "financial" || c === "secrecy" || c === "authority");
  return { fire: band === "high" && actionable, categories: triggerCategories };
}

export const BAND_LABELS: Record<RiskBand, string> = {
  low: "Low",
  elevated: "Elevated",
  high: "High",
};

export const BAND_COLORS: Record<RiskBand, string> = {
  low: "neon-green",
  elevated: "neon-amber",
  high: "neon-red",
};

/** Plain-language explanation for the intervention modal — never accuses. */
export function interventionExplanation(matches: PhraseMatch[]): string {
  const cats = new Set(matches.map((m) => m.category));
  const parts: string[] = [];
  if (cats.has("financial")) {
    parts.push("an urgent request for money or account access");
  }
  if (cats.has("secrecy")) {
    parts.push("a request not to verify this through another channel");
  }
  if (cats.has("authority")) {
    parts.push("a claim of senior authority over this request");
  }
  if (cats.has("urgency")) {
    parts.push("strong time pressure");
  }
  return `We noticed signals consistent with a synthetic voice, combined with ${parts.length ? parts.join(" and ") : "suspicious conversational patterns"}. We recommend verifying this person through a different, trusted channel before doing anything.`;
}
