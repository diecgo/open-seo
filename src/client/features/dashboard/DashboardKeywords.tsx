import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CaretRightIcon } from "@phosphor-icons/react";
import {
  fmtCompact,
  fmtInt,
  Seg,
  fmtPosition,
} from "@/client/components/optic";
import { GoogleConnectionCard } from "@/client/features/integrations/GoogleConnectionCard";
import { getSearchPerformanceReport } from "@/serverFunctions/searchPerformance";
import {
  getDashboardEmergingQueries,
  getDashboardKeywords,
} from "@/serverFunctions/dashboard";
import { ExternalPage, Freshness, PanelError, pathOf } from "./parts";
import { SiteTable, type TableColumn, type TableFilter } from "./SiteTable";

const SOURCES = [
  { value: "new", label: "Nuevos esta semana" },
  { value: "top", label: "Mejores palabras clave" },
  { value: "striking", label: "Cerca del top" },
] as const;
type Source = (typeof SOURCES)[number]["value"];

const DESCRIPTIONS: Record<Source, string> = {
  new: "Búsquedas en las que tu sitio web apareció en la última semana de datos de Search Console, pero no en las cuatro semanas anteriores.",
  top: "Búsquedas que más clics han traído a tu sitio web en los últimos 28 días.",
  striking:
    "Palabras clave en las posiciones 5–20 en los últimos 28 días. Mejorar la página indicada podría ayudarlas a subir.",
};

type Keyword = {
  query: string;
  page?: string;
  clicks: number;
  impressions: number;
  position: number;
};

const COUNT_STOPS = [0, 10, 50, 100, 500, 1000, 5000, 10000, 50000, 100000];
const CLICK_STOPS = [0, 1, 5, 10, 50, 100, 500, 1000, 5000];
const POSITION_STOPS = [1, 3, 5, 10, 20, 30, 50, 100];

/** Search Console keywords: new this week, the top earners, and the near misses. */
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
    queryKey: ["dashboardGscReport", projectId, siteUrl, "last_28_days"],
    queryFn: () =>
      getSearchPerformanceReport({
        data: { projectId, dateRange: "last_28_days" },
      }),
    enabled: connected && source === "striking",
    staleTime: 10 * 60_000,
  });
  if (!connected)
    return (
      <div className="o-dash-connect">
        <GoogleConnectionCard provider="gsc" projectId={projectId} prominent />
      </div>
    );

  const query =
    source === "new" ? emerging : source === "top" ? keywords : striking;
  const cached =
    source === "new" ? emerging.data : source === "top" ? keywords.data : null;
  const result =
    source === "striking"
      ? striking.data && {
          connected: striking.data.connected,
          rows: striking.data.connected ? striking.data.strikingDistance : [],
        }
      : cached?.value;
  if (result && !result.connected)
    return (
      <div className="o-dash-connect">
        <GoogleConnectionCard provider="gsc" projectId={projectId} prominent />
      </div>
    );

  const rows: Keyword[] = result?.rows ?? [];
  const showPages = source === "striking";
  // On a phone each list keeps the number it is about and drops the others.
  const key =
    source === "new" ? "impressions" : source === "top" ? "clicks" : "position";
  const narrow = (id: string) => (id === key ? undefined : 560);
  const columns: TableColumn<Keyword>[] = [
    {
      id: "query",
      header: "Palabra clave",
      width: showPages ? "minmax(180px, 1fr)" : "minmax(160px, 1fr)",
      cell: (row) => (
        <span className="o-kw" title={row.query}>
          <span>{row.query}</span>
        </span>
      ),
      sortValue: (row) => row.query.toLowerCase(),
    },
    ...(showPages
      ? [
          {
            id: "page",
            header: "Página",
            width: "minmax(180px, 1fr)",
            hideBelow: 720,
            cell: (row: Keyword) => (
              <ExternalPage url={row.page ?? null} label={pathOf(row.page)} />
            ),
            sortValue: (row: Keyword) => row.page ?? "",
          },
        ]
      : []),
    {
      id: "impressions",
      header: "Impresiones",
      width: "120px",
      align: "end",
      hideBelow: narrow("impressions"),
      cell: (row) => fmtInt(row.impressions),
      sortValue: (row) => row.impressions,
    },
    {
      id: "clicks",
      header: "Clics",
      width: "96px",
      align: "end",
      hideBelow: narrow("clicks"),
      cell: (row) => fmtInt(row.clicks),
      sortValue: (row) => row.clicks,
    },
    {
      id: "position",
      header: "Posición media",
      width: "120px",
      align: "end",
      hideBelow: narrow("position"),
      cell: (row) => fmtPosition(row.position),
      sortValue: (row) => row.position,
    },
  ];
  const filters: TableFilter<Keyword>[] = [
    {
      id: "query",
      label: "Palabra clave",
      kind: "text",
      get: (row) => row.query,
      placeholder: "precios, cerca de mí",
    },
    ...(showPages
      ? [
          {
            id: "page",
            label: "Página",
            kind: "text" as const,
            get: (row: Keyword) => row.page ?? "",
            placeholder: "/blog/",
          },
        ]
      : []),
    {
      id: "impressions",
      label: "Impresiones",
      kind: "range",
      get: (row) => row.impressions,
      stops: COUNT_STOPS,
      openEnded: true,
      format: (n) => fmtCompact(n),
      presets: [
        { label: "100+", min: "100", max: "" },
        { label: "1K+", min: "1000", max: "" },
      ],
    },
    {
      id: "clicks",
      label: "Clics",
      kind: "range",
      get: (row) => row.clicks,
      stops: CLICK_STOPS,
      openEnded: true,
      format: (n) => fmtCompact(n),
      presets: [
        { label: "Ninguno", min: "", max: "0" },
        { label: "1+", min: "1", max: "" },
        { label: "10+", min: "10", max: "" },
      ],
    },
    {
      id: "position",
      label: "Posición media",
      kind: "range",
      get: (row) => row.position,
      stops: POSITION_STOPS,
      openEnded: true,
      step: "0.1",
      format: (n) => String(n),
      presets: [
        { label: "Top 3", min: "", max: "3" },
        { label: "Top 10", min: "", max: "10" },
        { label: "11–20", min: "11", max: "20" },
      ],
    },
  ];

  return (
    <SiteTable
      label="Palabras clave de Search Console"
      noun={{ one: "palabra clave", many: "palabras clave" }}
      resetKey={source}
      views={
        <Seg
          size="sm"
          label="Lista de palabras clave"
          value={source}
          onChange={setSource}
          options={[...SOURCES]}
        />
      }
      description={
        <>
          {DESCRIPTIONS[source]}
          {cached ? <Freshness {...cached} /> : null}
        </>
      }
      actions={
        <Link
          to="/p/$projectId/search-performance"
          params={{ projectId }}
          className="o-btn o-btn-quiet o-sm o-dash-link"
        >
          Análisis de GSC
          <CaretRightIcon aria-hidden />
        </Link>
      }
      rows={rows}
      columns={columns}
      getRowId={(row) => `${row.query}\u0000${row.page ?? ""}`}
      filters={filters}
      initialSort={{
        field: source === "top" ? "clicks" : "impressions",
        dir: "desc",
      }}
      isLoading={query.isPending}
      error={
        query.isError ? (
          <PanelError
            title="No se han podido cargar las palabras clave"
            error={query.error}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        ) : null
      }
      empty={
        source === "new"
          ? emerging.data?.value.hasSearchData === false
            ? {
                title: "Aún no hay datos de búsqueda",
                description:
                  "Google aún no ha registrado búsquedas de tu sitio web.",
              }
            : {
                title: "No hay palabras clave nuevas esta semana",
                description:
                  "Consulta tus búsquedas actuales en «Mejores palabras clave».",
              }
          : source === "striking"
            ? {
                title:
                  "No hay palabras clave en las posiciones 5–20 en este periodo",
              }
            : { title: "Aún no hay palabras clave" }
      }
    />
  );
}
