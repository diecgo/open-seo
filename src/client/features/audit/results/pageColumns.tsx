import { ArrowSquareOutIcon } from "@phosphor-icons/react";
import { fmtInt, type GridColumn } from "@/client/components/optic";
import type { PageRow } from "@/client/features/audit/results/AuditResultsTableFilterLogic";
import { displayPath } from "@/client/features/audit/results/issueData";
import {
  fmtMs,
  HttpCode,
  SeverityTally,
} from "@/client/features/audit/display";
import type { IssueSeverity } from "@/shared/audit-issues";

function isRedirect(row: PageRow) {
  return (
    row.statusCode !== null && row.statusCode >= 300 && row.statusCode < 400
  );
}

/** Redirects and failed fetches have no content, so zero counts mean nothing. */
function hasAnalyzedContent(row: PageRow) {
  return row.fetchClass === "ok" && !isRedirect(row);
}

/** The pages table's columns. Issues shows once the audit's issues are loaded. */
export function pageColumns(
  canonicalHost: string,
  issueCounts: Map<string, Record<IssueSeverity, number>> | null,
): GridColumn<PageRow>[] {
  return [
    {
      id: "url",
      header: "Página",
      width: "minmax(140px, 1.1fr)",
      sortable: true,
      cell: (row) => (
        <a
          className="o-cell-link"
          href={row.url}
          target="_blank"
          rel="noopener noreferrer"
          title={row.url}
          onClick={(event) => event.stopPropagation()}
        >
          <span>{displayPath(row.url, canonicalHost)}</span>
          <ArrowSquareOutIcon aria-hidden />
        </a>
      ),
    },
    {
      id: "statusCode",
      header: "Estado",
      width: "84px",
      sortable: true,
      cell: (row) => (
        <HttpCode code={row.statusCode} failed={row.fetchClass === "error"} />
      ),
    },
    {
      id: "title",
      header: "Título",
      width: "minmax(180px, 1.4fr)",
      sortable: true,
      hideBelow: 560,
      cell: (row) => {
        if (isRedirect(row)) {
          return (
            <span className="o-muted-cell">
              →{" "}
              {row.redirectUrl
                ? displayPath(row.redirectUrl, canonicalHost)
                : "redirección"}
            </span>
          );
        }
        if (row.title) return <span title={row.title}>{row.title}</span>;
        // Red only when flagged: a 200 that isn't HTML has no title.
        return row.missingTitle ? (
          <span className="o-missing">Ausente</span>
        ) : (
          <span className="o-nil">–</span>
        );
      },
    },
    ...(issueCounts
      ? [
          {
            id: "issues",
            header: "Problemas",
            help: "Problemas de esta página, por gravedad",
            width: "132px",
            cell: (row: PageRow) => {
              const counts = issueCounts.get(row.url);
              return counts ? (
                <SeverityTally counts={counts} />
              ) : (
                <span className="o-nil">–</span>
              );
            },
          },
        ]
      : []),
    {
      id: "h1Count",
      header: "H1",
      help: "Encabezados H1 de la página",
      width: "64px",
      align: "end",
      sortable: true,
      hideBelow: 1200,
      cell: (row) =>
        hasAnalyzedContent(row) ? (
          fmtInt(row.h1Count)
        ) : (
          <span className="o-nil">–</span>
        ),
    },
    {
      id: "wordCount",
      header: "Palabras",
      width: "84px",
      align: "end",
      sortable: true,
      hideBelow: 600,
      cell: (row) =>
        hasAnalyzedContent(row) ? (
          fmtInt(row.wordCount)
        ) : (
          <span className="o-nil">–</span>
        ),
    },
    {
      id: "images",
      header: "Imágenes",
      help: "Imágenes de la página; en ámbar, cuántas no tienen texto alternativo",
      width: "96px",
      align: "end",
      sortable: true,
      hideBelow: 960,
      cell: (row) => {
        if (!hasAnalyzedContent(row)) return <span className="o-nil">–</span>;
        return row.imagesMissingAlt > 0 ? (
          <span
            className="o-warn-text"
            title={`${row.imagesMissingAlt} de ${row.imagesTotal} imágenes no tienen texto alternativo`}
          >
            {fmtInt(row.imagesMissingAlt)}
            <span className="o-of"> / {fmtInt(row.imagesTotal)}</span>
          </span>
        ) : (
          fmtInt(row.imagesTotal)
        );
      },
    },
    {
      id: "responseTimeMs",
      header: "Respuesta",
      help: "Cuánto tardó el servidor en responder",
      width: "96px",
      align: "end",
      sortable: true,
      hideBelow: 680,
      cell: (row) =>
        row.responseTimeMs ? (
          fmtMs(row.responseTimeMs)
        ) : (
          <span className="o-nil">–</span>
        ),
    },
  ];
}
