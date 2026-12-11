import { useMemo, useState } from "react";
import { MagnifyingGlassMinusIcon, TargetIcon } from "@phosphor-icons/react";
import {
  DataGrid,
  fmtInt,
  Pager,
  type GridSort,
} from "@/client/components/optic";
import { SEARCH_PERFORMANCE_PAGE_SIZES } from "@/types/schemas/search-performance";
import {
  opportunityColumns,
  type OpportunityRow,
} from "./SearchPerformanceColumns";
import type { DetailSelection } from "./searchPerformanceQueries";
import { Footer, Message, nextSort, sortRows } from "./tableParts";

function opportunityValue(row: OpportunityRow, field: string) {
  if (field === "clicks") return row.clicks;
  if (field === "position") return row.position;
  return row.impressions;
}

/** Queries one push from the top results, ready to save or track. */
export function Opportunities({
  rows,
  page,
  pageSize,
  onPage,
  onPageSize,
  filtered,
  onClearFilters,
  selected,
  onSelectedChange,
  current,
  onOpen,
}: {
  rows: OpportunityRow[];
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
  filtered: boolean;
  onClearFilters: () => void;
  selected: Set<string>;
  onSelectedChange: (next: Set<string>) => void;
  current: DetailSelection | null;
  onOpen: (selection: DetailSelection) => void;
}) {
  const [sort, setSort] = useState<GridSort>({
    field: "impressions",
    dir: "desc",
  });
  const columns = useMemo(() => opportunityColumns(), []);
  const sorted = useMemo(
    () => sortRows(rows, sort, opportunityValue),
    [rows, sort],
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const start = (page - 1) * pageSize;
  const pageRows = sorted.slice(start, start + pageSize);

  if (rows.length === 0) {
    return filtered ? (
      <Message
        icon={MagnifyingGlassMinusIcon}
        title="Ninguna oportunidad coincide con estos filtros"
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
      <Message icon={TargetIcon} title="No hay oportunidades en estas fechas">
        Las oportunidades son consultas cuya mejor página está entre la posición
        5 y la 20, donde una página mejor podría llegar a los primeros
        resultados. Aparecerán aquí cuando Search Console registre alguna.
      </Message>
    );
  }
  if (pageRows.length === 0) {
    return (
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
    );
  }

  return (
    <>
      <p className="sp-tab-note">
        Consultas en las que tu mejor página está entre la posición 5 y la 20.
      </p>
      <DataGrid
        label="Oportunidades"
        columns={columns}
        rows={pageRows}
        getRowId={(row) => row.query}
        sort={sort}
        onSort={(field) => {
          setSort((currentSort) => nextSort(currentSort, field));
          onPage(1);
        }}
        selection={{ selected, onChange: onSelectedChange }}
        currentRowId={current?.dimension === "query" ? current.key : null}
        onRowOpen={(row) => onOpen({ dimension: "query", key: row.query })}
      />
      <Footer
        range={
          pageCount > 1
            ? `${fmtInt(start + 1)}–${fmtInt(start + pageRows.length)} de ${fmtInt(rows.length)} oportunidades`
            : `${fmtInt(rows.length)} ${rows.length === 1 ? "oportunidad" : "oportunidades"}`
        }
        pageSize={pageSize}
        onPageSize={onPageSize}
        showSizes={rows.length > SEARCH_PERFORMANCE_PAGE_SIZES[0]}
        pager={<Pager page={page} pageCount={pageCount} onPage={onPage} />}
        busy={false}
      />
    </>
  );
}
