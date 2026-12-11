import { useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { UsersIcon } from "@phosphor-icons/react";
import { sort } from "remeda";
import {
  cssVars,
  Panel,
  Favicon,
  fmtPosition,
} from "@/client/components/optic";
import {
  AI_ENGINE_LABELS,
  aiBrandLabel,
  type AiBrandSummary,
  type AiEngine,
  type AiObservationRow,
  type AiTrackerState,
} from "@/shared/ai-visibility";
import { summarizeAiBrands } from "@/shared/ai-visibility-results";
import { EngineFilter } from "./EngineFilter";
import { EngineMark, pct, useWidth } from "./marks";
import { SuggestedCompetitors } from "./SuggestedCompetitors";
import { AiQueryError } from "./shared";

/**
 * Brands ranked by how often the latest run's answers name them, like the
 * server's competitor summary: non-branded prompts only, so prompts that name
 * you don't inflate your share.
 */
export function brandShares(rows: AiObservationRow[], engines: AiEngine[]) {
  const scoped = rows.filter(
    (row) => !row.branded && engines.includes(row.engine),
  );
  const summaries = sort(
    summarizeAiBrands(scoped),
    (a, b) => b.mentions - a.mentions || Number(b.own) - Number(a.own),
  );
  const total = summaries.reduce((sum, brand) => sum + brand.mentions, 0);
  return { scoped, summaries, total };
}

/** The Competitors view: share of voice by brand, and by AI model. */
export function CompetitorsView({
  projectId,
  state,
  runId,
  rows,
  loading,
  error,
  retry,
  collecting,
  views,
}: {
  projectId: string;
  state: AiTrackerState;
  runId: string | undefined;
  rows: AiObservationRow[] | undefined;
  loading: boolean;
  error: unknown;
  retry: () => void;
  collecting: boolean;
  views: ReactNode;
}) {
  const [selected, setSelected] = useState<AiEngine[] | null>(null);
  const engines = selected ?? state.engines;
  // Narrow panels drop the per-model columns, then citations and position.
  const boxRef = useRef<HTMLDivElement>(null);
  const width = useWidth(boxRef);
  const columns = {
    models: width >= 820 ? engines : [],
    detail: width >= 560,
  };
  const { scoped, summaries, total } = brandShares(rows ?? [], engines);
  const perEngine = new Map(
    engines.map((engine) => [
      engine,
      new Map(
        summarizeAiBrands(scoped.filter((row) => row.engine === engine)).map(
          (brand) => [brand.domain, brand],
        ),
      ),
    ]),
  );
  const tracks = [
    "minmax(140px, 1.4fr)",
    "minmax(120px, 1fr)",
    "88px",
    ...(columns.detail ? ["80px", "88px"] : []),
    ...columns.models.map(() => "64px"),
  ].join(" ");

  let body: ReactNode;
  if (!runId) {
    const competitors = state.brands.filter((brand) => !brand.own);
    body = (
      <div className="o-msg o-msg-divider">
        <span className="o-ic">
          <UsersIcon aria-hidden />
        </span>
        <h3>
          {competitors.length
            ? `${competitors.length} ${competitors.length === 1 ? "competidor guardado" : "competidores guardados"}`
            : "Aún no hay competidores guardados"}
        </h3>
        <p>
          {competitors.length
            ? `${competitors.map((brand) => brand.name).join(", ")}. Ejecuta tus prompts para ver con qué frecuencia las respuestas de IA nombran y citan a cada uno.`
            : "Añade las marcas con las que compites en el contexto del proyecto y ejecuta tus prompts para compararlas."}
        </p>
      </div>
    );
  } else if (error) {
    body = (
      <div className="av-strip">
        <AiQueryError error={error} retry={retry} />
      </div>
    );
  } else if (loading) {
    body = <GhostRows count={5} tracks={tracks} />;
  } else if (!summaries.length) {
    body = (
      <div className="o-msg o-msg-divider o-compact">
        <h3>
          {collecting
            ? "Recopilando respuestas"
            : "Ninguna respuesta coincide con este filtro"}
        </h3>
        <p>
          {collecting
            ? "Las marcas aparecerán aquí a medida que lleguen las respuestas."
            : "Elige más modelos de IA para comparar marcas."}
        </p>
      </div>
    );
  } else {
    body = (
      <div
        className="o-tbl av-ctbl"
        role="table"
        aria-label="Marcas en las respuestas de IA"
        style={cssVars({ "--cols": tracks })}
      >
        <div className="o-thead" role="row">
          <Th>Marca</Th>
          <Th help="La cuota de esta marca en el total de menciones de las marcas seguidas">
            Cuota de voz
          </Th>
          <Th end help="Respuestas que nombran la marca">
            Mencionada
          </Th>
          {columns.detail ? (
            <>
              <Th end help="Respuestas que citan la web de la marca">
                Citada
              </Th>
              <Th
                end
                help="En qué posición nombran las respuestas la marca, de media (1 = primera)"
              >
                Posición media
              </Th>
            </>
          ) : null}
          {columns.models.map((engine) => (
            <Th
              key={engine}
              end
              help={`Mencionada en ${AI_ENGINE_LABELS[engine]}`}
            >
              <EngineMark engine={engine} />
              <span className="o-sr">{AI_ENGINE_LABELS[engine]}</span>
            </Th>
          ))}
        </div>
        <div className="o-tbody" role="rowgroup">
          {summaries.map((brand) => (
            <BrandRow
              key={brand.domain}
              brand={brand}
              total={total}
              engines={columns.models}
              detail={columns.detail}
              perEngine={perEngine}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <Panel className="o-results av-view" labelledBy="av-view-title">
      <header className="o-res-head">
        <h2 className="o-sr" id="av-view-title">
          Competidores
        </h2>
        {views}
        <span className="o-grow" />
        <Link
          to="/p/$projectId/context"
          params={{ projectId }}
          className="o-btn o-btn-secondary o-sm"
        >
          Gestionar competidores
        </Link>
      </header>
      {runId && state.engines.length > 1 ? (
        <div className="av-toolbar">
          <EngineFilter
            label="Filtrar modelos de IA"
            engines={state.engines}
            value={engines}
            onChange={setSelected}
          />
          <span className="av-toolbar-note">
            Prompts sin marca de la última ejecución
          </span>
        </div>
      ) : null}
      <div ref={boxRef}>{body}</div>
      {runId ? (
        <SuggestedCompetitors
          projectId={projectId}
          state={state}
          runId={runId}
        />
      ) : null}
    </Panel>
  );
}

function Th({
  children,
  end = false,
  help,
}: {
  children: ReactNode;
  end?: boolean;
  help?: string;
}) {
  return (
    <span role="columnheader">
      <span
        className={end ? "o-th o-static o-num" : "o-th o-static"}
        title={help}
      >
        {children}
      </span>
    </span>
  );
}

function BrandRow({
  brand,
  total,
  engines,
  detail,
  perEngine,
}: {
  brand: AiBrandSummary;
  total: number;
  engines: AiEngine[];
  detail: boolean;
  perEngine: Map<AiEngine, Map<string, AiBrandSummary>>;
}) {
  const share = pct(brand.mentions, total) ?? 0;
  return (
    <div
      className="o-row o-row-static av-brow"
      role="row"
      data-own={brand.own ? "" : undefined}
    >
      <i className="o-row-lens" aria-hidden />
      <span className="o-cell" role="cell">
        <span className="av-brand">
          <Favicon domain={brand.domain} />
          <span className="av-brand-name">{aiBrandLabel(brand)}</span>
          {brand.own ? <span className="av-pill av-pill-you">Tú</span> : null}
        </span>
      </span>
      <span className="o-cell" role="cell">
        <span className="av-share" style={cssVars({ "--v": `${share}%` })}>
          <span className="av-share-track" aria-hidden>
            <i />
          </span>
          <b>{share}&nbsp;%</b>
        </span>
      </span>
      <span
        className="o-cell o-num"
        role="cell"
        title={`${brand.mentions} de ${brand.answers} respuestas`}
      >
        {pct(brand.mentions, brand.answers) ?? "–"}
        {brand.answers ? "\u00A0%" : ""}
      </span>
      {detail ? (
        <>
          <span
            className="o-cell o-num"
            role="cell"
            title={`${brand.citations} de ${brand.answers} respuestas`}
          >
            {pct(brand.citations, brand.answers) ?? "–"}
            {brand.answers ? "\u00A0%" : ""}
          </span>
          <span className="o-cell o-num" role="cell">
            {brand.positionCount ? (
              fmtPosition(brand.positionTotal / brand.positionCount)
            ) : (
              <span className="o-nil">–</span>
            )}
          </span>
        </>
      ) : null}
      {engines.map((engine) => {
        const summary = perEngine.get(engine)?.get(brand.domain);
        const value = summary ? pct(summary.mentions, summary.answers) : null;
        return (
          <span
            key={engine}
            className="o-cell o-num av-heat"
            role="cell"
            style={cssVars({ "--v": String(value ?? 0) })}
            title={
              summary
                ? `${AI_ENGINE_LABELS[engine]}: ${summary.mentions} de ${summary.answers} respuestas`
                : `${AI_ENGINE_LABELS[engine]}: sin respuestas`
            }
          >
            {value == null ? (
              <span className="o-nil">–</span>
            ) : (
              `${value}\u00A0%`
            )}
          </span>
        );
      })}
    </div>
  );
}

function GhostRows({ count, tracks }: { count: number; tracks: string }) {
  return (
    <div
      className="o-tbl o-skeleton"
      aria-hidden
      style={cssVars({ "--cols": tracks })}
    >
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="o-row">
          <span className="o-cell">
            <span className="o-ghost" style={{ width: `${60 - index * 6}%` }} />
          </span>
          <span className="o-cell">
            <span className="o-ghost" style={{ width: "70%" }} />
          </span>
        </div>
      ))}
    </div>
  );
}
