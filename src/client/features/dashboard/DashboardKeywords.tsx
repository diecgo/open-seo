import { Link } from "@tanstack/react-router";
import { Button } from "@/client/components/ui/button";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TabsTrigger } from "@/client/components/ui/tabs";
import { DataTableTabs } from "@/client/components/table/DataTableToolbar";
import { QueryError } from "@/client/components/QueryState";
import { GoogleConnectionCard } from "@/client/features/integrations/GoogleConnectionCard";
import { dashboardGscReportOptions } from "@/client/features/search-performance/searchPerformanceQueries";
import {
  getDashboardEmergingQueries,
  getDashboardKeywords,
} from "@/serverFunctions/dashboard";
import { DashboardKeywordTable } from "./DashboardKeywordTable";
import { Freshness } from "./siteTabParts";
import { groupPageOpportunities } from "@/shared/groupPageOpportunities";

const SOURCES = ["new", "top", "striking"] as const;
type Source = (typeof SOURCES)[number];

const DESCRIPTIONS: Record<Source, string> = {
  new: "Búsquedas en las que tu sitio web apareció en la última semana de datos de Search Console, pero no en las cuatro semanas anteriores.",
  top: "Búsquedas que más clics han traído a tu sitio web en los últimos 28 días.",
  striking:
    "Palabras clave en las posiciones 5–20 en los últimos 28 días. Mejorar la página indicada podría ayudarlas a subir.",
};

export function DashboardKeywords({
  projectId,
  connected,
  siteUrl,
}: {
  projectId: string;
  connected: boolean;
  siteUrl: string | null;
}) {
  const [source, setSource] = useState<Source>("new");
  const [groupByPage, setGroupByPage] = useState(true);
  const emerging = useQuery({
    queryKey: ["dashboardEmergingQueries", projectId, siteUrl],
    queryFn: () => getDashboardEmergingQueries({ data: { projectId } }),
    enabled: connected && source === "new",
    staleTime: 10 * 60_000,
    retry: false,
  });
  const keywords = useQuery({
    queryKey: ["dashboardGscKeywords", projectId, siteUrl],
    queryFn: () => getDashboardKeywords({ data: { projectId } }),
    enabled: connected && source === "top",
    staleTime: 10 * 60_000,
    retry: false,
  });
  const striking = useQuery({
    ...dashboardGscReportOptions(projectId, siteUrl),
    enabled: connected && source === "striking",
  });
  if (!connected)
    return (
      <GoogleConnectionCard provider="gsc" projectId={projectId} prominent />
    );

  const query =
    source === "new" ? emerging : source === "top" ? keywords : striking;
  const cached =
    source === "new" ? emerging.data : source === "top" ? keywords.data : null;
  const result =
    source === "striking"
      ? striking.data && {
          connected: striking.data.connected,
          rows: striking.data.connected
            ? groupByPage
              ? groupPageOpportunities(striking.data.strikingDistance)
              : striking.data.strikingDistance
            : [],
        }
      : cached?.value;
  if (result && !result.connected)
    return (
      <GoogleConnectionCard provider="gsc" projectId={projectId} prominent />
    );

  return (
    <DashboardKeywordTable
      resetKey={
        source === "striking" && groupByPage ? "striking-by-page" : source
      }
      rows={result?.rows ?? []}
      showPages={source === "striking"}
      groupByPage={source === "striking" && groupByPage}
      sortBy={source === "top" ? "clicks" : "impressions"}
      isLoading={query.isPending}
      error={
        query.isError ? (
          <QueryError
            error={query.error}
            fallback="No se han podido cargar las palabras clave"
            onRetry={() => void query.refetch()}
            isRetrying={query.isFetching}
          />
        ) : null
      }
      empty={
        source === "new"
          ? {
              title:
                emerging.data?.value.hasSearchData === false
                  ? "Aún no hay datos de búsqueda"
                  : "No hay palabras clave nuevas esta semana",
            }
          : source === "striking"
            ? {
                title:
                  "No hay palabras clave en las posiciones 5–20 en este periodo",
              }
            : { title: "Aún no hay palabras clave" }
      }
      tabs={
        <DataTableTabs
          value={source}
          onValueChange={(value) => {
            const next = SOURCES.find((item) => item === value);
            if (next) setSource(next);
          }}
          actions={
            <div className="flex flex-wrap gap-2">
              {source === "striking" && (
                <Button
                  type="button"
                  size="sm"
                  variant={groupByPage ? "secondary" : "outline"}
                  aria-pressed={groupByPage}
                  onClick={() => setGroupByPage((grouped) => !grouped)}
                >
                  Agrupar por URL
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={
                  <Link
                    to="/p/$projectId/search-performance"
                    params={{ projectId }}
                  />
                }
              >
                Ver Search Console completo →
              </Button>
            </div>
          }
          description={
            <>
              {DESCRIPTIONS[source]}
              {source === "striking" && groupByPage
                ? " Las métricas se calculan con las consultas de cada página que cumplen ese criterio."
                : null}
              {cached ? <Freshness {...cached} /> : null}
            </>
          }
        >
          <TabsTrigger value="new">Palabras clave nuevas</TabsTrigger>
          <TabsTrigger value="top">Mejores palabras clave</TabsTrigger>
          <TabsTrigger value="striking">Cerca del top</TabsTrigger>
        </DataTableTabs>
      }
    />
  );
}
