import { useQuery } from "@tanstack/react-query";
import {
  CaretRightIcon,
  ClockCounterClockwiseIcon,
  LinkIcon,
  MagnifyingGlassIcon,
  SparkleIcon,
  TrendUpIcon,
  XIcon,
} from "@phosphor-icons/react";
import { cn } from "cn";
import type { BacklinksSearchHistoryItem } from "@/client/hooks/useBacklinksSearchHistory";
import { projectContextQueryKey } from "@/client/features/projects/project-context/shared";
import { projectsQueryOptions } from "@/client/features/projects/projectQueries";
import { getProjectContext } from "@/serverFunctions/projectContext";
import {
  defaultScopeForInput,
  RESEARCH_SCOPE_LABELS,
  type ResearchScope,
} from "@/shared/researchScope";
import { Favicon } from "@/client/components/optic";

const MAX_COMPETITORS = 3;

const relative = new Intl.RelativeTimeFormat("es-ES", {
  numeric: "auto",
  style: "short",
});
function ago(timestamp: number) {
  const minutes = Math.round((timestamp - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  return relative.format(Math.round(hours / 24), "day");
}

/** The project's own site and its saved competitors, as one-click lookups. */
function useSuggestedSites(projectId: string) {
  const projectsQuery = useQuery(projectsQueryOptions());
  const contextQuery = useQuery({
    queryKey: projectContextQueryKey(projectId),
    queryFn: () => getProjectContext({ data: { projectId } }),
  });
  const ownDomain = projectsQuery.data?.find(
    (project) => project.id === projectId,
  )?.domain;
  return [
    ...(ownDomain ? [{ domain: ownDomain, note: "Tu web" }] : []),
    ...(contextQuery.data?.competitors ?? [])
      .slice(0, MAX_COMPETITORS)
      .map((competitor) => ({ domain: competitor.domain, note: "Competidor" })),
  ];
}

const WHAT_YOU_GET = [
  {
    icon: LinkIcon,
    title: "Quién enlaza a un sitio",
    note: "Cada sitio y enlace que apunta a él, con su autoridad y texto ancla",
  },
  {
    icon: TrendUpIcon,
    title: "Enlaces ganados y perdidos",
    note: "Un año de crecimiento, mes a mes",
  },
  {
    icon: SparkleIcon,
    title: "Páginas que consiguen enlaces",
    note: "Las páginas más enlazadas del sitio, para aprender de ellas o recuperarlas",
  },
];

/** Before a lookup: past lookups, and the sites worth looking up next. */
export function StartPanels({
  projectId,
  history,
  historyLoaded,
  onRemove,
  onLookUp,
}: {
  projectId: string;
  history: BacklinksSearchHistoryItem[];
  historyLoaded: boolean;
  onRemove: (timestamp: number) => void;
  onLookUp: (values: { target: string; scope: ResearchScope }) => void;
}) {
  const suggested = useSuggestedSites(projectId);
  const firstVisit = historyLoaded && history.length === 0;

  return (
    <div
      className={cn("o-start", suggested.length === 0 && "o-one")}
      data-testid="backlinks-start"
    >
      <section
        className="o-panel o-thick o-cast"
        aria-labelledby="bl-recent-title"
      >
        <div className="o-sub-head">
          <h2 className="o-sub-title bl-title-ic" id="bl-recent-title">
            {firstVisit ? (
              <MagnifyingGlassIcon aria-hidden />
            ) : (
              <ClockCounterClockwiseIcon aria-hidden />
            )}
            {firstVisit ? "Qué muestra una búsqueda" : "Búsquedas recientes"}
          </h2>
        </div>
        {firstVisit ? (
          <ul className="o-tiles">
            {WHAT_YOU_GET.map((item) => (
              <li key={item.title}>
                <div className="o-tile bl-tile-static">
                  <item.icon aria-hidden />
                  <span className="o-tile-main">
                    <b>{item.title}</b>
                    <small>{item.note}</small>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="o-tiles">
            {history.slice(0, 8).map((item) => (
              <li key={item.timestamp}>
                <button
                  type="button"
                  className="o-tile o-has-remove bl-tile-btn"
                  onClick={() =>
                    onLookUp({ target: item.target, scope: item.scope })
                  }
                >
                  <Favicon domain={item.target.split("/")[0] ?? ""} />
                  <span className="o-tile-main">
                    <b>{item.target}</b>
                    <small>{RESEARCH_SCOPE_LABELS[item.scope]}</small>
                  </span>
                  <span className="o-note o-tnum">{ago(item.timestamp)}</span>
                </button>
                <button
                  type="button"
                  className="o-btn o-btn-quiet o-sm o-icon-btn o-remove"
                  aria-label={`Quitar ${item.target} de las búsquedas recientes`}
                  onClick={() => onRemove(item.timestamp)}
                >
                  <XIcon aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {suggested.length > 0 ? (
        <section
          className="o-panel o-thick o-cast"
          aria-labelledby="bl-suggested-title"
        >
          <div className="o-sub-head">
            <h2 className="o-sub-title bl-title-ic" id="bl-suggested-title">
              <SparkleIcon aria-hidden />
              Tu web y competidores
            </h2>
          </div>
          <ul className="o-tiles">
            {suggested.map((site) => (
              <li key={site.domain}>
                <button
                  type="button"
                  className="o-tile bl-tile-btn"
                  onClick={() =>
                    onLookUp({
                      target: site.domain,
                      scope: defaultScopeForInput(site.domain),
                    })
                  }
                >
                  <Favicon domain={site.domain} />
                  <span className="o-tile-main">
                    <b>{site.domain}</b>
                  </span>
                  <span className="o-note">{site.note}</span>
                  <CaretRightIcon className="o-chev" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
