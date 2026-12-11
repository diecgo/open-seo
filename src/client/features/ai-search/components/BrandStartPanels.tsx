import { fmtUsd } from "@/client/lib/money";
import { Link } from "@tanstack/react-router";
import {
  ChartBarIcon,
  CaretRightIcon,
  GlobeIcon,
  ClockCounterClockwiseIcon,
  QuotesIcon,
  SparkleIcon,
  TrendUpIcon,
  UsersIcon,
  XIcon,
} from "@phosphor-icons/react";
import { cn } from "cn";
import {
  RESEARCH_SCOPE_LABELS,
  type ResearchScope,
} from "@/shared/researchScope";
import { COMPETITOR_COST_USD, LOOKUP_COST_USD } from "./BrandSearchBar";
import { ago } from "./marks";

type HistoryItem = {
  query: string;
  competitors: string[];
  scope?: ResearchScope;
  timestamp: number;
};

type Suggestion = {
  query: string;
  competitors: string[];
  note: string;
};

const WHAT_YOU_GET = [
  {
    icon: TrendUpIcon,
    title: "Con qué frecuencia la cita la IA",
    body: "Menciones en respuestas de ChatGPT y Google AI Overview, y la demanda de búsqueda que hay detrás.",
  },
  {
    icon: QuotesIcon,
    title: "Los prompts detrás de las menciones",
    body: "Ejemplos de preguntas cuyas respuestas citan la marca, a un clic del Explorador de prompts.",
  },
  {
    icon: ChartBarIcon,
    title: "A quién más se cita",
    body: "Las páginas citadas junto a ella y su cuota de menciones frente a los competidores.",
  },
];

/** The URL search for one lookup. */
function lookupSearch(
  query: string,
  competitors: string[],
  scope?: ResearchScope,
) {
  return {
    q: query,
    c: competitors.length > 0 ? competitors.join(",") : undefined,
    scope,
  };
}

/**
 * Before the first lookup: past lookups, and lookups worth running for this
 * project's own site and the competitors it tracks.
 */
export function BrandStartPanels({
  projectId,
  history,
  historyLoaded,
  onRemove,
  suggestions,
}: {
  projectId: string;
  history: HistoryItem[];
  historyLoaded: boolean;
  onRemove: (timestamp: number) => void;
  suggestions: Suggestion[];
}) {
  const firstVisit = historyLoaded && history.length === 0;
  return (
    <div className={cn("o-start", suggestions.length === 0 && "o-one")}>
      <section
        className="o-panel o-thick o-cast"
        aria-labelledby="recent-title"
      >
        <div className="o-sub-head">
          <h2 className="o-sub-title flex items-center gap-2" id="recent-title">
            {firstVisit ? (
              <SparkleIcon className="size-4 text-(--o-ink-3)" aria-hidden />
            ) : (
              <ClockCounterClockwiseIcon
                className="size-4 text-(--o-ink-3)"
                aria-hidden
              />
            )}
            {firstVisit ? "Qué muestra una búsqueda" : "Búsquedas recientes"}
          </h2>
        </div>
        {firstVisit ? (
          <ul className="bl-gets">
            {WHAT_YOU_GET.map(({ icon: Icon, title, body }) => (
              <li key={title}>
                <Icon aria-hidden />
                <span>
                  <b>{title}</b>
                  <small>{body}</small>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="o-tiles">
            {history.slice(0, 8).map((item) => (
              <li key={item.timestamp}>
                <Link
                  className="o-tile o-has-remove"
                  from="/p/$projectId/brand-lookup"
                  to="/p/$projectId/brand-lookup"
                  params={{ projectId }}
                  search={lookupSearch(
                    item.query,
                    item.competitors,
                    item.scope,
                  )}
                  replace
                >
                  <GlobeIcon aria-hidden />
                  <span className="o-tile-main">
                    <b>
                      {item.query}
                      {/* Only non-default scopes are stored, so this always adds
                          something the query doesn't say. */}
                      {item.scope ? (
                        <span className="bl-tile-scope">
                          {RESEARCH_SCOPE_LABELS[item.scope]}
                        </span>
                      ) : null}
                    </b>
                    <small>
                      <span className="truncate">
                        {item.competitors.length > 0
                          ? `vs ${item.competitors.join(", ")}`
                          : "Sin competidores"}
                      </span>
                    </small>
                  </span>
                  <span className="o-note o-tnum">{ago(item.timestamp)}</span>
                </Link>
                <button
                  type="button"
                  className="o-btn o-btn-quiet o-sm o-icon-btn o-remove"
                  aria-label={`Quitar ${item.query} de las búsquedas recientes`}
                  onClick={() => onRemove(item.timestamp)}
                >
                  <XIcon aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {suggestions.length > 0 ? (
        <section
          className="o-panel o-thick o-cast"
          aria-labelledby="suggested-title"
        >
          <div className="o-sub-head">
            <h2
              className="o-sub-title flex items-center gap-2"
              id="suggested-title"
            >
              <SparkleIcon className="size-4 text-(--o-ink-3)" aria-hidden />
              Sugerencias para tu web
            </h2>
          </div>
          <ul className="o-tiles">
            {suggestions.map((suggestion) => {
              const cost =
                LOOKUP_COST_USD +
                (suggestion.competitors.length > 0 ? COMPETITOR_COST_USD : 0);
              return (
                <li
                  key={`${suggestion.query}|${suggestion.competitors.join()}`}
                >
                  <Link
                    className="o-tile"
                    from="/p/$projectId/brand-lookup"
                    to="/p/$projectId/brand-lookup"
                    params={{ projectId }}
                    search={lookupSearch(
                      suggestion.query,
                      suggestion.competitors,
                    )}
                    replace
                  >
                    {suggestion.competitors.length > 0 ? (
                      <UsersIcon aria-hidden />
                    ) : (
                      <GlobeIcon aria-hidden />
                    )}
                    <span className="o-tile-main">
                      <b>
                        {suggestion.query}
                        {suggestion.competitors.length > 0
                          ? ` vs ${suggestion.competitors.join(", ")}`
                          : ""}
                      </b>
                      <small>{suggestion.note}</small>
                    </span>
                    <span className="o-note o-tnum" title="Coste estimado">
                      {fmtUsd(cost)}
                    </span>
                    <CaretRightIcon className="o-chev" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
