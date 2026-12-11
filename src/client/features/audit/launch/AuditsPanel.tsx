import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import type { UseQueryResult } from "@tanstack/react-query";
import {
  ArrowClockwiseIcon,
  CaretRightIcon,
  FileMagnifyingGlassIcon,
  GaugeIcon,
  LinkBreakIcon,
  ScanIcon,
  TextTIcon,
  TrashIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import {
  ConfirmAction,
  DataGrid,
  fmtInt,
  type GridColumn,
  PanelHead,
  SectionMessage,
  Spinner,
} from "@/client/components/optic";
import type { getAuditHistory } from "@/serverFunctions/audit";
import { AuditStatus } from "@/shared/audit-status";
import {
  extractHostname,
  extractPathname,
  formatStartedAt,
} from "@/client/features/audit/shared";
import { AuditStatusLabel, errorText } from "@/client/features/audit/display";

type AuditHistory = Awaited<ReturnType<typeof getAuditHistory>>;
type AuditRow = AuditHistory[number];

/** Past and running audits of this project, newest first. */
export function AuditsPanel({
  projectId,
  historyQuery,
  onDelete,
}: {
  projectId: string;
  historyQuery: UseQueryResult<AuditHistory>;
  onDelete: (auditId: string) => void;
}) {
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState<AuditRow | null>(null);

  if (historyQuery.isError) {
    return (
      <section className="o-panel o-thick o-cast">
        <SectionMessage
          icon={WarningIcon}
          tone="bad"
          title="No se han podido cargar tus auditorías"
          actions={
            <button
              type="button"
              className="o-btn o-btn-secondary o-sm"
              disabled={historyQuery.isFetching}
              onClick={() => void historyQuery.refetch()}
            >
              {historyQuery.isFetching ? (
                <Spinner size="xs" />
              ) : (
                <ArrowClockwiseIcon aria-hidden />
              )}
              Reintentar
            </button>
          }
        >
          {errorText(
            historyQuery.error,
            "Algo ha fallado. Vuelve a intentarlo en un momento.",
          )}
        </SectionMessage>
      </section>
    );
  }

  // Loading is the table itself with ghost rows (DataGrid `loading`).
  const loading = historyQuery.isPending;
  const audits = historyQuery.data ?? [];
  if (!loading && audits.length === 0) return <FirstAudit />;

  const columns: GridColumn<AuditRow>[] = [
    {
      id: "site",
      header: "Sitio",
      // Small enough that Site, Status and the row actions fit at 390px.
      width: "minmax(140px, 1fr)",
      cell: (audit) => {
        const path = extractPathname(audit.startUrl);
        return (
          <span className="o-site" title={audit.startUrl}>
            <b>{extractHostname(audit.startUrl)}</b>
            {path && path !== "/" ? <span>{path}</span> : null}
          </span>
        );
      },
    },
    {
      id: "status",
      header: "Estado",
      width: "120px",
      cell: (audit) => <AuditStatusLabel status={audit.status} />,
    },
    {
      id: "pages",
      header: "Páginas",
      width: "112px",
      align: "end",
      hideBelow: 460,
      cell: (audit) =>
        audit.status === AuditStatus.Running ? (
          <span className="o-tnum">
            {fmtInt(audit.pagesCrawled)}
            <span className="o-of"> / {fmtInt(audit.pagesTotal)}</span>
          </span>
        ) : (
          fmtInt(audit.pagesTotal || audit.pagesCrawled)
        ),
    },
    {
      id: "lighthouse",
      header: "Lighthouse",
      help: "Si la auditoría ejecutó comprobaciones de Lighthouse",
      width: "112px",
      hideBelow: 640,
      cell: (audit) => <YesNo value={audit.ranLighthouse} />,
    },
    {
      id: "javascript",
      header: "Renderizar JavaScript",
      help: "Si la auditoría cargó las páginas en un navegador para ejecutar su JavaScript",
      width: "148px",
      hideBelow: 720,
      cell: (audit) => <YesNo value={audit.renderedJavaScript} />,
    },
    {
      id: "started",
      header: "Inicio",
      width: "156px",
      align: "end",
      hideBelow: 520,
      cell: (audit) => (
        <span className="o-muted-cell o-tnum">
          {formatStartedAt(audit.startedAt)}
        </span>
      ),
    },
  ];

  return (
    <section
      className="o-panel o-results o-thick o-cast"
      aria-labelledby="audits-title"
    >
      <PanelHead
        id="audits-title"
        title="Auditorías"
        count={loading ? undefined : fmtInt(audits.length)}
      />
      <DataGrid
        label="Auditorías"
        columns={columns}
        rows={audits}
        getRowId={(audit) => audit.id}
        loading={loading}
        onRowOpen={(audit) =>
          void navigate({
            to: "/p/$projectId/audit",
            params: { projectId },
            search: { auditId: audit.id, tab: "issues" },
          })
        }
        actionsWidth="76px"
        rowActions={(audit) => (
          <>
            <button
              type="button"
              className="o-btn o-btn-quiet o-sm o-icon-btn"
              aria-label={`Eliminar la auditoría de ${extractHostname(audit.startUrl)}`}
              title="Eliminar auditoría"
              onClick={() => setDeleting(audit)}
            >
              <TrashIcon aria-hidden />
            </button>
            {/* Rows open the audit, so they show it like the tracker lists. */}
            <CaretRightIcon className="o-row-chev" aria-hidden />
          </>
        )}
      />
      <DeleteDialog
        audit={deleting}
        onClose={() => setDeleting(null)}
        onConfirm={(audit) => {
          onDelete(audit.id);
          setDeleting(null);
        }}
      />
    </section>
  );
}

function DeleteDialog({
  audit,
  onClose,
  onConfirm,
}: {
  audit: AuditRow | null;
  onClose: () => void;
  onConfirm: (audit: AuditRow) => void;
}) {
  if (!audit) return null;
  return (
    <ConfirmAction
      title="¿Eliminar esta auditoría?"
      confirmLabel="Eliminar auditoría"
      onClose={onClose}
      onConfirm={() => onConfirm(audit)}
    >
      {audit.status === AuditStatus.Running
        ? `La auditoría de ${extractHostname(audit.startUrl)} se detendrá y se eliminará lo que haya encontrado hasta ahora.`
        : `El informe de ${extractHostname(audit.startUrl)} del ${formatStartedAt(audit.startedAt)} se eliminará para siempre.`}
    </ConfirmAction>
  );
}

const CHECKS = [
  {
    icon: LinkBreakIcon,
    title: "Páginas y enlaces rotos",
    text: "Páginas de error, enlaces internos rotos y cadenas y bucles de redirecciones.",
  },
  {
    icon: TextTIcon,
    title: "Títulos y descripciones",
    text: "Ausentes, duplicados, demasiado largos o cortos, página a página.",
  },
  {
    icon: FileMagnifyingGlassIcon,
    title: "Indexación",
    text: "Páginas noindex, conflictos de canonical, páginas huérfanas y páginas muy profundas.",
  },
  {
    icon: ScanIcon,
    title: "Contenido",
    text: "Páginas con poco contenido o duplicadas, orden de encabezados e imágenes sin texto alternativo.",
  },
  {
    icon: GaugeIcon,
    title: "Velocidad",
    text: "Respuestas lentas y puntuaciones de Lighthouse si las activas.",
  },
];

/** Before the first audit: what one finds. The bar above is the action. */
function FirstAudit() {
  return (
    <section
      className="o-panel o-thick o-cast o-first"
      aria-labelledby="first-title"
    >
      <div className="o-sub-head">
        <h2 className="o-sub-title" id="first-title">
          Qué comprueba una auditoría
        </h2>
      </div>
      <ul className="o-checks">
        {CHECKS.map((check) => (
          <li key={check.title}>
            <check.icon aria-hidden />
            <b>{check.title}</b>
            <span>{check.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function YesNo({ value }: { value: boolean }) {
  return value ? "Sí" : <span className="o-muted-cell">No</span>;
}
