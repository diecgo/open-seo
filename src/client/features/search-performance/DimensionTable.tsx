import { useMemo, useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { MagnifyingGlassMinusIcon } from "@phosphor-icons/react";
import {
  DataGrid,
  fmtInt,
  Spinner,
  type GridSort,
} from "@/client/components/optic";
import type { getSearchPerformanceTable } from "@/serverFunctions/searchPerformance";
import {
  dimensionColumns,
  type SearchPerformanceTableRow,
} from "./SearchPerformanceColumns";
import type { DetailSelection } from "./searchPerformanceQueries";
import {
  ErrorStrip,
  Footer,
  GhostRows,
  Message,
  nextSort,
  OpenPager,
  sortRows,
} from "./tableParts";

export type TableQuery = UseQueryResult<
  Awaited<ReturnType<typeof getSearchPerformanceTable>>
>;

const NOUN = {
  query: { one: "consulta", many: "consultas" },
  page: { one: "página", many: "páginas" },
};

function dimensionValue(row: SearchPerformanceTableRow, field: string) {
  if (field === "change")
    return row.prevClicks === null ? null : row.clicks - row.prevClicks;
  if (field === "impressions") return row.impressions;
  if (field === "ctr") return row.ctr;
  if (field === "position") return row.position;
  return row.clicks;
}

/** One page of the Queries or Pages table, paged by the server. */
export function DimensionTable({
  dimension,
  showPosition,
  query,
  page,
  pageSize,
  onPage,
  onPageSize,
  filtered,
  onClearFilters,
  current,
  onOpen,
}: {
  dimension: "query" | "page";
  showPosition: boolean;
  query: TableQuery;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
  filtered: boolean;
  onClearFilters: () => void;
  current: DetailSelection | null;
  onOpen: (selection: DetailSelection) => void;
}) {
  const [sort, setSort] = useState<GridSort>({ field: "clicks", dir: "desc" });
  const columns = useMemo(
    () => dimensionColumns(dimension, showPosition),
    [dimension, showPosition],
  );
  const data = query.data?.connected ? query.data : null;
  const rows = useMemo(
    () => (data ? sortRows(data.rows, sort, dimensionValue) : []),
    [data, sort],
  );
  const noun = NOUN[dimension];

  const error = query.isError ? (
    <ErrorStrip
      error={query.error}
      retrying={query.isFetching}
      onRetry={() => void query.refetch()}
    />
  ) : null;

  if (query.isPending) {
    return (
      <>
        <div className="o-load-line sp-load-line" role="status">
          <Spinner />
          <span>Cargando {noun.many} desde Search Console</span>
        </div>
        <GhostRows cols={showPosition ? 5 : 4} />
      </>
    );
  }
  // The grant died after the report loaded: the page shows the connect
  // state on its next load.
  if (query.data && !query.data.connected) return null;
  if (!data) return <div className="sp-error-only">{error}</div>;

  const isPastEnd = page > 1 && rows.length === 0 && !query.isPlaceholderData;
  if (rows.length === 0) {
    return (
      <>
        {error}
        {isPastEnd ? (
          <Message
            icon={MagnifyingGlassMinusIcon}
            title="Esta página está más allá del final"
            actions={
              <button
                type="button"
                className="o-btn o-btn-secondary o-sm"
                onClick={() => onPage(1)}
              >
                Ir a la primera página
              </button>
            }
          />
        ) : filtered ? (
          <Message
            icon={MagnifyingGlassMinusIcon}
            title={`No hay ${noun.many} que coincidan con estos filtros`}
            actions={
              <button
                type="button"
                className="o-btn o-btn-secondary o-sm"
                onClick={onClearFilters}
              >
                Borrar filtros
              </button>
            }
          />
        ) : (
          <Message
            icon={MagnifyingGlassMinusIcon}
            title={`No hay ${noun.many} para estas fechas`}
          >
            Los datos de Search Console pueden tardar unos días en aparecer en
            un sitio nuevo.
          </Message>
        )}
      </>
    );
  }

  const start = (page - 1) * pageSize + 1;
  // Search Console pages rows by clicks; another sort only reorders this page.
  const resorted =
    (page > 1 || data.hasNextPage) &&
    !(sort.field === "clicks" && sort.dir === "desc");
  const end = start + rows.length - 1;
  return (
    <>
      {error}
      <DataGrid
        label={dimension === "query" ? "Consultas" : "Páginas"}
        columns={columns}
        rows={rows}
        getRowId={(row) => row.key}
        sort={sort}
        onSort={(field) =>
          setSort((currentSort) => nextSort(currentSort, field))
        }
        currentRowId={current?.dimension === dimension ? current.key : null}
        onRowOpen={(row) => onOpen({ dimension, key: row.key })}
      />
      <Footer
        range={`${
          data.totalCount === null
            ? `${fmtInt(start)}–${fmtInt(end)} ${noun.many}`
            : data.totalCount > rows.length
              ? `${fmtInt(start)}–${fmtInt(end)} de ${fmtInt(data.totalCount)} ${noun.many}`
              : `${fmtInt(data.totalCount)} ${data.totalCount === 1 ? noun.one : noun.many}`
        }${resorted ? " · ordenadas dentro de esta página" : ""}`}
        pageSize={pageSize}
        onPageSize={onPageSize}
        showSizes={page > 1 || data.hasNextPage}
        pager={
          <OpenPager page={page} hasNext={data.hasNextPage} onPage={onPage} />
        }
        busy={query.isFetching}
      />
    </>
  );
}
