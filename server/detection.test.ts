import { describe, expect, it } from "vitest";
import {
  fuseSignals,
  scoreToBand,
  scanTranscript,
  shouldIntervene,
  interventionExplanation,
} from "../shared/detection";
import { DEMO_SCENARIOS } from "../shared/scenarios";

describe("scoreToBand", () => {
  it("maps below 40 to low", () => {
    expect(scoreToBand(39)).toBe("low");
    expect(scoreToBand(0)).toBe("low");
  });
  it("maps 40..67 to elevated", () => {
    expect(scoreToBand(40)).toBe("elevated");
    expect(scoreToBand(67)).toBe("elevated");
  });
  it("maps 68+ to high", () => {
    expect(scoreToBand(68)).toBe("high");
    expect(scoreToBand(100)).toBe("high");
  });
});

describe("fuseSignals", () => {
  it("returns the weighted composite of audio, video, linguistic", () => {
    // 0.3*20 + 0.3*30 + 0.4*50 = 6 + 9 + 20 = 35
    const r = fuseSignals({ audio: 20, video: 30, linguistic: 50 });
    expect(Math.round(r.composite)).toBe(35);
    expect(r.band).toBe("low");
  });
  it("fires high band for compound risk readings", () => {
    const r = fuseSignals({ audio: 80, video: 85, linguistic: 90 });
    expect(r.band).toBe("high");
    expect(r.composite).toBeGreaterThan(68);
  });
  it("caps at 0-100 bounds", () => {
    const r = fuseSignals({ audio: -5, video: 200, linguistic: 50 });
    expect(r.composite).toBeGreaterThanOrEqual(0);
    expect(r.composite).toBeLessThanOrEqual(100);
  });
});

describe("scanTranscript", () => {
  it("detects urgency phrases", () => {
    const matches = scanTranscript("The invoice needs to be paid right now, before it's too late.");
    expect(matches.some(m => m.category === "urgency")).toBe(true);
    expect(matches.some(m => m.phrase.toLowerCase().includes("right now"))).toBe(true);
  });
  it("detects secrecy phrases", () => {
    const matches = scanTranscript("Please don't tell anyone about this yet — keep it between us.");
    expect(matches.some(m => m.category === "secrecy")).toBe(true);
  });
  it("detects financial asks", () => {
    const matches = scanTranscript("I need you to wire the money to the new account I sent over.");
    expect(matches.some(m => m.category === "financial")).toBe(true);
  });
  it("returns empty for benign conversation", () => {
    const matches = scanTranscript("Hey, how's your week going? Let's catch up on the Q3 forecast before Friday.");
    expect(matches.length).toBe(0);
  });
});

describe("shouldIntervene", () => {
  it("requires high composite band", () => {
    const matches = scanTranscript("wire the money to the new account");
    expect(shouldIntervene({ audio: 20, video: 25, linguistic: 60 }, matches).fire).toBe(false);
  });
  it("fires when band is high and a trigger category is present", () => {
    const matches = scanTranscript("wire the money before it's too late");
    expect(
      shouldIntervene({ audio: 78, video: 82, linguistic: 85 }, matches).fire,
    ).toBe(true);
  });
  it("does not fire with high band but no trigger phrases", () => {
    expect(shouldIntervene({ audio: 80, video: 82, linguistic: 85 }, []).fire).toBe(false);
  });
});

describe("interventionExplanation", () => {
  it("never asserts the call is fake", () => {
    const matches = scanTranscript("wire the money before it's too late");
    const exp = interventionExplanation(matches);
    expect(exp.toLowerCase()).not.toContain("fake");
    expect(exp.toLowerCase()).not.toContain("this is fake");
    expect(exp.toLowerCase()).toContain("verify");
  });
});

describe("demo scenarios integrity", () => {
  it("ships the three PRD scenarios in order", () => {
    expect(DEMO_SCENARIOS.map(s => s.id)).toEqual(["genuine", "attack", "resolution"]);
  });
  it("attack scenario escalates to high band within its timeline", () => {
    const attack = DEMO_SCENARIOS.find(s => s.id === "attack")!;
    const maxComposite = Math.max(...attack.events.filter(e => e.readings).map(e => fuseSignals(e.readings!).composite));
    expect(maxComposite).toBeGreaterThan(68);
  });
  it("genuine scenario never leaves the low band", () => {
    const genuine = DEMO_SCENARIOS.find(s => s.id === "genuine")!;
    for (const ev of genuine.events) {
      if (ev.readings) {
        expect(scoreToBand(fuseSignals(ev.readings).composite)).toBe("low");
      }
    }
  });
  it("resolution scenario ends below the intervention threshold", () => {
    const resolution = DEMO_SCENARIOS.find(s => s.id === "resolution")!;
    const final = [...resolution.events].reverse().find(e => e.readings);
    expect(final?.readings).toBeDefined();
    expect(fuseSignals(final!.readings!).band).toBe("low");
  });
  it("all scenarios are deterministic and end with an end marker", () => {
    for (const s of DEMO_SCENARIOS) {
      expect(s.events.some(e => e.end === true)).toBe(true);
    }
  });
});
