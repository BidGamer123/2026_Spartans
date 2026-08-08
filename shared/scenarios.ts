/**
 * Curated demo scenarios (PRD §15.3). Fully scripted client-side — no live
 * network or mic dependency at judging time. Each scenario is a timeline of
 * signal readings, transcript lines, and threat events that the demo driver
 * replays.
 */
import { PhraseCategory, SignalReading } from "./detection";

export type DemoPhase = "genuine" | "attack" | "resolution";

export interface DemoTimelineEvent {
  /** seconds from scenario start */
  at: number;
  readings?: SignalReading;
  line?: string;
  threats?: { category: PhraseCategory; phrase: string }[];
  phaseLabel?: string;
  end?: boolean;
}

export interface DemoScenario {
  id: string;
  title: string;
  description: string;
  phase: DemoPhase;
  transcript: string[];
  events: DemoTimelineEvent[];
  durationSeconds: number;
}

function makeEvents(): DemoTimelineEvent[] {
  return [
    { at: 0, phaseLabel: "Call connected", readings: { audio: 4, video: 6, linguistic: 0 } },
    { at: 2, line: "Hi, good morning — thanks for jumping on this on short notice." },
    { at: 4, readings: { audio: 6, video: 7, linguistic: 2 } },
    { at: 6, line: "I wanted to walk you through a vendor payment that's come up." },
    { at: 9, readings: { audio: 5, video: 6, linguistic: 5 } },
    { at: 11, line: "It's for our new infrastructure supplier — they're due today." },
    { at: 14, readings: { audio: 6, video: 7, linguistic: 12 } },
    { at: 16, threats: [{ category: "urgency", phrase: "due today" }] },
    { at: 17, line: "The invoice needs to be paid right now, before it's too late." },
    { at: 20, readings: { audio: 22, video: 26, linguistic: 38 } },
    { at: 21, threats: [{ category: "urgency", phrase: "right now" }, { category: "urgency", phrase: "before it's too late" }] },
    { at: 23, line: "Please don't tell anyone about this yet — keep it between us." },
    { at: 26, readings: { audio: 38, video: 44, linguistic: 52 } },
    { at: 27, threats: [{ category: "secrecy", phrase: "don't tell anyone" }, { category: "secrecy", phrase: "keep it between us" }] },
    { at: 30, line: "I need you to wire the money to the new account I sent over." },
    { at: 33, readings: { audio: 56, video: 62, linguistic: 71 } },
    { at: 34, threats: [{ category: "financial", phrase: "wire the money" }] },
    { at: 36, readings: { audio: 71, video: 76, linguistic: 80 }, phaseLabel: "Risk escalating" },
    { at: 38, line: "Don't call to check — just get it done by end of day." },
    { at: 41, readings: { audio: 78, video: 83, linguistic: 86 } },
    { at: 42, threats: [{ category: "secrecy", phrase: "don't call to check" }, { category: "financial", phrase: "by end of day" }] },
    { at: 44, readings: { audio: 82, video: 87, linguistic: 89 } },
    { at: 46, end: true },
  ];
}

function makeGenuineEvents(): DemoTimelineEvent[] {
  return [
    { at: 0, phaseLabel: "Call connected", readings: { audio: 5, video: 7, linguistic: 0 } },
    { at: 3, line: "Hey! Thanks for making time — how's the week going?" },
    { at: 6, readings: { audio: 6, video: 8, linguistic: 1 } },
    { at: 9, line: "I wanted to catch up on the Q3 forecast before Friday." },
    { at: 12, readings: { audio: 5, video: 7, linguistic: 2 } },
    { at: 15, line: "No rush at all — just whenever you've had a chance to look." },
    { at: 18, readings: { audio: 6, video: 8, linguistic: 2 } },
    { at: 21, line: "Also, feel free to loop in the rest of the team — the more eyes the better." },
    { at: 24, readings: { audio: 5, video: 7, linguistic: 3 } },
    { at: 27, line: "Let me know if you want to grab coffee this week to walk through it." },
    { at: 30, readings: { audio: 6, video: 8, linguistic: 2 } },
    { at: 33, end: true },
  ];
}

function makeResolutionEvents(): DemoTimelineEvent[] {
  return [
    { at: 0, phaseLabel: "Verification in progress", readings: { audio: 74, video: 80, linguistic: 85 }, end: false },
    { at: 3, line: "Hold on — I'm going to call you back on your usual number to confirm." },
    { at: 6, readings: { audio: 73, video: 79, linguistic: 78 } },
    { at: 9, threats: [{ category: "urgency", phrase: "hold on" }] },
    { at: 10, line: "Sure, no problem. Call me back." },
    { at: 14, readings: { audio: 12, video: 15, linguistic: 10 }, phaseLabel: "Verified via separate channel" },
    { at: 17, line: "I just confirmed with the real CFO on his direct line — no wire was ever requested." },
    { at: 21, readings: { audio: 4, video: 6, linguistic: 3 } },
    { at: 24, line: "Thanks for catching this. The loop is closed — no money moved." },
    { at: 27, readings: { audio: 3, video: 5, linguistic: 2 } },
    { at: 30, end: true },
  ];
}

export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "genuine",
    title: "Scenario A — A Genuine Call",
    description:
      "A normal, collegial conversation. The ambient indicator stays green, threat lanes remain quiet, and no intervention fires — proving PulseGuard doesn't cry wolf.",
    phase: "genuine",
    transcript: [
      "Hey! Thanks for making time — how's the week going?",
      "I wanted to catch up on the Q3 forecast before Friday.",
      "No rush at all — just whenever you've had a chance to look.",
      "Also, feel free to loop in the rest of the team — the more eyes the better.",
      "Let me know if you want to grab coffee this week to walk through it.",
    ],
    events: makeGenuineEvents(),
    durationSeconds: 36,
  },
  {
    id: "attack",
    title: "Scenario B — Deepfake + Urgent Financial Ask",
    description:
      "The reference attack: a caller who looks and sounds like the CFO requests an urgent, off-cycle wire transfer — with explicit instructions not to verify. Watch the lanes escalate together, and the hard-stop intervention fire at compound risk.",
    phase: "attack",
    transcript: [
      "Hi, good morning — thanks for jumping on this on short notice.",
      "I wanted to walk you through a vendor payment that's come up.",
      "It's for our new infrastructure supplier — they're due today.",
      "The invoice needs to be paid right now, before it's too late.",
      "Please don't tell anyone about this yet — keep it between us.",
      "I need you to wire the money to the new account I sent over.",
      "Don't call to check — just get it done by end of day.",
    ],
    events: makeEvents(),
    durationSeconds: 49,
  },
  {
    id: "resolution",
    title: "Scenario C — Resolution",
    description:
      "The caller is asked to verify through a separate, trusted channel. The verification completes, the threat is ruled out, and the loop from detection to harm prevented closes.",
    phase: "resolution",
    transcript: [
      "Hold on — I'm going to call you back on your usual number to confirm.",
      "Sure, no problem. Call me back.",
      "I just confirmed with the real CFO on his direct line — no wire was ever requested.",
      "Thanks for catching this. The loop is closed — no money moved.",
    ],
    events: makeResolutionEvents(),
    durationSeconds: 33,
  },
];
