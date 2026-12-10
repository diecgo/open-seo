import { and, eq, isNull, lt, lte, or } from "drizzle-orm";
import { db } from "@/db";
import { projects } from "@/db/schema";

const columns = {
  id: projects.id,
  organizationId: projects.organizationId,
  enabledAt: projects.weeklySeoReviewEnabledAt,
  enabledBy: projects.weeklySeoReviewBy,
  lastEnd: projects.weeklySeoReviewLastEnd,
};

const scope = (projectId: string, organizationId: string) =>
  and(
    eq(projects.id, projectId),
    eq(projects.organizationId, organizationId),
    isNull(projects.archivedAt),
  );

async function get(projectId: string, organizationId: string) {
  const [row] = await db
    .select(columns)
    .from(projects)
    .where(scope(projectId, organizationId));
  return row ?? null;
}

async function set(
  projectId: string,
  organizationId: string,
  enabledBy: string | null,
) {
  const enabledAt = enabledBy ? new Date().toISOString() : null;
  const [row] = await db
    .update(projects)
    .set({ weeklySeoReviewEnabledAt: enabledAt, weeklySeoReviewBy: enabledBy })
    .where(scope(projectId, organizationId))
    .returning(columns);
  return row ?? null;
}

async function due(scheduledAt: string, endDate: string) {
  return db
    .select(columns)
    .from(projects)
    .where(
      and(
        isNull(projects.archivedAt),
        lte(projects.weeklySeoReviewEnabledAt, scheduledAt),
        or(
          isNull(projects.weeklySeoReviewLastEnd),
          lt(projects.weeklySeoReviewLastEnd, endDate),
        ),
      ),
    );
}

async function markSaved(
  project: { id: string; organizationId: string; enabledAt: string },
  endDate: string,
) {
  await db
    .update(projects)
    .set({ weeklySeoReviewLastEnd: endDate })
    .where(
      and(
        scope(project.id, project.organizationId),
        eq(projects.weeklySeoReviewEnabledAt, project.enabledAt),
        or(
          isNull(projects.weeklySeoReviewLastEnd),
          lt(projects.weeklySeoReviewLastEnd, endDate),
        ),
      ),
    );
}

export const WeeklySeoReviewRepository = { get, set, due, markSaved };
