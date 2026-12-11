import { and, asc, eq, isNull, lte } from "drizzle-orm";
import { db } from "@/db";
import { localRankTrackers, projects } from "@/db/schema";

async function setWeeklyChecks(
  projectId: string,
  trackerId: string,
  weeklyChecks: boolean,
  nextCheckAt: string | null,
) {
  await db
    .update(localRankTrackers)
    .set({ weeklyChecks, nextCheckAt })
    .where(
      and(
        eq(localRankTrackers.projectId, projectId),
        eq(localRankTrackers.id, trackerId),
      ),
    );
}

async function listDueTrackers(now: string) {
  return db
    .select({
      tracker: localRankTrackers,
      organizationId: projects.organizationId,
    })
    .from(localRankTrackers)
    .innerJoin(projects, eq(projects.id, localRankTrackers.projectId))
    .where(
      and(
        eq(localRankTrackers.weeklyChecks, true),
        lte(localRankTrackers.nextCheckAt, now),
        isNull(projects.archivedAt),
      ),
    )
    .orderBy(asc(localRankTrackers.nextCheckAt))
    .limit(20);
}

/** Moves a due tracker to its next week; false if another tick got it. */
async function claimDueTracker(
  trackerId: string,
  observedNextCheckAt: string,
  nextCheckAt: string,
) {
  const claimed = await db
    .update(localRankTrackers)
    .set({ nextCheckAt })
    .where(
      and(
        eq(localRankTrackers.id, trackerId),
        eq(localRankTrackers.nextCheckAt, observedNextCheckAt),
      ),
    )
    .returning({ id: localRankTrackers.id });
  return claimed.length > 0;
}

export const LocalScheduleQueries = {
  setWeeklyChecks,
  listDueTrackers,
  claimDueTracker,
};
