import { useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckIcon } from "@phosphor-icons/react";
import { fmtInt, PanelHead, Spinner } from "@/client/components/optic";
import { getCrawlProgress, type getAuditStatus } from "@/serverFunctions/audit";
import { extractPathname } from "@/client/features/audit/shared";
import {
  fmtDuration,
  HttpCode,
  ProgressBar,
} from "@/client/features/audit/display";
import { parseDbTimestamp } from "@/client/lib/db-timestamp";

type StatusData = Awaited<ReturnType<typeof getAuditStatus>>;

/* ═══════════════ Running ═══════════════ */

const FEED_ROWS = 25;

type Phase = "start" | "discovery" | "crawling" | "lighthouse" | "finalizing";

function phaseOf(status: StatusData): Phase {
  const phase = status.currentPhase;
  if (
    phase === "discovery" ||
    phase === "crawling" ||
    phase === "lighthouse" ||
    phase === "finalizing"
  )
    return phase;
  return "start";
}

/** A ticking "now", so elapsed time moves between polls. */
function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/**
 * A long job: what it is doing now, how far along, the pages it has read, and
 * that it is safe to leave.
 */
export function RunningView({
  projectId,
  status,
}: {
  projectId: string;
  status: StatusData;
}) {
  const now = useNow(1000);
  const phase = phaseOf(status);
  const feedQuery = useQuery({
    queryKey: ["audit-crawl-progress", projectId, status.id],
    queryFn: () =>
      getCrawlProgress({ data: { projectId, auditId: status.id } }),
    refetchInterval: 1500,
  });
  const feed = feedQuery.data ?? [];
  const elapsed = now - parseDbTimestamp(status.startedAt).getTime();
  const showLighthouse = status.lighthouseTotal > 0 || phase === "lighthouse";
  const lighthouseDone = status.lighthouseCompleted + status.lighthouseFailed;

  let title: string;
  let detail: ReactNode;
  let progress: number | null;
  if (phase === "lighthouse") {
    title = "Ejecutando comprobaciones de Lighthouse";
    progress =
      status.lighthouseTotal > 0
        ? lighthouseDone / status.lighthouseTotal
        : null;
    detail = (
      <>
        <b className="o-tnum">{fmtInt(lighthouseDone)}</b> de{" "}
        {fmtInt(status.lighthouseTotal)} comprobaciones
        {status.lighthouseFailed > 0 ? (
          <>
            <span className="o-sep"> · </span>
            <span className="o-run-bad">
              {fmtInt(status.lighthouseFailed)} fallidas
            </span>
          </>
        ) : null}
      </>
    );
  } else if (phase === "finalizing") {
    title = "Preparando tu informe";
    progress = null;
    detail = (
      <>
        <b className="o-tnum">{fmtInt(status.pagesCrawled)}</b> páginas
        rastreadas. Comprobando los enlaces entre ellas y agrupando los
        problemas.
      </>
    );
  } else if (phase === "crawling") {
    title = "Rastreando páginas";
    progress =
      status.pagesTotal > 0 ? status.pagesCrawled / status.pagesTotal : null;
    detail = (
      <>
        <b className="o-tnum">{fmtInt(status.pagesCrawled)}</b> de hasta{" "}
        {fmtInt(status.pagesTotal)} páginas
      </>
    );
  } else {
    title = phase === "discovery" ? "Buscando páginas" : "Empezando";
    progress = null;
    detail = "Leyendo la página de inicio y el sitemap para encontrar enlaces.";
  }

  const steps: { id: Phase; label: string }[] = [
    { id: "discovery", label: "Buscar páginas" },
    { id: "crawling", label: "Rastreo" },
    ...(showLighthouse
      ? [{ id: "lighthouse" as const, label: "Lighthouse" }]
      : []),
    { id: "finalizing", label: "Informe" },
  ];
  const order: Phase[] = [
    "start",
    "discovery",
    "crawling",
    "lighthouse",
    "finalizing",
  ];
  const at = order.indexOf(phase);

  return (
    <>
      <section
        className="o-panel o-thick o-cast o-run"
        aria-labelledby="run-title"
      >
        <div className="o-run-head">
          <Spinner />
          <h2 className="o-panel-title" id="run-title">
            {title}
          </h2>
          <span className="o-grow" />
          <span className="o-run-time o-tnum">
            {fmtDuration(elapsed)} transcurridos
          </span>
        </div>
        <p className="o-run-detail" aria-live="polite">
          {detail}
        </p>
        <ProgressBar value={progress} label={title} />
        <ol className="o-steps" aria-label="Pasos">
          {steps.map((step) => {
            const index = order.indexOf(step.id);
            const state = index < at ? "done" : index === at ? "now" : "next";
            return (
              <li key={step.id} data-state={state}>
                <span className="o-step-mark" aria-hidden>
                  {state === "done" ? <CheckIcon /> : null}
                </span>
                {step.label}
                <span className="o-sr">
                  {state === "done"
                    ? ", hecho"
                    : state === "now"
                      ? ", en curso"
                      : ""}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="o-run-leave">
          Puedes salir de esta página. La auditoría sigue en marcha y puedes
          volver a ella desde Auditoría del sitio.
        </p>
      </section>

      <section
        className="o-panel o-results o-thick o-cast"
        aria-labelledby="feed-title"
      >
        <PanelHead
          id="feed-title"
          title="Últimas páginas"
          count={feed.length > 0 ? fmtInt(status.pagesCrawled) : undefined}
          actions={
            feed[0] ? (
              <span className="o-hint o-tnum">
                Actualizado{" "}
                {new Date(feed[0].crawledAt).toLocaleTimeString("es-ES", {
                  hour: "numeric",
                  minute: "2-digit",
                  second: "2-digit",
                })}
              </span>
            ) : null
          }
        />
        {feed.length === 0 ? (
          <div className="o-load-line o-feed-wait" role="status">
            <Spinner />
            <span>Las páginas aparecen aquí a medida que se rastrean.</span>
          </div>
        ) : (
          <ul className="o-feed" aria-label="Últimas páginas rastreadas">
            {feed.slice(0, FEED_ROWS).map((entry, index) => (
              <li
                key={`${entry.url}-${entry.crawledAt}`}
                data-new={index === 0 ? "" : undefined}
              >
                <HttpCode code={entry.statusCode} />
                <span className="o-feed-path" title={entry.url}>
                  {extractPathname(entry.url)}
                </span>
                <span className="o-feed-title" title={entry.title}>
                  {entry.title}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
