import { ArrowSquareOutIcon } from "@phosphor-icons/react";
import type { GridColumn } from "@/client/components/optic";
import { safeHttpUrl } from "@/shared/safe-url";
import type {
  getSearchPerformanceReport,
  getSearchPerformanceTable,
} from "@/serverFunctions/searchPerformance";
import { formatCount, formatCtr, formatPosition } from "./format";
import { ClickChange } from "./metrics";

export type Report = Extract<
  Awaited<ReturnType<typeof getSearchPerformanceReport>>,
  { connected: true }
>;
export type SearchPerformanceTableRow = Extract<
  Awaited<ReturnType<typeof getSearchPerformanceTable>>,
  { connected: true }
>["rows"][number];
export type OpportunityRow = Report["strikingDistance"][number];

// The dashboard formats its Search Console numbers the same way.
export { formatCount, formatCtr, formatPosition };

/** A page URL without its scheme, which only pushes the path out of view. */
export function displayKey(key: string): string {
  return key.replace(/^https?:\/\//, "");
}

/**
 * A page of this property as its path: every page shares the origin, so the
 * path is the part that tells pages apart. "/" for the home page.
 */
export function pagePath(url: string): string {
  try {
    const { pathname, search } = new URL(url);
    return `${pathname}${search}` || "/";
  } catch {
    return displayKey(url);
  }
}

/** The page as a link out, its path as the text. */
export function PageLink({ url }: { url: string }) {
  const href = safeHttpUrl(url);
  const path = pagePath(url);
  if (!href) return <span title={url}>{path}</span>;
  return (
    <a
      className="sp-page-link"
      href={href}
      target="_blank"
      rel="noreferrer"
      title={url}
      onClick={(event) => event.stopPropagation()}
    >
      <span>{path}</span>
      <ArrowSquareOutIcon aria-hidden />
    </a>
  );
}

/** A page as the row's name, with a way out to the page itself on hover. */
function PageKey({ url }: { url: string }) {
  const href = safeHttpUrl(url);
  return (
    <span className="sp-key-line">
      <span className="sp-key" title={url}>
        {pagePath(url)}
      </span>
      {href ? (
        <a
          className="sp-out"
          href={href}
          target="_blank"
          rel="noreferrer"
          aria-label={`Abrir ${url}`}
          title="Abrir la página"
          tabIndex={-1}
          onClick={(event) => event.stopPropagation()}
        >
          <ArrowSquareOutIcon aria-hidden />
        </a>
      ) : null}
    </span>
  );
}

/** The Queries or Pages table. Position only exists for web search. */
export function dimensionColumns(
  dimension: "query" | "page",
  showPosition: boolean,
): GridColumn<SearchPerformanceTableRow>[] {
  return [
    {
      id: "key",
      header: dimension === "query" ? "Consulta" : "Página",
      width: "minmax(140px, 1fr)",
      cell: (row) =>
        dimension === "query" ? (
          <span className="sp-key" title={row.key}>
            {row.key}
          </span>
        ) : (
          <PageKey url={row.key} />
        ),
    },
    {
      id: "clicks",
      header: "Clics",
      width: "96px",
      align: "end",
      sortable: true,
      cell: (row) => formatCount(row.clicks),
    },
    {
      id: "change",
      header: "Cambio",
      width: "96px",
      align: "end",
      sortable: true,
      help: "Clics frente al periodo anterior de la misma duración",
      cell: (row) => (
        <ClickChange
          change={row.prevClicks === null ? null : row.clicks - row.prevClicks}
        />
      ),
    },
    {
      id: "impressions",
      header: "Impresiones",
      width: "116px",
      align: "end",
      sortable: true,
      hideBelow: 560,
      cell: (row) => formatCount(row.impressions),
    },
    {
      id: "ctr",
      header: "CTR",
      width: "84px",
      align: "end",
      sortable: true,
      hideBelow: 680,
      help: "Porcentaje de clics: clics divididos entre impresiones",
      cell: (row) => formatCtr(row.ctr),
    },
    ...(showPosition
      ? [
          {
            id: "position",
            header: "Posición",
            width: "96px",
            align: "end" as const,
            sortable: true,
            hideBelow: 460,
            help: "Posición media en los resultados de Google. Cuanto más baja, mejor: 1 es el primer resultado.",
            cell: (row: SearchPerformanceTableRow) =>
              formatPosition(row.position),
          },
        ]
      : []),
  ];
}

export function opportunityColumns(): GridColumn<OpportunityRow>[] {
  return [
    {
      id: "query",
      header: "Consulta",
      width: "minmax(140px, 1fr)",
      cell: (row) => (
        <span className="sp-key" title={row.query}>
          {row.query}
        </span>
      ),
    },
    {
      id: "page",
      header: "Página que mejorar",
      width: "minmax(160px, 0.9fr)",
      hideBelow: 720,
      help: "Tu página mejor posicionada para la consulta",
      cell: (row) => <PageLink url={row.page} />,
    },
    {
      id: "impressions",
      header: "Impresiones",
      width: "104px",
      align: "end",
      sortable: true,
      cell: (row) => formatCount(row.impressions),
    },
    {
      id: "clicks",
      header: "Clics",
      width: "88px",
      align: "end",
      sortable: true,
      hideBelow: 520,
      cell: (row) => formatCount(row.clicks),
    },
    {
      id: "position",
      header: "Posición",
      width: "84px",
      align: "end",
      sortable: true,
      help: "Posición media en los resultados de Google. Cuanto más baja, mejor: 1 es el primer resultado.",
      cell: (row) => formatPosition(row.position),
    },
  ];
}
