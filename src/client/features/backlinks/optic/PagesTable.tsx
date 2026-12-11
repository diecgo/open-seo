import { CopyIcon } from "@phosphor-icons/react";
import {
  copyLines,
  DataGrid,
  type GridColumn,
  type GridSort,
} from "@/client/components/optic";
import type { TopPageRow } from "../backlinksPageTypes";
import { Authority, Count, PageText } from "./cells";
import { AUTHORITY_HELP, OpenLink } from "./shared";

/** Top pages: the pages on the looked-up site that earn the most links. */
export function PagesTable({
  rows,
  targetHost,
  sort,
  onSort,
}: {
  rows: TopPageRow[];
  targetHost: string;
  sort: GridSort;
  onSort: (field: string) => void;
}) {
  const columns: GridColumn<TopPageRow>[] = [
    {
      id: "page",
      header: "Página",
      width: "minmax(160px, 3fr)",
      cell: (row) =>
        row.page ? (
          <span className="bl-page" title={row.page}>
            <PageText url={row.page} targetHost={targetHost} />
          </span>
        ) : (
          <span className="o-nil">–</span>
        ),
    },
    {
      id: "backlinks",
      header: "Enlaces entrantes",
      width: "108px",
      align: "end",
      sortable: true,
      cell: (row) => <Count value={row.backlinks} />,
    },
    {
      id: "referringDomains",
      header: "Dominios de referencia",
      width: "148px",
      align: "end",
      sortable: true,
      hideBelow: 480,
      cell: (row) => <Count value={row.referringDomains} />,
    },
    {
      id: "rank",
      header: "Autoridad de la página",
      help: `Autoridad de esta página. ${AUTHORITY_HELP}`,
      width: "136px",
      align: "end",
      sortable: true,
      hideBelow: 560,
      cell: (row) => (
        <Authority value={row.rank} label="Autoridad de la página" />
      ),
    },
    {
      id: "brokenBacklinks",
      header: "Enlaces rotos",
      help: "Enlaces que apuntan a esta página mientras está rota",
      width: "116px",
      align: "end",
      sortable: true,
      hideBelow: 720,
      cell: (row) => <Count value={row.brokenBacklinks} />,
    },
  ];

  return (
    <DataGrid
      actionsWidth="72px"
      label="Páginas principales"
      columns={columns}
      rows={rows}
      getRowId={(row) => row.page ?? ""}
      sort={sort}
      onSort={onSort}
      rowActions={(row) =>
        row.page ? (
          <>
            <button
              type="button"
              className="o-btn o-btn-quiet o-sm o-icon-btn"
              aria-label="Copiar URL"
              title="Copiar URL"
              tabIndex={-1}
              onClick={() =>
                void copyLines([row.page ?? ""], { one: "URL", many: "URLs" })
              }
            >
              <CopyIcon aria-hidden />
            </button>
            <OpenLink url={row.page} label="Abrir esta página" />
          </>
        ) : null
      }
    />
  );
}
