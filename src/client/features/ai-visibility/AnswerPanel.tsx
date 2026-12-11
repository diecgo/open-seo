import { useLayoutEffect, useRef } from "react";
import { cssVars } from "@/client/components/optic";
import {
  AI_ENGINE_LABELS,
  aiObservationStatusLabel,
  type AiEngine,
  type AiObservationRow,
  type AiPrompt,
  type AiRun,
} from "@/shared/ai-visibility";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { AnswerContent } from "./AnswerContent";
import {
  answerResult,
  answerResultLabel,
  EngineName,
  ResultMark,
} from "./marks";
import { aiDate, aiDay } from "./shared";

export type Execution = {
  observation: AiObservationRow;
  run: Pick<AiRun, "id" | "createdAt" | "trigger">;
};

export const answered = ({ observation }: Execution) =>
  observation.status === "completed" && observation.answerStatus === "answered";

/** Rows are AI models, columns are runs: one mark per answer, each a button. */
export function AnswerGrid({
  runs,
  engines,
  executions,
  selectedId,
  onSelect,
}: {
  runs: Execution["run"][];
  engines: AiEngine[];
  executions: Execution[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}) {
  const find = (runId: string, engine: AiEngine) =>
    executions.find(
      ({ run, observation }) =>
        run.id === runId && observation.engine === engine,
    )?.observation;
  const picked = executions.find(
    ({ observation }) => observation.id === selectedId,
  );
  // The newest run is on the right; when the grid scrolls, start there.
  const wrapRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [runs.length]);
  return (
    <div ref={wrapRef} className="av-grid-wrap">
      <div
        className="av-agrid"
        role="grid"
        aria-label="Respuestas por modelo de IA y ejecución"
        style={cssVars({ "--runs": String(runs.length) })}
      >
        <div className="av-agrid-row av-agrid-head" role="row">
          <span role="columnheader">
            <span className="o-sr">Modelo de IA</span>
          </span>
          {runs.map((run) => (
            <span
              key={run.id}
              role="columnheader"
              data-on={picked?.run.id === run.id ? "" : undefined}
              title={`${aiDate(run.createdAt)}${run.trigger === "manual" ? " · Ejecutar ahora" : run.trigger === "baseline" ? " · Primera ejecución" : ""}`}
            >
              {aiDay(run.createdAt)}
            </span>
          ))}
        </div>
        {engines.map((engine) => (
          <div key={engine} className="av-agrid-row" role="row">
            <span
              role="rowheader"
              data-on={picked?.observation.engine === engine ? "" : undefined}
            >
              <EngineName engine={engine} />
            </span>
            {runs.map((run) => {
              const observation = find(run.id, engine);
              if (!observation)
                return (
                  <span key={run.id} role="gridcell" className="av-agrid-cell">
                    <ResultMark result="none" />
                  </span>
                );
              const result = answerResult(observation);
              const label = `${AI_ENGINE_LABELS[engine]}, ${aiDate(observation.collectedAt ?? run.createdAt)}: ${answerResultLabel(engine, result)}`;
              return (
                <span key={run.id} role="gridcell" className="av-agrid-cell">
                  <button
                    type="button"
                    className="av-agrid-btn"
                    aria-label={label}
                    aria-pressed={observation.id === selectedId}
                    title={label}
                    onClick={() => onSelect(observation.id)}
                  >
                    <ResultMark result={result} />
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The answer picked in the grid: which model gave it, when, and whether it
 *  mentions you, then the answer itself. */
export function AnswerView({
  projectId,
  prompt,
  selected,
}: {
  projectId: string;
  prompt: AiPrompt | undefined;
  selected: Execution;
}) {
  const { observation, run } = selected;
  const result = answerResult(observation);
  const own = observation.brands.find((brand) => brand.own);
  return (
    <>
      <header className="av-answer-head">
        <h3 className="av-answer-title">
          <EngineName engine={observation.engine} />
          <span className="av-answer-date">
            {aiDate(observation.collectedAt ?? run.createdAt)}
          </span>
        </h3>
        {answered(selected) ? (
          <span className="av-verdict" data-r={result}>
            <ResultMark result={result} />
            {own?.mentioned
              ? own.cited
                ? "Te menciona y te cita"
                : "Te menciona"
              : own?.cited
                ? "Te cita sin mencionarte"
                : "No te menciona"}
          </span>
        ) : null}
      </header>
      {prompt && observation.prompt !== prompt.text ? (
        <p className="av-collected" data-ph-mask>
          Preguntado como: {observation.prompt}
        </p>
      ) : null}
      {observation.status === "completed" ? (
        <AnswerContent
          key={observation.id}
          projectId={projectId}
          observationId={observation.id}
        />
      ) : (
        <div className="o-msg o-msg-divider o-compact">
          <h3>
            {observation.status === "failed"
              ? `${AI_ENGINE_LABELS[observation.engine]} no devolvió esta respuesta`
              : `${AI_ENGINE_LABELS[observation.engine]} · ${aiObservationStatusLabel(observation.status)}`}
          </h3>
          <p>
            {observation.error
              ? getStandardErrorMessage(new Error(observation.error))
              : "Esta respuesta aún no está disponible."}{" "}
            No se tiene en cuenta en los porcentajes de visibilidad.
          </p>
        </div>
      )}
    </>
  );
}
