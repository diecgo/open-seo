import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  WarningIcon,
  CheckCircleIcon,
  GlobeIcon,
  ScanIcon,
} from "@phosphor-icons/react";
import { AuditStatus } from "@/shared/audit-status";
import { AUDIT_ISSUE_TYPES } from "@/shared/audit-issues";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { cssVars, fmtInt, Spinner } from "@/client/components/optic";
import { startAudit } from "@/serverFunctions/audit";
import type { DashboardAuditSummary } from "@/server/features/dashboard/services/DashboardService";
import {
  DashPanel,
  formatDay,
  MetaParts,
  PanelError,
  PanelLink,
} from "./parts";

// Plain string-keyed view of the registry: issue types from the DB are not
// statically guaranteed to be registry keys.
const issueTitles: Record<string, string | undefined> = Object.fromEntries(
  Object.entries(AUDIT_ISSUE_TYPES).map(([key, value]) => [key, value.title]),
);

const SEVERITY = {
  critical: { label: "Crítico", color: "var(--o-bad)" },
  warning: { label: "Aviso", color: "var(--o-warn)" },
  info: { label: "Información", color: "var(--o-info)" },
} as const;

const icon = <GlobeIcon className="o-dash-src-ic" aria-hidden />;

/**
 * The latest site audit: its worst issues and how many pages each touches,
 * live progress while a scan runs, or the button that starts the first one.
 */
export function SiteHealthPanel({
  projectId,
  domain,
  audit,
  error,
  retrying,
  onRetry,
}: {
  projectId: string;
  domain: string | null;
  audit: DashboardAuditSummary | null;
  /** The overview failed to load; shown in place of the audit. */
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
}) {
  const queryClient = useQueryClient();
  const scan = useMutation({
    mutationFn: () =>
      startAudit({
        data: {
          projectId,
          startUrl: `https://${domain}`,
          maxPages: 50,
          renderJavaScript: true,
        },
      }),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: ["dashboardOverview", projectId],
      }),
    meta: { errorToast: false },
  });

  if (error && !audit)
    return (
      <DashPanel id="health" title="Salud del sitio" icon={icon}>
        <PanelError
          title="No se ha podido cargar la salud del sitio"
          error={error}
          icon={WarningIcon}
          retrying={retrying}
          onRetry={onRetry}
        />
      </DashPanel>
    );

  if (!audit)
    return (
      <DashPanel id="health" title="Salud del sitio" icon={icon}>
        <div className="o-msg o-dash-fill">
          <span className="o-ic">
            <ScanIcon aria-hidden />
          </span>
          <h3>Descubre qué está frenando tu sitio web</h3>
          <p>
            Analiza hasta 50 páginas en busca de enlaces rotos, títulos ausentes
            y páginas que Google no puede indexar.
          </p>
          {scan.isError ? (
            <p className="o-dash-error" role="alert">
              {getStandardErrorMessage(
                scan.error,
                "No se ha podido iniciar el análisis.",
              )}
            </p>
          ) : null}
          <div className="o-actions">
            {domain ? (
              <button
                type="button"
                className="o-btn o-btn-secondary o-sm"
                disabled={scan.isPending}
                onClick={() => scan.mutate()}
              >
                {scan.isPending ? <Spinner size="xs" /> : null}
                {scan.isPending
                  ? "Iniciando análisis"
                  : "Analizar mi sitio web"}
              </button>
            ) : (
              <Link
                to="/p/$projectId/settings"
                params={{ projectId }}
                className="o-btn o-btn-secondary o-sm"
              >
                Añade tu sitio web
              </Link>
            )}
          </div>
        </div>
      </DashPanel>
    );

  if (audit.status === AuditStatus.Running) {
    const isLighthouse = audit.currentPhase === "lighthouse";
    const isFinalizing = audit.currentPhase === "finalizing";
    const checked = isLighthouse
      ? audit.lighthouseCompleted + audit.lighthouseFailed
      : audit.pagesCrawled;
    const total = isLighthouse ? audit.lighthouseTotal : audit.pagesTotal;
    // A running crawl has at most a partial issue list, and an empty one is
    // not the same as a healthy site, so show progress instead.
    return (
      <DashPanel
        id="health"
        title="Salud del sitio"
        icon={icon}
        meta={`Iniciado el ${formatDay(audit.startedAt)}`}
        action={
          <PanelLink
            to="/p/$projectId/audit"
            params={{ projectId }}
            search={{ auditId: audit.id }}
          >
            Ver progreso
          </PanelLink>
        }
      >
        <div className="o-dash-body o-dash-progress" role="status">
          <div className="o-dash-progress-head">
            <Spinner />
            <b>
              {isLighthouse
                ? "Ejecutando comprobaciones de Lighthouse"
                : isFinalizing
                  ? "Preparando tus resultados"
                  : audit.currentPhase === "discovery"
                    ? "Buscando páginas para analizar"
                    : "Analizando tu sitio web"}
            </b>
          </div>
          {!isFinalizing ? (
            <div
              className="o-dash-bar"
              role="progressbar"
              aria-label={
                isLighthouse
                  ? "Comprobaciones de Lighthouse"
                  : "Páginas rastreadas"
              }
              aria-valuemin={0}
              aria-valuemax={total || 1}
              aria-valuenow={checked}
            >
              <i
                style={{
                  width: `${Math.min(100, (checked / (total || 1)) * 100)}%`,
                }}
              />
            </div>
          ) : null}
          <p className="o-dash-quiet o-tnum">
            {isLighthouse
              ? `${fmtInt(checked)} de ${fmtInt(total)} comprobaciones${audit.lighthouseFailed > 0 ? ` (${fmtInt(audit.lighthouseFailed)} fallidas)` : ""}`
              : isFinalizing
                ? `${fmtInt(audit.pagesCrawled)} páginas rastreadas. Terminando tu informe.`
                : `${fmtInt(checked)} de hasta ${fmtInt(total)} páginas rastreadas`}
          </p>
        </div>
      </DashPanel>
    );
  }

  const failed = audit.status === AuditStatus.Failed;
  const refused = audit.status === AuditStatus.Refused;
  const completed = audit.status === AuditStatus.Completed;
  return (
    <DashPanel
      id="health"
      title="Salud del sitio"
      icon={icon}
      meta={
        <MetaParts
          parts={[
            `${fmtInt(audit.pagesCrawled)} ${audit.pagesCrawled === 1 ? "página" : "páginas"}`,
            `analizado el ${formatDay(audit.startedAt)}`,
          ]}
        />
      }
      action={
        <PanelLink
          to="/p/$projectId/audit"
          params={{ projectId }}
          search={{ auditId: audit.id, tab: "issues" }}
        >
          Revisar problemas
        </PanelLink>
      }
    >
      <div className="o-dash-body">
        {failed || refused ? (
          <p className="o-error-strip o-dash-inline-strip" role="status">
            <WarningIcon aria-hidden />
            <span>
              {refused
                ? "Tu sitio ha bloqueado nuestro rastreador, así que el último análisis no ha llegado a ninguna página."
                : "El último análisis no ha terminado. Revisa los resultados o vuelve a intentarlo."}
            </span>
          </p>
        ) : null}
        {audit.topIssues.length === 0 ? (
          completed ? (
            <p className="o-dash-healthy">
              <CheckCircleIcon aria-hidden />
              No se han encontrado problemas. Tu sitio parece estar sano.
            </p>
          ) : (
            <p className="o-dash-quiet">
              Vuelve a lanzar la auditoría para ver los problemas.
            </p>
          )
        ) : (
          <>
            <div className="o-dash-chart-head">
              <h3 className="o-sub-title">Principales problemas</h3>
              <span className="o-hint">Páginas afectadas</span>
            </div>
            <ul className="o-dash-list o-dash-issues">
              {audit.topIssues.map((issue) => (
                <li key={issue.issueType}>
                  <span
                    className="o-dash-sev"
                    title={SEVERITY[issue.severity].label}
                  >
                    <i
                      className="o-dot"
                      style={cssVars({ "--c": SEVERITY[issue.severity].color })}
                    />
                    <span className="o-sr">
                      {SEVERITY[issue.severity].label}:{" "}
                    </span>
                  </span>
                  <span className="o-dash-kw">
                    {issueTitles[issue.issueType] ?? issue.issueType}
                  </span>
                  <span className="o-tnum o-dash-n">{fmtInt(issue.count)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </DashPanel>
  );
}
