import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, FileText, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import {
  DataTable,
  useDataTable,
  useSelectionAnchor,
} from "@/client/components/table/DataTable";
import {
  TableBulkActionBar,
  TableBulkActionButton,
} from "@/client/components/table/TableBulkActionBar";
import { TablePagination } from "@/client/components/table/TablePagination";
import { Button } from "@/client/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/client/components/ui/select";
import {
  buildDimensionColumns,
  buildStrikingColumns,
  type Report,
  type SearchPerformanceTableRow,
} from "@/client/features/search-performance/SearchPerformanceColumns";
import { normalizeExportValue, type CsvValue } from "@/client/lib/csv";
import { exportRows } from "@/client/lib/exportRows";
import { captureClientEvent } from "@/client/lib/posthog";
import {
  SEARCH_PERFORMANCE_PAGE_SIZES,
  type SearchPerformanceTableDimension,
} from "@/types/schemas/search-performance";
import { saveKeywords } from "@/serverFunctions/keywords";
import { TrackRankingsMenu } from "./TrackRankingsMenu";
import { WeeklyReviewDraft } from "./WeeklyReviewDraft";

export type ExportTarget = "csv" | "sheets";

type ExportTable = { filename: string; headers: string[]; rows: CsvValue[][] };

function strikingExportTable(report: Report): ExportTable {
  const stamp = `${report.range.startDate}-to-${report.range.endDate}`;
  return {
    filename: `search-performance-striking-distance-${stamp}`,
    headers: ["Consulta", "Página", "Impresiones", "Clics", "Posición"],
    rows: report.strikingDistance.map((row) => [
      row.query,
      row.page,
      row.impressions,
      row.clicks,
      row.position,
    ]),
  };
}

type ExportRow = Omit<SearchPerformanceTableRow, "prevClicks">;

function dimensionExportTable(
  dimension: SearchPerformanceTableDimension,
  rows: ExportRow[],
  stamp: string,
  showPosition: boolean,
): ExportTable {
  const isPage = dimension === "page";
  return {
    filename: `search-performance-${isPage ? "pages" : "queries"}-${stamp}`,
    headers: [
      isPage ? "Página" : "Consulta",
      "Clics",
      "Impresiones",
      "CTR (%)",
      ...(showPosition ? ["Posición"] : []),
    ],
    rows: rows.map((row) => [
      row.key,
      row.clicks,
      row.impressions,
      // CTR is a 0-1 ratio; exports keep two decimals, which would turn 0.0234
      // into 0.02. As a percentage the same precision reads 2.34.
      Math.round(row.ctr * 10_000) / 100,
      ...(showPosition ? [row.position] : []),
    ]),
  };
}

function runExport(table: ExportTable, target: ExportTarget): Promise<void> {
  return exportRows({
    format: target,
    feature: "search_performance",
    ...table,
  });
}

export function exportStriking(
  report: Report,
  target: ExportTarget,
): Promise<void> {
  return runExport(strikingExportTable(report), target);
}

/** Export the full queries/pages dataset (fetched separately, not the visible
 *  page) so pagination never truncates a download. */
export function exportDimensionRows(
  dimension: SearchPerformanceTableDimension,
  rows: ExportRow[],
  range: Report["range"],
  target: ExportTarget,
  showPosition: boolean,
): Promise<void> {
  const stamp = `${range.startDate}-to-${range.endDate}`;
  return runExport(
    dimensionExportTable(dimension, rows, stamp, showPosition),
    target,
  );
}

export function DimensionTable({
  rows,
  keyLabel,
  showPosition,
  isFiltered,
  isPastEnd,
  onClearFilters,
  onFirstPage,
  selectedKey,
  onSelect,
}: {
  rows: SearchPerformanceTableRow[];
  keyLabel: string;
  showPosition: boolean;
  isFiltered: boolean;
  isPastEnd: boolean;
  onClearFilters: () => void;
  onFirstPage: () => void;
  /** The row whose details are open. */
  selectedKey: string | null;
  onSelect: (key: string) => void;
}) {
  const columns = useMemo(
    () => buildDimensionColumns(keyLabel, showPosition),
    [keyLabel, showPosition],
  );
  const table = useDataTable({
    data: rows,
    columns,
    withSorting: true,
    getRowId: (row) => row.key,
    initialState: { sorting: [{ id: "clicks", desc: true }] },
  });
  return (
    <DataTable
      table={table}
      onRowClick={(row) => onSelect(row.original.key)}
      activeRowId={selectedKey ?? undefined}
      isFiltered={isFiltered && !isPastEnd}
      onClearFilters={onClearFilters}
      empty={
        isPastEnd
          ? {
              title: "No hay filas en esta página",
              description:
                "Esta página está más allá del final de los resultados.",
              action: (
                <Button variant="outline" size="sm" onClick={onFirstPage}>
                  Ir a la primera página
                </Button>
              ),
            }
          : {
              title: "Aún no hay datos de Search Console",
              description:
                "Los datos de Search Console pueden tardar unos días en aparecer.",
            }
      }
    />
  );
}

/** Saves Search Console queries to the project's saved keywords. */
export function useSaveQueriesAsKeywords(
  projectId: string,
  onSaved?: () => void,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (keywords: string[]) =>
      saveKeywords({ data: { projectId, keywords } }),
    onSuccess: (_result, keywords) => {
      captureClientEvent("keyword:save", {
        source_feature: "search_performance",
        keyword_count: keywords.length,
      });
      void queryClient.invalidateQueries({
        queryKey: ["savedKeywords", projectId],
      });
      toast.success(
        `${keywords.length} ${keywords.length === 1 ? "palabra clave guardada" : "palabras clave guardadas"}`,
      );
      onSaved?.();
    },
  });
}

const compactSortOptions = [
  { value: "impressions:desc", label: "Más impresiones" },
  { value: "impressions:asc", label: "Menos impresiones" },
  { value: "clicks:desc", label: "Más clics" },
  { value: "clicks:asc", label: "Menos clics" },
  { value: "position:asc", label: "Posición más alta" },
  { value: "position:desc", label: "Posición más baja" },
];

export function StrikingDistanceTable({
  projectId,
  rows,
  range,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  isFiltered,
  onClearFilters,
}: {
  projectId: string;
  rows: Report["strikingDistance"];
  range: Report["range"];
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  isFiltered: boolean;
  onClearFilters: () => void;
}) {
  const anchorRef = useSelectionAnchor();
  const [rowSelection, setRowSelection] = useState({});
  const [draftRows, setDraftRows] = useState<Report["strikingDistance"] | null>(
    null,
  );
  const columns = useMemo(() => buildStrikingColumns(anchorRef), [anchorRef]);
  const table = useDataTable({
    data: rows,
    columns,
    withSorting: true,
    withPagination: true,
    enableRowSelection: true,
    state: { rowSelection, pagination: { pageIndex: page - 1, pageSize } },
    onRowSelectionChange: setRowSelection,
    // The server collapses each query to its top page, so queries are unique.
    getRowId: (row) => row.query,
    initialState: {
      sorting: [{ id: "impressions", desc: true }],
    },
  });
  const isPastEnd = page > 1 && table.getRowModel().rows.length === 0;

  const selectedRows = table
    .getSelectedRowModel()
    .rows.map((row) => row.original);
  const selectedQueries = selectedRows.map((row) => row.query);
  const [sort] = table.getState().sorting;

  const copyKeywords = async () => {
    try {
      // Sanitize against spreadsheet formula injection: GSC query strings are
      // untrusted and may begin with =, +, -, @, etc. See @/client/lib/csv.
      const text = selectedQueries
        .map((query) => normalizeExportValue(query))
        .join("\n");
      await navigator.clipboard.writeText(text);
      toast.success(
        `${selectedQueries.length} ${selectedQueries.length === 1 ? "palabra clave copiada" : "palabras clave copiadas"}`,
      );
    } catch {
      toast.error("No se ha podido copiar al portapapeles");
    }
  };

  const save = useSaveQueriesAsKeywords(projectId, () => setRowSelection({}));

  return (
    <>
      <div className="@container p-4">
        <p className="mb-3 text-sm text-muted-foreground">
          Consultas en las posiciones 5 a 20. Mejora la página indicada para
          subirlas a los primeros resultados.
        </p>
        {rows.length ? (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <p className="basis-full text-sm text-muted-foreground">
              Selecciona consultas para guardarlas como palabras clave, seguir
              sus posiciones o preparar una revisión SEO.
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!selectedRows.length}
              onClick={() => setDraftRows(selectedRows)}
            >
              <FileText data-icon="inline-start" />
              Preparar revisión SEO semanal
            </Button>
            <div className="@3xl:hidden">
              <Select
                items={compactSortOptions}
                value={sort ? `${sort.id}:${sort.desc ? "desc" : "asc"}` : null}
                onValueChange={(value) => {
                  if (value) {
                    const [id, direction] = value.split(":");
                    table.setSorting([{ id, desc: direction === "desc" }]);
                  }
                }}
              >
                <SelectTrigger size="sm" aria-label="Ordenar consultas">
                  <SelectValue placeholder="Ordenar consultas" />
                </SelectTrigger>
                <SelectContent>
                  {compactSortOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        ) : null}
        <DataTable
          table={table}
          isFiltered={isFiltered && !isPastEnd}
          onClearFilters={onClearFilters}
          empty={
            isPastEnd
              ? {
                  title: "No hay filas en esta página",
                  description:
                    "Esta página está más allá del final de los resultados.",
                  action: (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onPageChange(1)}
                    >
                      Ir a la primera página
                    </Button>
                  ),
                }
              : {
                  title: "No hay consultas al alcance",
                  description:
                    "Aquí aparecerán las consultas en las posiciones 5 a 20.",
                }
          }
        />
      </div>
      {!isPastEnd && rows.length > 0 && (
        <TablePagination
          page={page}
          pageSize={pageSize}
          pageSizes={SEARCH_PERFORMANCE_PAGE_SIZES}
          totalCount={rows.length}
          hasNextPage={table.getCanNextPage()}
          isLoading={false}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
        />
      )}
      <TableBulkActionBar
        selectedCount={selectedQueries.length}
        selectedLabel={
          selectedQueries.length === 1
            ? "consulta seleccionada"
            : "consultas seleccionadas"
        }
        onClear={() => setRowSelection({})}
        actions={
          <div className="flex flex-wrap items-center gap-1 px-1.5">
            <TableBulkActionButton
              icon={<Copy className="size-3.5" />}
              onClick={() => void copyKeywords()}
            >
              Copiar palabras clave
            </TableBulkActionButton>
            <TableBulkActionButton
              icon={
                save.isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Save className="size-3.5" />
                )
              }
              onClick={() => save.mutate(selectedQueries)}
              disabled={save.isPending}
            >
              Guardar como palabras clave
            </TableBulkActionButton>
            <TrackRankingsMenu
              projectId={projectId}
              queries={selectedQueries}
              onAdded={() => setRowSelection({})}
            />
          </div>
        }
      />
      {draftRows ? (
        <WeeklyReviewDraft
          projectId={projectId}
          range={range}
          rows={draftRows}
          onClose={() => setDraftRows(null)}
        />
      ) : null}
    </>
  );
}
