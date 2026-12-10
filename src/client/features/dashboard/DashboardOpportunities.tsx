import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { CardShell } from "@/client/components/CardShell";
import { SkeletonCard } from "@/client/components/SkeletonPresets";
import { dashboardGscReportOptions } from "@/client/features/search-performance/searchPerformanceQueries";
import { moreDetailsClass } from "./cardParts";
import { groupPageOpportunities } from "@/shared/groupPageOpportunities";
import { ExternalPage } from "./siteTabParts";

export function DashboardOpportunities({
  projectId,
  siteUrl,
  fallback,
}: {
  projectId: string;
  siteUrl: string | null;
  fallback: ReactNode;
}) {
  const { data: report, isPending } = useQuery(
    dashboardGscReportOptions(projectId, siteUrl),
  );
  if (isPending) return <SkeletonCard />;
  if (!report?.connected || !report.strikingDistance.length) return fallback;

  return (
    <CardShell
      title="Páginas con oportunidades"
      icon={<TrendingUp className="size-5" />}
      action={
        <Link
          to="/p/$projectId/search-performance"
          params={{ projectId }}
          search={{ tab: "striking", range: "last_28_days" }}
          className={moreDetailsClass}
        >
          Ver «Al alcance»
        </Link>
      }
    >
      <p className="text-sm text-muted-foreground">
        Consultas en posiciones 5–20 · Últimos 28 días
      </p>
      <ul className="mt-2 divide-y divide-border">
        {groupPageOpportunities(report.strikingDistance)
          .slice(0, 3)
          .map((page) => (
            <li key={page.page} className="min-w-0 space-y-1 py-2.5 text-sm">
              <ExternalPage url={page.page} />
              <p className="break-words font-medium">{page.query}</p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {page.queries.length}{" "}
                {page.queries.length === 1 ? "consulta" : "consultas"}
                {" · "}
                {page.impressions.toLocaleString("es-ES")} impresiones
                {" · "}
                {page.clicks.toLocaleString("es-ES")}{" "}
                {page.clicks === 1 ? "clic" : "clics"}
                {" · Posición media "}
                {page.impressions
                  ? page.position.toLocaleString("es-ES", {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })
                  : "—"}
              </p>
            </li>
          ))}
      </ul>
    </CardShell>
  );
}
