import { beforeEach, expect, it, vi } from "vitest";
import { runScheduledLocalChecks } from "./scheduledLocalChecks";

const mocks = vi.hoisted(() => ({
  listDueTrackers: vi.fn(),
  claimDueTracker: vi.fn(),
  startCheck: vi.fn(),
}));
vi.mock("../repositories/localScheduleQueries", () => ({
  LocalScheduleQueries: {
    listDueTrackers: mocks.listDueTrackers,
    claimDueTracker: mocks.claimDueTracker,
  },
}));
vi.mock("../repositories/LocalSeoRepository", () => ({
  LocalSeoRepository: {},
}));
vi.mock("./LocalSeoService", () => ({
  LocalSeoService: { startCheck: mocks.startCheck },
}));

const due = (id: string) => ({
  tracker: {
    id,
    projectId: "project",
    nextCheckAt: "2026-12-16T05:00:00.000Z",
  },
  organizationId: "org",
});

beforeEach(() => {
  mocks.listDueTrackers.mockResolvedValue([due("a"), due("b"), due("c")]);
  // Another tick already moved "b" to next week.
  mocks.claimDueTracker.mockImplementation(async (id: string) => id !== "b");
  mocks.startCheck.mockImplementation(async ({ trackerId }) => {
    if (trackerId === "a") throw new Error("no keywords");
  });
});

it("starts each claimed grid once and keeps going after a failure", async () => {
  await runScheduledLocalChecks();

  expect(mocks.startCheck).toHaveBeenCalledTimes(2);
  expect(mocks.startCheck).toHaveBeenLastCalledWith(
    expect.objectContaining({ trackerId: "c" }),
    expect.objectContaining({ organizationId: "org" }),
  );
  expect(mocks.claimDueTracker).toHaveBeenCalledTimes(3);
});
