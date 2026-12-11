import { beforeEach, expect, it, vi } from "vitest";
import { weeklyTrackingLines } from "./weeklyTrackingSections";

const mocks = vi.hoisted(() => ({
  configs: vi.fn(),
  results: vi.fn(),
  trend: vi.fn(),
  trackers: vi.fn(),
  tracker: vi.fn(),
}));
vi.mock(
  "@/server/features/rank-tracking/repositories/RankTrackingRepository",
  () => ({ RankTrackingRepository: { getConfigsForProject: mocks.configs } }),
);
vi.mock("@/server/features/rank-tracking/services/rankTrackingResults", () => ({
  getLatestResults: mocks.results,
}));
vi.mock("@/server/features/ai-visibility/services/AiVisibilityService", () => ({
  AiVisibilityService: { getTrend: mocks.trend },
}));
vi.mock("@/server/features/local-seo/services/LocalSeoService", () => ({
  LocalSeoService: { listTrackers: mocks.trackers, getTracker: mocks.tracker },
}));

const row = (
  keyword: string,
  position: number | null,
  prev: number | null,
) => ({
  keyword,
  desktop: { position, previousPosition: prev },
});

beforeEach(() => {
  mocks.configs.mockResolvedValue([
    { id: "c", domain: "example.com", devices: "desktop" },
  ]);
  mocks.results.mockResolvedValue({
    run: { completedAt: "2026-12-14T05:00:00.000Z" },
    rows: [row("sube", 4, 9), row("cae", null, 8), row("igual", 3, 3)],
  });
  mocks.trend.mockResolvedValue({ comparison: "no_data" });
  mocks.trackers.mockResolvedValue([]);
});

it("counts a keyword that drops out of the results as a fall", async () => {
  const text = (await weeklyTrackingLines("project")).join("\n");

  expect(text).toContain("Suben: 1 · Bajan: 1 · Sin cambios: 1");
  expect(text).toContain("Mayores bajadas: cae (8 → fuera)");
  expect(text).not.toContain("Visibilidad en IA");
});
