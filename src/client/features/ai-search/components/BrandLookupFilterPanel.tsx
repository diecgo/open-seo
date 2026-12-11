import { MinusIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import {
  fmtCompact,
  fmtInt,
  RangeFilter,
  Seg,
} from "@/client/components/optic";
import { formatPlatformLabel } from "@/client/features/ai-search/platformLabels";
import {
  EMPTY_DRAFT,
  type CitationDraft,
  type RangeSpec,
} from "./citationFilters";

export function BrandLookupFilterPanel({
  noun,
  values,
  onChange,
  onApply,
  shown,
  total,
  platforms,
  range,
  rangeData,
  placeholders,
}: {
  noun: { one: string; many: string; title: string };
  /** The draft being edited. */
  values: CitationDraft;
  onChange: (patch: Partial<CitationDraft>) => void;
  onApply: () => void;
  /** How many rows the draft would show, before it's applied. */
  shown: number;
  total: number;
  /** The platforms these rows come from. One platform needs no filter. */
  platforms: ("chat_gpt" | "google")[];
  range: RangeSpec;
  rangeData: (number | null)[];
  placeholders: { include: string; exclude: string };
}) {
  const hasAny = Object.values(values).some((value) => value.trim() !== "");
  return (
    <>
      <div className="o-pop-h">
        <b>Filtrar {noun.title}</b>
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
                  placeholder={placeholders.include}
                  aria-label="Incluir palabras, separadas por comas"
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
                  placeholder={placeholders.exclude}
                  aria-label="Excluir palabras, separadas por comas"
                  onChange={(event) =>
                    onChange({ exclude: event.target.value })
                  }
                />
              </span>
            </label>
          </div>
        </div>
        <RangeFilter
          title={range.title}
          stops={range.stops}
          openEnded
          data={rangeData}
          min={values.min}
          max={values.max}
          format={(n) => fmtCompact(n)}
          onChange={(min, max) => onChange({ min, max })}
          presets={range.presets}
        />
        {platforms.length > 1 ? (
          <div className="o-fgroup">
            <div className="o-fgroup-h">
              <b>Plataforma</b>
              <span className="o-hint">
                {values.platform
                  ? formatPlatformLabel(
                      values.platform === "google" ? "google" : "chat_gpt",
                    )
                  : "Cualquiera"}
              </span>
            </div>
            <Seg
              block
              label="Plataforma"
              value={values.platform || "all"}
              onChange={(value) =>
                onChange({ platform: value === "all" ? "" : value })
              }
              options={[
                { value: "all", label: "Todas" },
                { value: "chat_gpt", label: "ChatGPT" },
                { value: "google", label: "Google AI Overview" },
              ]}
            />
          </div>
        ) : null}
      </div>
      <div className="o-filter-foot">
        <button
          type="button"
          className="o-btn o-btn-quiet o-sm"
          disabled={!hasAny}
          onClick={() => onChange(EMPTY_DRAFT)}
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
            ? `No hay ${noun.many} que coincidan`
            : shown === total
              ? `Mostrar ${fmtInt(shown)} ${shown === 1 ? noun.one : noun.many}`
              : `Mostrar ${fmtInt(shown)} de ${fmtInt(total)} ${noun.many}`}
        </button>
      </div>
    </>
  );
}
