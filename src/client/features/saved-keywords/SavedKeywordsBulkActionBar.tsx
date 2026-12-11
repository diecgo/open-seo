import { CopyIcon, TagIcon, TrashIcon } from "@phosphor-icons/react";
import {
  copyLines,
  ExportMenu,
  fmtInt,
  SelectionDock,
} from "@/client/components/optic";
import type { SavedKeywordRow } from "@/types/keywords";
import type { SavedKeywordsExportFormat } from "./useSavedKeywordsExport";

/** The selection bar: tag, export, copy or delete the selected keywords. */
export function SavedKeywordsDock({
  selectedRows,
  pageCount,
  onTag,
  onExport,
  onDelete,
  onClear,
}: {
  selectedRows: SavedKeywordRow[];
  /** Rows on this page: the most a selection can hold. */
  pageCount: number;
  onTag: () => void;
  onExport: (format: SavedKeywordsExportFormat) => void;
  onDelete: () => void;
  onClear: () => void;
}) {
  const count = selectedRows.length;
  return (
    <SelectionDock count={count} total={pageCount} onClear={onClear}>
      <button type="button" className="o-btn o-btn-quiet" onClick={onTag}>
        <TagIcon aria-hidden />
        <span className="o-t">Etiquetar</span>
      </button>
      <ExportMenu
        trigger="dock"
        label={`Exportar ${fmtInt(count)} ${count === 1 ? "palabra clave seleccionada" : "palabras clave seleccionadas"}`}
        onExport={onExport}
      />
      <button
        type="button"
        className="o-btn o-btn-quiet"
        onClick={() => void copyLines(selectedRows.map((row) => row.keyword))}
      >
        <CopyIcon aria-hidden />
        <span className="o-t">Copiar</span>
      </button>
      <span className="o-bar-sep" aria-hidden />
      <button
        type="button"
        className="o-btn o-btn-quiet o-btn-danger"
        onClick={onDelete}
      >
        <TrashIcon aria-hidden />
        <span className="o-t">Eliminar</span>
      </button>
    </SelectionDock>
  );
}
