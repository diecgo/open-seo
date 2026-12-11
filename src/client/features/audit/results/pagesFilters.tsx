import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { FunnelSimpleIcon } from "@phosphor-icons/react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/client/components/ui/popover";
import { fmtInt } from "@/client/components/optic";
import { getAuditPages } from "@/serverFunctions/audit";
import {
  EMPTY_PAGES_FILTERS,
  toPagesQuery,
  type PagesFilters,
} from "@/client/features/audit/results/AuditResultsTableFilterLogic";
import type { AuditRef } from "@/client/features/audit/results/issueData";
import {
  ChoiceGroup,
  NumberRange,
  type FilterChip,
} from "@/client/features/audit/results/filterParts";

const STATUS_CHOICES = [
  { value: "all", label: "Cualquiera" },
  { value: "ok", label: "2xx" },
  { value: "redirect", label: "3xx" },
  { value: "error", label: "4xx y 5xx" },
  { value: "missing", label: "Sin estado" },
] as const;

const FETCH_CHOICES = [
  { value: "all", label: "Cualquiera" },
  { value: "ok", label: "Leída" },
  { value: "error", label: "Fallida" },
  { value: "blocked", label: "Bloqueada" },
  { value: "rate_limited", label: "Limitada por frecuencia" },
] as const;

const ALT_CHOICES = [
  { value: "all", label: "Cualquiera" },
  { value: "yes", label: "Sin texto alternativo" },
  { value: "no", label: "Todas con texto alternativo" },
] as const;

function labelOf<T extends string>(
  choices: readonly { value: T; label: string }[],
  value: T,
) {
  return choices.find((choice) => choice.value === value)?.label ?? value;
}

function rangeLabel(min: string, max: string, unit: string) {
  if (min && max) return `${min}–${max}${unit}`;
  if (min) return `${min}${unit}+`;
  return `hasta ${max}${unit}`;
}

export function chipsFor(
  filters: PagesFilters,
  set: (patch: Partial<PagesFilters>) => void,
): FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.status !== "all")
    chips.push({
      id: "status",
      name: "Estado",
      value: labelOf(STATUS_CHOICES, filters.status),
      clear: () => set({ status: "all" }),
    });
  if (filters.fetchClass !== "all")
    chips.push({
      id: "fetch",
      name: "Rastreo",
      value: labelOf(FETCH_CHOICES, filters.fetchClass),
      clear: () => set({ fetchClass: "all" }),
    });
  if (filters.missingAlt !== "all")
    chips.push({
      id: "alt",
      name: "Imágenes",
      value: labelOf(ALT_CHOICES, filters.missingAlt),
      clear: () => set({ missingAlt: "all" }),
    });
  if (filters.minWords || filters.maxWords)
    chips.push({
      id: "words",
      name: "Palabras",
      value: rangeLabel(filters.minWords, filters.maxWords, ""),
      clear: () => set({ minWords: "", maxWords: "" }),
    });
  if (filters.minResponseMs || filters.maxResponseMs)
    chips.push({
      id: "speed",
      name: "Respuesta",
      value: rangeLabel(filters.minResponseMs, filters.maxResponseMs, " ms"),
      clear: () => set({ minResponseMs: "", maxResponseMs: "" }),
    });
  return chips;
}

export function PagesFilterSheet({
  auditRef,
  filters,
  hasChips,
  totalCount,
  onApply,
}: {
  auditRef: AuditRef;
  filters: PagesFilters;
  hasChips: boolean;
  totalCount: number;
  onApply: (filters: PagesFilters) => void;
}) {
  const [open, setOpen] = useState(false);
  // The sheet edits a draft; the table changes when it closes.
  const [draft, setDraft] = useState(filters);
  const set = (patch: Partial<PagesFilters>) =>
    setDraft((current) => ({ ...current, ...patch }));
  const countQuery = useQuery({
    queryKey: ["audit-pages-count", auditRef, draft],
    enabled: open,
    placeholderData: keepPreviousData,
    queryFn: async () =>
      (
        await getAuditPages({
          data: { ...auditRef, ...toPagesQuery(draft), page: 1, pageSize: 1 },
        })
      ).totalCount,
  });
  const shown = countQuery.data;
  const draftChips = chipsFor(draft, set).length;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setDraft(filters);
          // Bring the table up first, so the sheet opens under its button.
          document
            .querySelector(".o-area-audit .o-report")
            ?.scrollIntoView({ block: "start", behavior: "instant" });
        } else onApply(draft);
        setOpen(next);
      }}
    >
      <PopoverTrigger
        render={
          <button
            type="button"
            className="o-btn o-btn-quiet o-sm"
            data-filter-trigger
          />
        }
      >
        <FunnelSimpleIcon aria-hidden />
        {hasChips ? "Editar filtros" : "Filtrar"}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        className="o-pop o-area-audit-pop o-sheet gap-0"
      >
        <div className="o-pop-h">
          <b>Filtrar páginas</b>
          <span>Se aplica al cerrar</span>
        </div>
        <div className="o-sheet-body">
          <ChoiceGroup
            title="Estado"
            choices={STATUS_CHOICES}
            value={draft.status}
            onChange={(status) => set({ status })}
          />
          <ChoiceGroup
            title="Resultado del rastreo"
            choices={FETCH_CHOICES}
            value={draft.fetchClass}
            onChange={(fetchClass) => set({ fetchClass })}
          />
          <ChoiceGroup
            title="Imágenes"
            choices={ALT_CHOICES}
            value={draft.missingAlt}
            onChange={(missingAlt) => set({ missingAlt })}
          />
          <NumberRange
            title="Palabras"
            min={draft.minWords}
            max={draft.maxWords}
            onChange={(minWords, maxWords) => set({ minWords, maxWords })}
          />
          <NumberRange
            title="Tiempo de respuesta"
            unit="ms"
            min={draft.minResponseMs}
            max={draft.maxResponseMs}
            onChange={(minResponseMs, maxResponseMs) =>
              set({ minResponseMs, maxResponseMs })
            }
          />
        </div>
        <div className="o-filter-foot">
          <button
            type="button"
            className="o-btn o-btn-quiet o-sm"
            disabled={draftChips === 0}
            onClick={() =>
              setDraft({ ...EMPTY_PAGES_FILTERS, query: draft.query })
            }
          >
            Borrar todo
          </button>
          <button
            type="button"
            className="o-btn o-btn-primary o-sm"
            aria-live="polite"
            onClick={() => {
              onApply(draft);
              setOpen(false);
            }}
          >
            {shown == null
              ? "Ver páginas"
              : shown === 0
                ? "Ninguna página coincide"
                : shown === totalCount
                  ? `Ver las ${fmtInt(shown)} páginas`
                  : `Ver ${fmtInt(shown)} de ${fmtInt(totalCount)} páginas`}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

const GHOST = [44, 30, 52, 38, 48, 34];

export function PagesGhost() {
  return (
    <div
      className="o-tbl o-skeleton o-pages-ghost"
      aria-busy
      aria-label="Cargando páginas"
    >
      {GHOST.map((width, index) => (
        <div key={index} className="o-row" aria-hidden>
          <span className="o-cell">
            <span className="o-ghost" style={{ width: `${width}%` }} />
          </span>
          <span className="o-cell">
            <span className="o-ghost" style={{ width: 34, height: 14 }} />
          </span>
          <span className="o-cell">
            <span className="o-ghost" style={{ width: `${width + 20}%` }} />
          </span>
          <span className="o-cell">
            <span
              className="o-ghost"
              style={{ width: 40, marginLeft: "auto" }}
            />
          </span>
        </div>
      ))}
    </div>
  );
}
