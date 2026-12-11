import {
  GscNotConnectedError,
  GscService,
} from "@/server/features/gsc/services/GscService";
import {
  buildStrikingDistanceRows,
  previousPeriod,
  sumSearchTotals,
} from "@/server/features/gsc/searchPerformanceReport";
import { reportTextDocument } from "@/server/features/reports/reportTextDocument";
import { ReportRepository } from "@/server/features/reports/repositories/ReportRepository";
import { WeeklySeoReviewRepository } from "@/server/features/reports/repositories/WeeklySeoReviewRepository";
import { groupPageOpportunities } from "@/shared/groupPageOpportunities";
import { ReportService } from "./ReportService";
import { weeklySeoReviewPeriod } from "./weeklySeoReviewPeriod";
import { weeklyTrackingLines } from "./weeklyTrackingSections";

const counts = new Intl.NumberFormat("es-ES");
const decimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

export async function runScheduledWeeklySeoReviews(tick: Date) {
  const period = weeklySeoReviewPeriod(tick);
  if (!period) return;

  const { scheduledAt, startDate, endDate } = period;
  const previous = previousPeriod(startDate, endDate);
  const due = await WeeklySeoReviewRepository.due(scheduledAt, endDate);
  for (const project of due) {
    const { id: projectId, organizationId, enabledAt, enabledBy } = project;
    if (!enabledAt || !enabledBy) continue;

    try {
      const request = { projectId, type: "web", dataState: "final" } as const;
      const [current, prior, queries] = await Promise.all([
        GscService.getPerformance({
          ...request,
          startDate,
          endDate,
          dimensions: ["date"],
        }),
        GscService.getPerformance({
          ...request,
          ...previous,
          dimensions: ["date"],
        }),
        GscService.getPerformance({
          ...request,
          startDate,
          endDate,
          dimensions: ["query", "page"],
          rowLimit: 1000,
        }),
      ]);
      const latest = await WeeklySeoReviewRepository.get(
        projectId,
        organizationId,
      );
      if (latest?.enabledAt !== enabledAt || latest.lastEnd === endDate)
        continue;

      const now = sumSearchTotals(current.rows);
      const before = sumSearchTotals(prior.rows);
      const opportunities = groupPageOpportunities(
        buildStrikingDistanceRows(queries.rows),
      ).slice(0, 3);
      const scheduledReportId = `weekly-seo-${projectId}-${endDate}`;
      const baseTitle = `Revisión SEO semanal · ${startDate} – ${endDate}`;
      // Titles are unique per project: if someone already saved a report under
      // this title, save the automatic one beside it instead of failing.
      const taken = await ReportRepository.findReportByTitle(
        projectId,
        baseTitle,
      );
      const title =
        taken && taken.id !== scheduledReportId
          ? `${baseTitle} (automática)`
          : baseTitle;
      const summary = `${counts.format(now.clicks)} clics, ${counts.format(now.impressions)} impresiones y ${opportunities.length} páginas candidatas en Search Console.`;
      const body = [
        `Periodo de Search Console: ${startDate} – ${endDate}.`,
        `Periodo anterior: ${previous.startDate} – ${previous.endDate}.`,
        "",
        "Rendimiento en búsqueda web (semana actual / anterior)",
        `Clics: ${counts.format(now.clicks)} / ${counts.format(before.clicks)}`,
        `Impresiones: ${counts.format(now.impressions)} / ${counts.format(before.impressions)}`,
        `CTR: ${decimal.format(now.ctr * 100)} % / ${decimal.format(before.ctr * 100)} %`,
        `Posición media: ${now.impressions ? decimal.format(now.position) : "—"} / ${before.impressions ? decimal.format(before.position) : "—"}`,
        "",
        "Páginas para revisar",
        ...(opportunities.length
          ? opportunities.flatMap((page) => [
              page.page,
              `${page.queries.length} consultas · ${counts.format(page.impressions)} impresiones · ${counts.format(page.clicks)} clics · posición media ${decimal.format(page.position)}`,
              `Consultas con más impresiones: ${page.queries.slice(0, 3).join(", ")}`,
              page.clicks === 0
                ? "Comprobar si el título y el contenido responden a la consulta principal. Usar clics, CTR y posición para seguir la evolución."
                : "Revisar el contenido y el enlazado interno de la página. Usar clics y posición para seguir la evolución.",
              "",
            ])
          : [
              "No se encontraron consultas candidatas entre las posiciones 5 y 20.",
            ]),
        "Las métricas de cada página corresponden a sus consultas candidatas.",
        ...(await weeklyTrackingLines(projectId)),
      ].join("\n");

      await ReportService.saveReport({
        projectId,
        organizationId,
        scheduledReportId,
        title,
        summary,
        html: reportTextDocument(title, body),
        createdBy: "Revisión SEO automática",
        createdByUserId: enabledBy,
      });
      await WeeklySeoReviewRepository.markSaved(
        { id: projectId, organizationId, enabledAt },
        endDate,
      );
    } catch (error) {
      // Without Search Console every retry would fail; pause so the Reports
      // page stops showing the review as active.
      if (error instanceof GscNotConnectedError) {
        await WeeklySeoReviewRepository.set(
          projectId,
          organizationId,
          null,
        ).catch((pauseError: unknown) =>
          console.error("[cron] Weekly SEO review pause failed", {
            projectId,
            pauseError,
          }),
        );
      }
      console.error("[cron] Weekly SEO review failed", {
        projectId,
        endDate,
        error,
      });
    }
  }
}
