import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { hasOrgPermission } from "@/lib/org-permissions";
import { requireOrgPermission } from "@/server/auth/org-gate";
import { GscConnectionRepository } from "@/server/features/gsc/repositories/GscConnectionRepository";
import { WeeklySeoReviewRepository } from "@/server/features/reports/repositories/WeeklySeoReviewRepository";
import { AppError } from "@/server/lib/errors";
import { requireProjectContext } from "@/serverFunctions/middleware";

const scope = z.object({ projectId: z.string().min(1) });
const permission = { integration: ["manage"] } satisfies Parameters<
  typeof requireOrgPermission
>[1];

export const getWeeklySeoReview = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(scope)
  .handler(async ({ context }) => {
    const config = await WeeklySeoReviewRepository.get(
      context.projectId,
      context.organizationId,
    );
    return {
      enabled: Boolean(config?.enabledAt),
      lastEnd: config?.lastEnd ?? null,
      canManage: hasOrgPermission(context.role, permission),
    };
  });

export const setWeeklySeoReview = createServerFn({ method: "POST" })
  .middleware(requireProjectContext)
  .validator(scope.extend({ enabled: z.boolean() }))
  .handler(async ({ context, data }) => {
    requireOrgPermission(context, permission);
    const config = await WeeklySeoReviewRepository.get(
      context.projectId,
      context.organizationId,
    );
    if (Boolean(config?.enabledAt) === data.enabled) {
      return {
        enabled: data.enabled,
        lastEnd: config?.lastEnd ?? null,
        canManage: true,
      };
    }

    if (
      data.enabled &&
      !(await GscConnectionRepository.getByProjectId(context.projectId))
    ) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Conecta Search Console antes de activar la revisión semanal.",
      );
    }
    const saved = await WeeklySeoReviewRepository.set(
      context.projectId,
      context.organizationId,
      data.enabled ? context.userId : null,
    );
    if (!saved) throw new AppError("NOT_FOUND", "Proyecto no disponible.");
    return {
      enabled: Boolean(saved.enabledAt),
      lastEnd: saved.lastEnd,
      canManage: true,
    };
  });
