import { expect, it } from "vitest";
import { weeklySeoReviewPeriod } from "./weeklySeoReviewPeriod";

it.each([
  ["2026-12-17T08:00:00Z", "2026-12-07", "2026-12-13"],
  ["2026-07-16T07:00:00Z", "2026-07-06", "2026-07-12"],
])(
  "starts at 09:00 Madrid time on %s and uses the previous full week",
  (tick, startDate, endDate) => {
    expect(weeklySeoReviewPeriod(new Date(tick))).toEqual({
      scheduledAt: new Date(tick).toISOString(),
      startDate,
      endDate,
    });
  },
);

it("keeps the original Thursday deadline when retrying on Friday", () => {
  const thursday = weeklySeoReviewPeriod(new Date("2026-12-17T08:00:00Z"));
  expect(weeklySeoReviewPeriod(new Date("2026-12-18T10:00:00Z"))).toEqual(
    thursday,
  );
  expect(weeklySeoReviewPeriod(new Date("2026-12-17T07:55:00Z"))).toBeNull();
});
