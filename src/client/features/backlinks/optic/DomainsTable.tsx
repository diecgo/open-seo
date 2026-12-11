import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import {
  DataGrid,
  fmtInt,
  type GridColumn,
  type GridSort,
  Favicon,
} from "@/client/components/optic";
import type { ReferringDomainRow } from "../backlinksPageTypes";
import { Authority, Count, SeenDate, SpamScore } from "./cells";
import { AUTHORITY_HELP, OpenLink, SPAM_HELP } from "./shared";

function siteUrl(domain: string) {
  return /^https?:\/\//.test(domain) ? domain : `https://${domain}`;
}

/** Referring domains: every site that links here, one row each. */
export function DomainsTable({
  rows,
  sort,
  onSort,
  onLookUp,
}: {
  rows: ReferringDomainRow[];
  sort: GridSort;
  onSort: (field: string) => void;
  onLookUp: (domain: string) => void;
}) {
  const columns: GridColumn<ReferringDomainRow>[] = [
    {
      id: "domain",
      header: "Dominio",
      width: "minmax(140px, 2fr)",
      sortable: true,
      cell: (row) =>
        row.domain ? (
          <span className="bl-src">
            <Favicon domain={row.domain} />
            <span className="bl-src-text" title={row.domain}>
              <b>{row.domain}</b>
            </span>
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
      id: "referringPages",
      header: "Páginas que enlazan",
      width: "124px",
      align: "end",
      sortable: true,
      hideBelow: 820,
      cell: (row) => <Count value={row.referringPages} />,
    },
    {
      id: "rank",
      header: "Autoridad del dominio",
      help: `Autoridad de este sitio. ${AUTHORITY_HELP}`,
      width: "136px",
      align: "end",
      sortable: true,
      hideBelow: 480,
      cell: (row) => (
        <Authority value={row.rank} label="Autoridad del dominio" />
      ),
    },
    {
      id: "spamScore",
      header: "Spam",
      help: `Puntuación de spam de los enlaces de este sitio, de 0 a 100. ${SPAM_HELP}`,
      width: "72px",
      align: "end",
      sortable: true,
      hideBelow: 520,
      cell: (row) => <SpamScore value={row.spamScore} />,
    },
    {
      id: "firstSeen",
      header: "Visto por primera vez",
      help: "Cuándo encontró el rastreador por primera vez un enlace de este sitio",
      width: "104px",
      align: "end",
      sortable: true,
      hideBelow: 640,
      cell: (row) => <SeenDate value={row.firstSeen} />,
    },
    {
      id: "brokenBacklinks",
      header: "Enlaces rotos",
      help: "Enlaces de este sitio que apuntan a páginas rotas de aquí",
      width: "116px",
      align: "end",
      sortable: true,
      hideBelow: 960,
      cell: (row) => (
        <Count
          value={row.brokenBacklinks}
          title={
            row.brokenPages
              ? `${fmtInt(row.brokenBacklinks)} enlaces rotos a ${fmtInt(row.brokenPages)} ${row.brokenPages === 1 ? "página rota" : "páginas rotas"}`
              : undefined
          }
        />
      ),
    },
  ];

  return (
    <DataGrid
      actionsWidth="72px"
      label="Dominios de referencia"
      columns={columns}
      rows={rows}
      getRowId={(row) => row.domain ?? ""}
      sort={sort}
      onSort={onSort}
      rowActions={(row) =>
        row.domain ? (
          <>
            <button
              type="button"
              className="o-btn o-btn-quiet o-sm o-icon-btn"
              aria-label={`Buscar enlaces a ${row.domain}`}
              title="Buscar los enlaces entrantes de este sitio en una pestaña nueva"
              tabIndex={-1}
              onClick={() => onLookUp(row.domain ?? "")}
            >
              <MagnifyingGlassIcon aria-hidden />
            </button>
            <OpenLink url={siteUrl(row.domain)} label={`Abrir ${row.domain}`} />
          </>
        ) : null
      }
    />
  );
}
