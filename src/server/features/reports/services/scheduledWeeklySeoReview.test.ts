import { beforeEach, expect, it, vi } from "vitest";
import { runScheduledWeeklySeoReviews } from "./scheduledWeeklySeoReview";

const mocks = vi.hoisted(() => ({
  due: vi.fn(),
  get: vi.fn(),
  set: vi.fn(),
  markSaved: vi.fn(),
  findReportByTitle: vi.fn(),
  getPerformance: vi.fn(),
  saveReport: vi.fn(),
}));
vi.mock(
  "@/server/features/reports/repositories/WeeklySeoReviewRepository",
  () => ({
    WeeklySeoReviewRepository: {
      due: mocks.due,
      get: mocks.get,
      set: mocks.set,
      markSaved: mocks.markSaved,
    },
  }),
);
vi.mock("./weeklyTrackingSections", () => ({
  weeklyTrackingLines: async () => [],
}));
vi.mock("@/server/features/reports/repositories/ReportRepository", () => ({
  ReportRepository: { findReportByTitle: mocks.findReportByTitle },
}));
vi.mock("@/server/features/gsc/services/GscService", () => ({
  GscService: { getPerformance: mocks.getPerformance },
  GscNotConnectedError: class GscNotConnectedError extends Error {},
}));
vi.mock("./ReportService", () => ({
  ReportService: { saveReport: mocks.saveReport },
}));

const project = {
  id: "p1",
  organizationId: "org1",
  enabledBy: "admin1",
  enabledAt: "2026-12-10T18:00:00Z",
};
const thursday = new Date("2026-12-17T08:00:00Z");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.findReportByTitle.mockResolvedValue(null);
  mocks.set.mockResolvedValue(null);
  mocks.due.mockResolvedValue([project]);
  mocks.get.mockResolvedValue(project);
  mocks.getPerformance.mockResolvedValue({
    rows: [
      {
        keys: ["crear una web", "https://example.com/guia"],
        clicks: 0,
        impressions: 18,
        position: 9,
      },
    ],
  });
});

it("saves the previous week's report under a stable project-specific ID", async () => {
  await runScheduledWeeklySeoReviews(thursday);
  expect(mocks.due).toHaveBeenCalledWith(thursday.toISOString(), "2026-12-13");
  expect(mocks.getPerformance).toHaveBeenCalledWith({
    projectId: "p1",
    startDate: "2026-12-07",
    endDate: "2026-12-13",
    type: "web",
    dataState: "final",
    dimensions: ["query", "page"],
    rowLimit: 1000,
  });
  const call = mocks.saveReport.mock.calls[0]?.[0] as unknown;
  expect(call).toMatchObject({
    scheduledReportId: "weekly-seo-p1-2026-12-13",
    projectId: "p1",
    organizationId: "org1",
    createdByUserId: "admin1",
  });
  expect(JSON.stringify(call)).toContain("crear una web");
  expect(mocks.markSaved).toHaveBeenCalledWith(
    {
      id: "p1",
      organizationId: "org1",
      enabledAt: project.enabledAt,
    },
    "2026-12-13",
  );
});

it("skips a project whose automation was paused while the data loaded", async () => {
  mocks.get.mockResolvedValueOnce({ ...project, enabledAt: null });
  await runScheduledWeeklySeoReviews(thursday);
  expect(mocks.saveReport).not.toHaveBeenCalled();
});

it("saves beside a report that already uses the weekly title", async () => {
  mocks.findReportByTitle.mockResolvedValueOnce({
    id: "manual-report",
    title: "Revisión SEO semanal · 2026-12-07 – 2026-12-13",
  });
  await runScheduledWeeklySeoReviews(thursday);
  expect(mocks.saveReport).toHaveBeenCalledWith(
    expect.objectContaining({
      title: "Revisión SEO semanal · 2026-12-07 – 2026-12-13 (automática)",
    }),
  );
  expect(mocks.markSaved).toHaveBeenCalled();
});

it("pauses the review when Search Console is no longer connected", async () => {
  const { GscNotConnectedError } =
    await import("@/server/features/gsc/services/GscService");
  mocks.getPerformance.mockRejectedValueOnce(new GscNotConnectedError("p1"));
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  await runScheduledWeeklySeoReviews(thursday);
  expect(mocks.set).toHaveBeenCalledWith("p1", "org1", null);
  expect(mocks.saveReport).not.toHaveBeenCalled();
});
