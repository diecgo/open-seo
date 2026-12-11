import { useState } from "react";
import {
  ClockCounterClockwiseIcon,
  ChatCenteredTextIcon,
} from "@phosphor-icons/react";
import { sort, uniqueBy } from "remeda";
import { Favicon, Panel, fmtPosition } from "@/client/components/optic";
import { aiBrandLabel, type AiPrompt } from "@/shared/ai-visibility";
import { summarizeAiBrands } from "@/shared/ai-visibility-results";
import type { getAiVisibilityResults } from "@/serverFunctions/ai-visibility";
import { aiEngineSchema } from "@/types/schemas/ai-visibility";
import {
  AnswerGrid,
  AnswerView,
  answered,
  type Execution,
} from "./AnswerPanel";
import { pct, ResultLegend } from "./marks";
import {
  inPromptPeriod,
  periodIsValid,
  PromptDateRange,
  PromptRange,
  promptPeriod,
} from "./PromptDateRange";

const VISIBLE_BRANDS = 5;

/**
 * A prompt's answers over a period: how often they mention and cite you and
 * the brands they mention, then a grid of every answer by AI model and run,
 * with the one picked in the grid below it.
 */
export function PromptAnalysis({
  projectId,
  prompt,
  history,
  canRun,
}: {
  projectId: string;
  prompt: AiPrompt | undefined;
  history: Awaited<ReturnType<typeof getAiVisibilityResults>>;
  canRun: boolean;
}) {
  const [period, setPeriod] = useState(() => promptPeriod());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [allBrands, setAllBrands] = useState(false);
  const executions: Execution[] = sort(
    history.historyRuns.flatMap((run) =>
      history.rows
        .filter(
          (row) =>
            row.runId === run.id &&
            inPromptPeriod(row.collectedAt ?? run.createdAt, period),
        )
        .map((observation) => ({ observation, run })),
    ),
    (a, b) =>
      b.run.createdAt.localeCompare(a.run.createdAt) ||
      (b.observation.collectedAt ?? b.run.createdAt).localeCompare(
        a.observation.collectedAt ?? a.run.createdAt,
      ),
  );
  const selected =
    executions.find(({ observation }) => observation.id === selectedId) ??
    executions.find(answered) ??
    executions[0];
  const summaries = sort(
    summarizeAiBrands(executions.map(({ observation }) => observation)),
    (a, b) =>
      b.mentions - a.mentions ||
      Number(b.own) - Number(a.own) ||
      b.citations - a.citations,
  );
  const own = summaries.find((brand) => brand.own);
  const totalMentions = summaries.reduce((sum, b) => sum + b.mentions, 0);
  // Oldest on the left, so time reads left to right like the tracking chart.
  const runs = sort(
    uniqueBy(
      executions.map(({ run }) => run),
      (run) => run.id,
    ),
    (a, b) => a.createdAt.localeCompare(b.createdAt),
  );
  const engines = aiEngineSchema.options.filter((engine) =>
    executions.some(({ observation }) => observation.engine === engine),
  );
  // With one answer there is nothing to pick, so no grid.
  const showGrid = executions.length > 1;
  const shownBrands = allBrands
    ? summaries
    : summaries.slice(0, VISIBLE_BRANDS);

  if (!history.rows.length)
    return (
      <Panel>
        <div className="o-msg">
          <span className="o-ic">
            <ChatCenteredTextIcon aria-hidden />
          </span>
          <h3>Aún no hay respuestas</h3>
          <p>
            {canRun
              ? "Usa Ejecutar ahora para recopilar qué responde cada modelo de IA, a quién nombra y qué cita."
              : "Este prompt no tiene respuestas. Reanúdalo para recopilarlas en la próxima ejecución."}
          </p>
        </div>
      </Panel>
    );

  return (
    <>
      <section
        className="o-panel o-thick o-cast av-psum"
        data-empty={executions.length ? undefined : ""}
        aria-labelledby="av-psum-title"
      >
        <div className="av-psum-top">
          <div className="o-ov-head">
            <h2 className="o-sr" id="av-psum-title">
              Respuestas en este periodo
            </h2>
            <PromptDateRange value={period} onChange={setPeriod} />
          </div>
          {executions.length ? (
            <dl className="o-metrics">
              <div className="o-metric">
                <dt>Mencionada</dt>
                <dd>
                  <span className="o-v">
                    {own
                      ? `${pct(own.mentions, own.answers) ?? 0}\u00A0%`
                      : "–"}
                  </span>
                  {own ? (
                    <span className="o-u">
                      en {own.mentions} de {own.answers} respuestas
                    </span>
                  ) : null}
                </dd>
              </div>
              <div className="o-metric">
                <dt>Citada</dt>
                <dd>
                  <span className="o-v">
                    {own
                      ? `${pct(own.citations, own.answers) ?? 0}\u00A0%`
                      : "–"}
                  </span>
                  {own ? (
                    <span className="o-u">
                      en {own.citations} de {own.answers} respuestas
                    </span>
                  ) : null}
                </dd>
              </div>
              <div
                className="o-metric"
                title="En qué posición te mencionan las respuestas, de media (1 = mencionada primero)"
              >
                <dt>Posición media</dt>
                <dd>
                  {own?.positionCount ? (
                    <>
                      <span className="o-v">
                        {fmtPosition(own.positionTotal / own.positionCount)}
                      </span>
                      <span className="o-u">cuando se menciona</span>
                    </>
                  ) : (
                    <span className="o-v o-nil">–</span>
                  )}
                </dd>
              </div>
              <div className="o-metric">
                <dt>Cuota de voz</dt>
                <dd>
                  <span className="o-v">
                    {own && totalMentions
                      ? `${pct(own.mentions, totalMentions)}\u00A0%`
                      : "–"}
                  </span>
                  {own && totalMentions ? (
                    <span className="o-u">de las menciones de marca</span>
                  ) : null}
                </dd>
              </div>
            </dl>
          ) : null}
        </div>
        {executions.length ? (
          <div className="av-brands">
            <h3 className="o-sub-title">Marcas</h3>
            <div role="table" aria-label="Marcas en estas respuestas">
              <div className="av-brands-row av-brands-th" role="row">
                <span role="columnheader">Marca</span>
                <span role="columnheader">Mencionada en</span>
                <span role="columnheader">Citada en</span>
              </div>
              {shownBrands.map((brand) => (
                <div
                  key={brand.domain}
                  className="av-brands-row"
                  role="row"
                  title={`Mencionada en ${brand.mentions} de ${brand.answers} respuestas, citada en ${brand.citations}`}
                >
                  <span className="av-brands-name" role="cell">
                    <Favicon domain={brand.domain} />
                    <span>{aiBrandLabel(brand)}</span>
                    {brand.own ? (
                      <span className="av-pill av-pill-you">Tú</span>
                    ) : null}
                  </span>
                  <span role="cell">
                    {pct(brand.mentions, brand.answers) ?? 0}&nbsp;%
                  </span>
                  <span role="cell">
                    {pct(brand.citations, brand.answers) ?? 0}&nbsp;%
                  </span>
                </div>
              ))}
            </div>
            {summaries.length > VISIBLE_BRANDS ? (
              <button
                type="button"
                className="o-btn o-btn-quiet o-sm av-brands-more"
                onClick={() => setAllBrands(!allBrands)}
              >
                {allBrands
                  ? "Ver menos"
                  : `Ver ${summaries.length - VISIBLE_BRANDS} más`}
              </button>
            ) : null}
          </div>
        ) : (
          <div className="o-msg o-msg-divider o-compact">
            <span className="o-ic">
              <ClockCounterClockwiseIcon aria-hidden />
            </span>
            <h3>No hay respuestas en este periodo</h3>
            <p>
              {periodIsValid(period)
                ? "Elige un periodo más largo para ver las respuestas de este prompt."
                : "Elige una fecha de inicio igual o anterior a la de fin."}
            </p>
            <div className="o-actions">
              <button
                type="button"
                className="o-btn o-btn-secondary o-sm"
                onClick={() => setPeriod(promptPeriod(PromptRange.All))}
              >
                Ver todo el historial
              </button>
            </div>
          </div>
        )}
      </section>
      {selected ? (
        <section className="o-panel o-thick o-cast" aria-label="Respuestas">
          {showGrid ? (
            <div className="av-answers-top">
              <div className="o-sub-head">
                <h2 className="o-sub-title">Respuestas</h2>
                <ResultLegend />
              </div>
              <AnswerGrid
                runs={runs}
                engines={engines}
                executions={executions}
                selectedId={selected.observation.id}
                onSelect={setSelectedId}
              />
            </div>
          ) : null}
          <AnswerView
            projectId={projectId}
            prompt={prompt}
            selected={selected}
          />
        </section>
      ) : null}
      {history.truncated ? (
        <p className="av-foot-note">
          El historial cubre las 50 últimas ejecuciones del proyecto. Las
          respuestas más antiguas no se incluyen en estas cifras.
        </p>
      ) : null}
    </>
  );
}
