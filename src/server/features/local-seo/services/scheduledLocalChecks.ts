import type { z } from "zod";
import { AppError, describeError } from "@/server/lib/errors";
import { nextWeeklyLocalCheck } from "@/shared/local-seo";
import type { setLocalWeeklyChecksSchema } from "@/types/schemas/local-seo";
import { LocalSeoRepository } from "../repositories/LocalSeoRepository";
import { LocalScheduleQueries as repo } from "../repositories/localScheduleQueries";
import { LocalSeoService } from "./LocalSeoService";

/** Turns a grid's Wednesday check on or off. */
export async function setWeeklyLocalChecks(
  input: z.infer<typeof setLocalWeeklyChecksSchema> & { projectId: string },
) {
  if (!(await LocalSeoRepository.getTracker(input.projectId, input.trackerId)))
    throw new AppError(
      "VALIDATION_ERROR",
      "Local SEO tracker not found in this project.",
    );
  await repo.setWeeklyChecks(
    input.projectId,
    input.trackerId,
    input.weeklyChecks,
    input.weeklyChecks ? nextWeeklyLocalCheck() : null,
  );
}

/** Cron body: start this week's check for every grid that is due. */
export async function runScheduledLocalChecks() {
  for (const { tracker, organizationId } of await repo.listDueTrackers(
    new Date().toISOString(),
  )) {
    // Unreachable: the due query only returns grids with a next check.
    if (!tracker.nextCheckAt) continue;
    // Advance first, so a grid that fails to start waits a week instead of
    // retrying every five minutes.
    const claimed = await repo.claimDueTracker(
      tracker.id,
      tracker.nextCheckAt,
      nextWeeklyLocalCheck(),
    );
    if (!claimed) continue;
    try {
      await LocalSeoService.startCheck(
        {
          projectId: tracker.projectId,
          trackerId: tracker.id,
          requestId: crypto.randomUUID(),
          // The user agreed to the weekly cost when the schedule was on.
          maxCostCredits: Number.MAX_SAFE_INTEGER,
        },
        {
          organizationId,
          projectId: tracker.projectId,
          userId: "system",
          userEmail: "system@openseo.so",
        },
      );
    } catch (error) {
      console.error("[local-seo] scheduled check failed to start", {
        trackerId: tracker.id,
        error: describeError(error),
      });
    }
  }
}
