import { ExternalPage } from "./siteTabParts";
import type { ColumnDef } from "@tanstack/react-table";
import { SortableHeader } from "@/client/components/table/SortableHeader";
import type { ComponentProps } from "react";
import { DashboardDataTable } from "./DashboardDataTable";

type Keyword = {
  query: string;
  queries?: string[];
  page?: string;
  clicks: number;
  impressions: number;
  position: number;
};
const columns: ColumnDef<Keyword>[] = [
  {
    accessorKey: "query",
    header: ({ column }) => (
      <SortableHeader column={column} label="Palabra clave" />
    ),
    filterFn: (row, _, value: string) =>
      (row.original.queries ?? [row.original.query]).some((query) =>
        query.toLowerCase().includes(value.toLowerCase()),
      ),
    cell: ({ row }) => {
      const { query, queries } = row.original;
      if (!queries || queries.length === 1) return query;
      return (
        <details className="min-w-36">
          <summary className="cursor-pointer font-medium">
            {queries.length} consultas
          </summary>
          <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
            {queries.map((keyword) => (
              <li key={keyword}>{keyword}</li>
            ))}
          </ul>
        </details>
      );
    },
  },
  ...(["impressions", "clicks", "position"] as const).map(
    (id) =>
      ({
        accessorKey: id,
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label={
              id === "position"
                ? "Posición media"
                : id === "clicks"
                  ? "Clics"
                  : "Impresiones"
            }
            align="right"
          />
        ),
        cell: ({ getValue }) =>
          id === "position"
            ? Number(getValue()).toFixed(1)
            : Number(getValue()).toLocaleString(),
        filterFn: "inNumberRange",
        meta: {
          headerClassName: "text-right",
          cellClassName: "text-right tabular-nums",
        },
      }) satisfies ColumnDef<Keyword>,
  ),
];
export function DashboardKeywordTable({
  rows,
  showPages = false,
  groupByPage = false,
  sortBy = "impressions",
  ...tableProps
}: {
  rows: Keyword[];
  showPages?: boolean;
  groupByPage?: boolean;
  sortBy?: "impressions" | "clicks";
} & Pick<
  ComponentProps<typeof DashboardDataTable>,
  "tabs" | "resetKey" | "isLoading" | "error" | "empty"
>) {
  const pageColumn: ColumnDef<Keyword> = {
    accessorKey: "page",
    header: "Página",
    filterFn: "includesString",
    cell: ({ row }) => <ExternalPage url={row.original.page ?? null} />,
  };
  return (
    <DashboardDataTable
      {...tableProps}
      rows={rows}
      columns={
        groupByPage
          ? [
              pageColumn,
              { ...columns[0], header: "Consultas" },
              ...columns.slice(1),
            ]
          : showPages
            ? [columns[0], pageColumn, ...columns.slice(1)]
            : columns
      }
      initialSorting={[{ id: sortBy, desc: true }]}
      filters={[
        { id: "query", label: "Palabra clave", kind: "text" },
        ...(showPages
          ? [{ id: "page", label: "Página", kind: "text" as const }]
          : []),
        { id: "impressions", label: "Impresiones", kind: "number" },
        { id: "clicks", label: "Clics", kind: "number" },
        { id: "position", label: "Posición media", kind: "number" },
      ]}
    />
  );
}
