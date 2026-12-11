import { useMemo } from "react";
import { MinusIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import {
  EMPTY_FILTERS,
  KEYWORD_INTENT_ORDER,
  parseIntentFilter,
  toggleIntentFilter,
  type KeywordFilterValues,
} from "@/client/features/keywords/keywordResearchTypes";
import { applyKeywordFiltersAndSort } from "@/client/features/keywords/hooks/useKeywordFiltering";
import type { KeywordResearchRow } from "@/types/keywords";
import { activeGroups } from "./filterGroups";
import {
  cssVars,
  fmtCompact,
  fmtInt,
  intentColor,
  INTENT_LABEL,
} from "@/client/components/optic";
import { RangeFilter } from "@/client/components/optic";
import { cpcRangeFormat, fromUsd } from "@/client/lib/money";
import { useMoney } from "@/client/lib/useMoney";

const VOLUME_STOPS = [
  0, 10, 50, 100, 500, 1000, 5000, 10000, 50000, 100000, 500000, 1000000,
];
const CPC_STOPS = [0, 0.25, 0.5, 1, 2, 3, 5, 8, 12, 20, 35, 50];
const KD_STOPS = Array.from({ length: 21 }, (_, index) => index * 5);

export function FilterPanel({
  rows,
  values,
  onChange,
  onApply,
}: {
  rows: KeywordResearchRow[];
  /** The draft being edited. */
  values: KeywordFilterValues;
  onChange: (patch: Partial<KeywordFilterValues>) => void;
  onApply: () => void;
}) {
  const money = useMoney();
  // How many keywords the draft would show, before it's applied.
  const shown = useMemo(
    () =>
      applyKeywordFiltersAndSort({
        rows,
        money,
        filters: values,
        sortField: "searchVolume",
        sortDir: "desc",
      }).length,
    [rows, money, values],
  );
  const intentCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows)
      counts.set(row.intent, (counts.get(row.intent) ?? 0) + 1);
    return counts;
  }, [rows]);
  const selectedIntents = parseIntentFilter(values.intents);
  const hasAny = activeGroups(values).length > 0;

  return (
    <>
      <div className="o-pop-h">
        <b>Filtrar ideas de palabras clave</b>
        <span>Se aplica al cerrar</span>
      </div>
      <div className="o-filter-body">
        <div className="o-fgroup">
          <div className="o-terms">
            <label>
              <span>Incluir palabras</span>
              <span className="o-field">
                <MagnifyingGlassIcon aria-hidden />
                <input
                  value={values.include}
                  placeholder="audit, checker"
                  aria-label="Palabras que incluir, separadas por comas"
                  onChange={(event) =>
                    onChange({ include: event.target.value })
                  }
                />
              </span>
            </label>
            <label>
              <span>Excluir palabras</span>
              <span className="o-field">
                <MinusIcon aria-hidden />
                <input
                  value={values.exclude}
                  placeholder="empleo, gratis"
                  aria-label="Palabras que excluir, separadas por comas"
                  onChange={(event) =>
                    onChange({ exclude: event.target.value })
                  }
                />
              </span>
            </label>
          </div>
        </div>

        <RangeFilter
          title="Volumen"
          stops={VOLUME_STOPS}
          openEnded
          data={rows.map((row) => row.searchVolume)}
          min={values.minVol}
          max={values.maxVol}
          format={(n) => fmtCompact(n)}
          onChange={(min, max) => onChange({ minVol: min, maxVol: max })}
          presets={[
            { label: "Menos de 1K", min: "", max: "999" },
            { label: "100+", min: "100", max: "" },
            { label: "1K+", min: "1000", max: "" },
            { label: "10K+", min: "10000", max: "" },
          ]}
        />
        <RangeFilter
          title="Dificultad"
          stops={KD_STOPS}
          data={rows.map((row) => row.keywordDifficulty)}
          min={values.minKd}
          max={values.maxKd}
          format={(n) => String(n)}
          onChange={(min, max) => onChange({ minKd: min, maxKd: max })}
          presets={[
            { label: "Fácil", min: "", max: "29" },
            { label: "Media", min: "30", max: "49" },
            { label: "Difícil", min: "50", max: "69" },
            { label: "Muy difícil", min: "70", max: "" },
          ]}
        />
        <RangeFilter
          title="Coste por clic"
          {...cpcRangeFormat(money)}
          stops={CPC_STOPS}
          openEnded
          step="0.01"
          data={rows.map((row) =>
            row.cpc == null ? null : fromUsd(row.cpc, money),
          )}
          min={values.minCpc}
          max={values.maxCpc}
          onChange={(min, max) => onChange({ minCpc: min, maxCpc: max })}
        />

        <div className="o-fgroup">
          <div className="o-fgroup-h">
            <b>Intención de búsqueda</b>
            <span className="o-hint">
              {selectedIntents.length > 0
                ? `${selectedIntents.length} seleccionadas`
                : "Cualquiera"}
            </span>
            {selectedIntents.length > 0 ? (
              <button type="button" onClick={() => onChange({ intents: "" })}>
                Borrar
              </button>
            ) : null}
          </div>
          <div className="o-intents">
            {KEYWORD_INTENT_ORDER.filter(
              (intent) =>
                intent !== "unknown" || (intentCounts.get("unknown") ?? 0) > 0,
            ).map((intent) => {
              const on = selectedIntents.includes(intent);
              const count = intentCounts.get(intent) ?? 0;
              return (
                <button
                  key={intent}
                  type="button"
                  className="o-intent-opt"
                  aria-pressed={on}
                  disabled={count === 0 && !on}
                  onClick={() =>
                    onChange({
                      intents: toggleIntentFilter(values.intents, intent),
                    })
                  }
                >
                  <i
                    className="o-dot"
                    style={cssVars({ "--c": intentColor(intent) })}
                  />
                  {INTENT_LABEL[intent]}
                  <span className="o-n">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="o-filter-foot">
        <button
          type="button"
          className="o-btn o-btn-quiet o-sm"
          disabled={!hasAny}
          onClick={() => onChange(EMPTY_FILTERS)}
        >
          Borrar todo
        </button>
        <button
          type="button"
          className="o-btn o-btn-primary o-sm"
          aria-live="polite"
          onClick={onApply}
        >
          {shown === 0
            ? "Ninguna palabra clave coincide"
            : shown === rows.length
              ? `Mostrar las ${fmtInt(shown)} palabras clave`
              : `Mostrar ${fmtInt(shown)} de ${fmtInt(rows.length)} palabras clave`}
        </button>
      </div>
    </>
  );
}
