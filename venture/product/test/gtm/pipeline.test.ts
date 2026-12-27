// Step 48: the go-to-market pipeline on made-up deals. What must hold: an
// unknown segment is refused, a deal counts at every stage it reached, every
// rate with an empty denominator is null (never zero or infinity), CAC is exact
// integer money including the founder's time at their stated rate, a channel
// with no customer won or no spend record has no CAC, and the step 41 baseline
// is a parameter that is never divided by when it is zero.

import { describe, expect, it } from "vitest";
import {
  addDeal,
  buildPipelineReport,
  cacByChannel,
  compareCacToBaseline,
  type Deal,
  type Funnel,
  formatPipelineReport,
  funnel,
  PipelineError,
  SEGMENTS,
} from "../../src/gtm/pipeline.js";

let counter = 0;

function deal(overrides: Partial<Deal> = {}): Deal {
  counter += 1;
  return {
    id: `T-${String(counter).padStart(3, "0")}`,
    segment: "independent-retailer",
    stage: "first-contact",
    channel: "outbound",
    createdAt: "2026-12-01",
    wonAt: null,
    ...overrides,
  };
}

function wonDeal(overrides: Partial<Deal> = {}): Deal {
  return deal({ stage: "won", wonAt: "2026-12-20", ...overrides });
}

/** Sixteen deals through the funnel: 16 reached first contact, 9 replied, 4 called, 2 piloted, 1 won. */
function pipeline(): Deal[] {
  return [
    ...Array.from({ length: 7 }, () => deal({ stage: "first-contact" })),
    ...Array.from({ length: 5 }, () => deal({ stage: "reply" })),
    ...Array.from({ length: 2 }, () => deal({ stage: "call" })),
    deal({ stage: "pilot" }),
    wonDeal({ channel: "outbound" }),
  ];
}

function rateOf(result: Funnel, to: Deal["stage"]): number | null {
  return result.conversions.find((conversion) => conversion.to === to)?.rate ?? null;
}

describe("a deal is refused unless its segment is one we defined", () => {
  it("refuses an unknown segment and names the three defined segments", () => {
    const deals = [deal()];
    expect(() =>
      addDeal(deals, {
        id: "T-900",
        segment: "hotels",
        stage: "reply",
        channel: "outbound",
        createdAt: "2026-12-02",
        wonAt: null,
      }),
    ).toThrow(PipelineError);
    expect(() =>
      addDeal(deals, {
        id: "T-901",
        segment: "hotels",
        stage: "reply",
        channel: "outbound",
        createdAt: "2026-12-02",
        wonAt: null,
      }),
    ).toThrow(/Unknown segment "hotels".*independent-retailer, accounting-firm, small-service-business/);
    expect(deals).toHaveLength(1);
  });

  it("accepts each defined segment and adds the deal without changing the old list", () => {
    let deals: Deal[] = [];
    for (const segment of SEGMENTS) {
      deals = addDeal(deals, {
        id: `T-${segment}`,
        segment,
        stage: "call",
        channel: "referral",
        createdAt: "2026-12-02",
        wonAt: null,
      });
    }
    expect(deals.map((entry) => entry.segment)).toEqual([...SEGMENTS]);
    expect(deals[0]?.wonAt).toBeNull();
  });

  it("refuses a stage or a channel we do not have, and a duplicate id", () => {
    const deals = [deal({ id: "T-001" })];
    expect(() => addDeal(deals, { ...deal(), id: "T-002", stage: "interested" })).toThrow(/Unknown stage "interested"/);
    expect(() => addDeal(deals, { ...deal(), id: "T-003", channel: "tiktok" })).toThrow(/Unknown channel "tiktok"/);
    expect(() => addDeal(deals, { ...deal(), id: "T-001" })).toThrow(/already in the pipeline/);
  });

  it("ties wonAt to the won stage and to a real date after createdAt", () => {
    const deals: Deal[] = [];
    expect(() => addDeal(deals, { ...deal(), stage: "won", wonAt: null })).toThrow(/needs its date/);
    expect(() => addDeal(deals, { ...deal(), stage: "call", wonAt: "2026-12-05" })).toThrow(/leave wonAt null/);
    expect(() =>
      addDeal(deals, { ...deal(), stage: "won", createdAt: "2026-12-10", wonAt: "2026-12-09" }),
    ).toThrow(/won \(2026-12-09\) before it was created/);
    expect(() => addDeal(deals, { ...deal(), createdAt: "2026-13-45" })).toThrow(/not a real date/);
    expect(addDeal(deals, wonDeal({ createdAt: "2026-12-01" }))).toHaveLength(1);
  });
});

describe("the funnel counts real movement, never a made-up rate", () => {
  it("counts a deal at every stage it has reached", () => {
    const result = funnel(pipeline());
    expect(result.counts).toEqual({ "first-contact": 16, reply: 9, call: 4, pilot: 2, won: 1 });
  });

  it("gives each conversion as deals that moved on over deals that could have", () => {
    const result = funnel(pipeline());
    expect(rateOf(result, "reply")).toBe(0.5625);
    expect(rateOf(result, "call")).toBe(0.4444);
    expect(rateOf(result, "pilot")).toBe(0.5);
    expect(rateOf(result, "won")).toBe(0.5);
    expect(result.firstContactToWon).toBe(0.0625);
  });

  it("returns null for every rate when the pipeline is empty, not zero and not infinity", () => {
    const result = funnel([]);
    expect(result.counts["first-contact"]).toBe(0);
    expect(result.conversions.map((conversion) => conversion.rate)).toEqual([null, null, null, null]);
    expect(result.firstContactToWon).toBeNull();
  });

  it("gives a real zero when deals reached a stage and none moved on, and null when no deal reached it", () => {
    const deals = [deal({ stage: "reply" }), deal({ stage: "reply" })];
    const result = funnel(deals);
    expect(rateOf(result, "reply")).toBe(1);
    // Two replied, neither moved to a call: a real zero, not a division by zero.
    expect(rateOf(result, "call")).toBe(0);
    // Nothing reached a call, so the next rate has no denominator and is null.
    expect(rateOf(result, "pilot")).toBeNull();
    expect(result.firstContactToWon).toBe(0);
  });

  it("filters by segment, and an unrepresented segment has blank rates", () => {
    const deals = [deal({ segment: "independent-retailer" }), wonDeal({ segment: "accounting-firm" })];
    expect(funnel(deals, "accounting-firm").counts.won).toBe(1);
    expect(funnel(deals, "accounting-firm").counts["first-contact"]).toBe(1);
    expect(funnel(deals, "small-service-business").counts["first-contact"]).toBe(0);
    expect(funnel(deals, "small-service-business").firstContactToWon).toBeNull();
  });
});

describe("CAC by channel is exact money, and missing data is not zero", () => {
  it("adds the founder's time at their stated rate and divides by customers won", () => {
    const deals = [wonDeal({ channel: "outbound" }), wonDeal({ channel: "outbound" }), wonDeal({ channel: "outbound" })];
    const rows = cacByChannel(deals, [
      { channel: "outbound", moneyMinor: 1_200_000n, minutes: 300, hourlyRateMinor: 60_000n, currency: "PKR" },
    ]);
    expect(rows).toHaveLength(1);
    // 300 minutes at PKR 600.00 an hour = PKR 3,000.00, plus PKR 12,000.00 spent.
    expect(rows[0]?.timeMinor).toBe(300_000n);
    expect(rows[0]?.totalMinor).toBe(1_500_000n);
    expect(rows[0]?.won).toBe(3);
    expect(rows[0]?.cacMinor).toBe(500_000n);
    expect(rows[0]?.reason).toBeNull();
  });

  it("rounds an average CAC to the nearest minor unit instead of losing money to a float", () => {
    const deals = [wonDeal(), wonDeal(), wonDeal()];
    const rows = cacByChannel(deals, [
      { channel: "outbound", moneyMinor: 10_001n, minutes: 0, hourlyRateMinor: 0n, currency: "PKR" },
    ]);
    // PKR 100.01 over three customers is PKR 33.3366..., rounded to PKR 33.34.
    expect(rows[0]?.cacMinor).toBe(3_334n);
  });

  it("has no CAC, with a reason, when spend is recorded and nobody has been won", () => {
    const deals = [deal({ channel: "outbound", stage: "pilot" })];
    const rows = cacByChannel(deals, [
      { channel: "outbound", moneyMinor: 500_000n, minutes: 60, hourlyRateMinor: 60_000n, currency: "PKR" },
    ]);
    expect(rows[0]?.totalMinor).toBe(560_000n);
    expect(rows[0]?.won).toBe(0);
    expect(rows[0]?.cacMinor).toBeNull();
    expect(rows[0]?.reason).toMatch(/no customer has been won/);
  });

  it("has no CAC, with a reason, when customers were won and no spend was recorded", () => {
    const rows = cacByChannel([wonDeal({ channel: "referral" })], []);
    expect(rows[0]?.spendMinor).toBeNull();
    expect(rows[0]?.totalMinor).toBeNull();
    expect(rows[0]?.won).toBe(1);
    expect(rows[0]?.cacMinor).toBeNull();
    expect(rows[0]?.reason).toMatch(/unknown, not zero/);
  });

  it("refuses two spend records for one channel, negative money and a broken minute count", () => {
    const spend = { channel: "outbound" as const, moneyMinor: 100_000n, minutes: 0, hourlyRateMinor: 0n, currency: "PKR" as const };
    expect(() => cacByChannel([], [spend, spend])).toThrow(/Two spend records/);
    expect(() => cacByChannel([], [{ ...spend, moneyMinor: -1n }])).toThrow(/cannot be negative/);
    expect(() => cacByChannel([], [{ ...spend, minutes: 1.5 }])).toThrow(/whole number/);
  });

  it("counts every won deal in the channel, because spend is recorded per channel and not per segment", () => {
    const deals = [wonDeal({ channel: "outbound", segment: "independent-retailer" }), wonDeal({ channel: "outbound", segment: "accounting-firm" })];
    const rows = cacByChannel(
      deals,
      [{ channel: "outbound", moneyMinor: 200_000n, minutes: 0, hourlyRateMinor: 0n, currency: "PKR" }],
    );
    // Two wins, not one: dividing the channel's whole spend by one segment's wins would overstate that segment's CAC.
    expect(rows[0]?.won).toBe(2);
    expect(rows[0]?.cacMinor).toBe(100_000n);
  });
});

describe("the step 41 baseline is a parameter, and it is never divided by zero", () => {
  it("says a channel is worse than the baseline, with the gap and the ratio", () => {
    const comparison = compareCacToBaseline(
      { amountMinor: 500_000n, currency: "PKR" },
      { amountMinor: 410_000n, currency: "PKR" },
    );
    expect(comparison.verdict).toBe("worse-than-baseline");
    expect(comparison.differenceMinor).toBe(90_000n);
    expect(comparison.ratioBps).toBe(12195);
    expect(comparison.reason).toMatch(/PKR 900\.00 above the step 41 baseline of PKR 4100\.00/);
  });

  it("says a channel beats the baseline, and says when it is level with it", () => {
    const better = compareCacToBaseline({ amountMinor: 350_000n, currency: "PKR" }, { amountMinor: 410_000n, currency: "PKR" });
    expect(better.verdict).toBe("beats-baseline");
    expect(better.differenceMinor).toBe(-60_000n);
    expect(better.ratioBps).toBe(8537);

    const level = compareCacToBaseline({ amountMinor: 410_000n, currency: "PKR" }, { amountMinor: 410_000n, currency: "PKR" });
    expect(level.verdict).toBe("at-baseline");
    expect(level.differenceMinor).toBe(0n);
  });

  it("gives no ratio against a zero baseline, and still says the CAC is above it", () => {
    const comparison = compareCacToBaseline({ amountMinor: 500_000n, currency: "PKR" }, { amountMinor: 0n, currency: "PKR" });
    expect(comparison.ratioBps).toBeNull();
    expect(comparison.verdict).toBe("worse-than-baseline");
    expect(comparison.differenceMinor).toBe(500_000n);
  });

  it("says there is nothing to compare when the CAC or the baseline is missing", () => {
    const noCac = compareCacToBaseline(null, { amountMinor: 410_000n, currency: "PKR" });
    expect(noCac.verdict).toBe("no-cac");
    expect(noCac.cacMinor).toBeNull();
    expect(noCac.reason).toMatch(/no CAC to compare/);

    // Today's honest state: step 41's funnel.md has no CAC filled in yet.
    const noBaseline = compareCacToBaseline({ amountMinor: 500_000n, currency: "PKR" }, null);
    expect(noBaseline.verdict).toBe("no-baseline");
    expect(noBaseline.baselineMinor).toBeNull();
    expect(noBaseline.ratioBps).toBeNull();
  });

  it("refuses to compare two currencies without an FX rate", () => {
    expect(() => compareCacToBaseline({ amountMinor: 500_000n, currency: "PKR" }, { amountMinor: 410n, currency: "USD" })).toThrow(
      /Cannot compare PKR with USD/,
    );
  });
});

describe("the weekly report", () => {
  const spends = [
    { channel: "outbound" as const, moneyMinor: 1_200_000n, minutes: 300, hourlyRateMinor: 60_000n, currency: "PKR" as const },
  ];

  it("reports each segment's funnel, CAC by channel and the baseline comparison", () => {
    const report = buildPipelineReport({
      asOf: "2026-12-21",
      deals: pipeline(),
      spends,
      baseline: { amountMinor: 410_000n, currency: "PKR" },
    });
    expect(report.totalDeals).toBe(16);
    expect(report.segments).toHaveLength(3);
    expect(report.segments[0]?.funnel.counts.won).toBe(1);
    expect(report.channels[0]?.cacMinor).toBe(1_500_000n);
    expect(report.channels[0]?.baseline?.verdict).toBe("worse-than-baseline");
  });

  it("is quiet on an empty pipeline and says every blank is blank, not zero", () => {
    const report = buildPipelineReport({ asOf: "2026-12-21", deals: [] });
    expect(report.totalDeals).toBe(0);
    expect(report.channels).toHaveLength(0);
    expect(report.warnings).toContain(
      "The pipeline is empty: no deal has been recorded yet, so every rate is blank, not zero.",
    );
    expect(report.warnings).toContain("No baseline CAC was given, so no channel is compared with step 41.");
  });

  it("prints the report without a deal id, a company or a person", () => {
    const report = buildPipelineReport({
      asOf: "2026-12-21",
      deals: pipeline(),
      spends,
      baseline: null,
    });
    const text = formatPipelineReport(report);
    expect(text).toContain("Pipeline report, 2026-12-21.");
    expect(text).toContain("first contact -> won: 6.3%");
    expect(text).toContain("outbound: PKR 15000.00 spent, 1 customer(s) won = PKR 15000.00 per customer");
    expect(text).toContain("No baseline CAC was given, so no channel is compared with step 41.");
    for (const entry of pipeline()) expect(text).not.toContain(entry.id);
    expect(text).not.toMatch(/company-a|@|T-\d/);
  });

  it("warns when money is spent and nobody has been won, so the report cannot read as progress", () => {
    const report = buildPipelineReport({
      asOf: "2026-12-21",
      deals: [deal({ stage: "pilot" })],
      spends,
    });
    expect(report.warnings).toContain(
      "outbound: money and time are recorded and no customer has been won, so it has no CAC yet.",
    );
  });

  it("refuses an unknown segment and a date that is not a date", () => {
    expect(() => buildPipelineReport({ asOf: "2026-12-21", deals: [], segment: "hotels" as never })).toThrow(/Unknown segment/);
    expect(() => buildPipelineReport({ asOf: "21/12/2026", deals: [] })).toThrow(/not a real date/);
  });

  it("narrows to one segment when asked, and leaves the other two out", () => {
    const report = buildPipelineReport({
      asOf: "2026-12-21",
      deals: [deal({ segment: "independent-retailer" }), wonDeal({ segment: "accounting-firm" })],
      segment: "accounting-firm",
    });
    expect(report.totalDeals).toBe(1);
    expect(report.segments).toHaveLength(1);
    expect(report.segments[0]?.segment).toBe("accounting-firm");
    expect(report.channels[0]?.baseline).toBeNull();
  });
});
