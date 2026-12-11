import { useState } from "react";
import { CopyIcon, FileTextIcon, FloppyDiskIcon } from "@phosphor-icons/react";
import { SelectionDock, Spinner } from "@/client/components/optic";
import { copyQueries, useSaveQueriesAsKeywords } from "./actions";
import type { Report } from "./SearchPerformanceColumns";
import { TrackRankingsMenu } from "./TrackRankingsMenu";
import { WeeklyReviewDraft } from "./WeeklyReviewDraft";

/** What to do with the opportunities you picked: copy, save, or track them. */
export function OpportunityDock({
  projectId,
  report,
  picked,
  onPickedChange,
}: {
  projectId: string;
  /** The connected report: its opportunities and the period they cover. */
  report: Report | undefined;
  picked: Set<string>;
  onPickedChange: (next: Set<string>) => void;
}) {
  const opportunities = report?.strikingDistance ?? [];
  const range = report?.range;
  const queries = [...picked];
  const clear = () => onPickedChange(new Set());
  const save = useSaveQueriesAsKeywords(projectId, clear);
  const [drafting, setDrafting] = useState(false);
  return (
    <>
      <SelectionDock
        count={picked.size}
        total={opportunities.length}
        noun={{ one: "consulta seleccionada", many: "consultas seleccionadas" }}
        onSelectAll={() =>
          onPickedChange(new Set(opportunities.map((row) => row.query)))
        }
        onClear={clear}
      >
        <button
          type="button"
          className="o-btn o-btn-quiet"
          onClick={() => void copyQueries(queries)}
        >
          <CopyIcon aria-hidden />
          <span className="o-t">Copiar</span>
        </button>
        <button
          type="button"
          className="o-btn o-btn-quiet"
          disabled={save.isPending}
          onClick={() => save.mutate(queries)}
        >
          {save.isPending ? (
            <Spinner size="xs" />
          ) : (
            <FloppyDiskIcon aria-hidden />
          )}
          <span className="o-t">Guardar como palabras clave</span>
        </button>
        <TrackRankingsMenu
          projectId={projectId}
          queries={queries}
          onAdded={clear}
        />
        {range ? (
          <button
            type="button"
            className="o-btn o-btn-quiet"
            onClick={() => setDrafting(true)}
          >
            <FileTextIcon aria-hidden />
            <span className="o-t">Preparar revisión SEO</span>
          </button>
        ) : null}
      </SelectionDock>
      {drafting && range ? (
        <WeeklyReviewDraft
          projectId={projectId}
          range={range}
          rows={opportunities.filter((row) => picked.has(row.query))}
          onClose={() => setDrafting(false)}
        />
      ) : null}
    </>
  );
}
