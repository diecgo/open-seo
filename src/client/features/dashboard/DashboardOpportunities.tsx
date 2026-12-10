import { useQuery } from "@tanstack/react-query";
import { TrendUpIcon } from "@phosphor-icons/react";
import { fmtDecimal, fmtInt } from "@/client/components/optic";
import { dashboardGscReportOptions } from "@/client/features/search-performance/searchPerformanceQueries";
import { groupPageOpportunities } from "@/shared/groupPageOpportunities";
import { DashPanel, ExternalPage, PanelLink } from "./parts";

/** The three pages with the most queries one push from the top results. */
export function DashboardOpportunities({
  projectId,
  siteUrl,
}: {
  projectId: string;
  siteUrl: string | null;
}) {
  const { data: report } = useQuery(
    dashboardGscReportOptions(projectId, siteUrl),
  );
  if (!report?.connected || !report.strikingDistance.length) return null;

  return (
    <DashPanel
      id="opportunities"
      title="Páginas con oportunidades"
      icon={<TrendUpIcon className="o-dash-src-ic" aria-hidden />}
      meta="Consultas en posiciones 5–20 · Últimos 28 días"
      action={
        <PanelLink
          to="/p/$projectId/search-performance"
          params={{ projectId }}
          search={{ tab: "striking" }}
        >
          Ver «Al alcance»
        </PanelLink>
      }
    >
      <ul className="o-dash-body divide-y divide-border">
        {groupPageOpportunities(report.strikingDistance)
          .slice(0, 3)
          .map((page) => (
            <li key={page.page} className="min-w-0 space-y-1 py-2.5 text-sm">
              <ExternalPage url={page.page} />
              <p className="break-words font-medium">{page.query}</p>
              <p className="o-dash-quiet o-tnum">
                {page.queries.length}{" "}
                {page.queries.length === 1 ? "consulta" : "consultas"}
                {" · "}
                {fmtInt(page.impressions)} impresiones
                {" · "}
                {fmtInt(page.clicks)} {page.clicks === 1 ? "clic" : "clics"}
                {" · Posición media "}
                {page.impressions ? fmtDecimal(page.position) : "—"}
              </p>
            </li>
          ))}
      </ul>
    </DashPanel>
  );
}
