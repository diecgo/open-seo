import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/client/components/ui/dialog";
import { fmtInt, Spinner, Switch } from "@/client/components/optic";
import {
  refreshSavedKeywordMetrics,
  saveKeywords,
} from "@/serverFunctions/keywords";

/** saveKeywords takes at most this many keywords per call. */
const SAVE_CHUNK_SIZE = 500;

/** Most keywords one import takes; stats for them are fetched in one call. */
const MAX_IMPORT_KEYWORDS = 2000;

/**
 * One keyword per line. A pasted CSV keeps its first column, and a header
 * named "keyword" is skipped.
 */
function parseKeywordList(text: string): string[] {
  const seen = new Set<string>();
  const keywords: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const keyword = (line.split(/[,\t]/)[0] ?? "")
      .trim()
      .replace(/^"(.*)"$/, "$1")
      .trim();
    const key = keyword.toLocaleLowerCase();
    if (!keyword || key === "keyword" || key === "keywords" || seen.has(key))
      continue;
    seen.add(key);
    keywords.push(keyword);
  }
  return keywords;
}

/** Paste a list of keywords into this project's saved keywords. */
export function ImportKeywordsDialog({
  projectId,
  onClose,
}: {
  projectId: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [tag, setTag] = useState("");
  const [fetchStats, setFetchStats] = useState(true);
  const listId = useId();
  const tagId = useId();
  const statsId = useId();
  const statsNoteId = useId();

  const importMutation = useMutation({
    mutationFn: async (input: {
      keywords: string[];
      tag: string | null;
      fetchStats: boolean;
    }) => {
      const savedKeywordIds: string[] = [];
      for (let i = 0; i < input.keywords.length; i += SAVE_CHUNK_SIZE) {
        const result = await saveKeywords({
          data: {
            projectId,
            keywords: input.keywords.slice(i, i + SAVE_CHUNK_SIZE),
            tags: input.tag ? [input.tag] : undefined,
          },
        });
        savedKeywordIds.push(...result.savedKeywordIds);
      }
      if (input.fetchStats && savedKeywordIds.length > 0) {
        await refreshSavedKeywordMetrics({
          data: { projectId, savedKeywordIds },
        });
      }
      return savedKeywordIds.length;
    },
    onSuccess: (count) => {
      onClose();
      toast.success(
        `${count === 1 ? "Importada" : "Importadas"} ${count} ${count === 1 ? "palabra clave" : "palabras clave"}`,
      );
    },
    // Saved chunks stay saved when a later step fails, so refresh either way.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ["savedKeywords", projectId] }),
  });
  const pending = importMutation.isPending;

  const keywords = parseKeywordList(text);
  const tooMany = keywords.length > MAX_IMPORT_KEYWORDS;
  const canImport = !pending && keywords.length > 0 && !tooMany;
  const noun = keywords.length === 1 ? "palabra clave" : "palabras clave";

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent
        className="o-area-saved-keywords o-sk-dialog gap-0 p-0 sm:max-w-lg"
        showCloseButton={false}
      >
        <div className="o-sk-dialog-head">
          <DialogTitle className="o-sk-dialog-title">
            Importar palabras clave
          </DialogTitle>
          <DialogDescription className="o-dialog-body">
            Pega una palabra clave por línea o un CSV con las palabras clave en
            la primera columna. Se guardan con el país y el idioma de este
            proyecto.
          </DialogDescription>
        </div>
        <div className="o-sk-form">
          <div className="o-sk-form-field">
            <label className="o-sk-label" htmlFor={listId}>
              Palabras clave
            </label>
            <textarea
              id={listId}
              className="o-sk-textarea"
              rows={8}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={
                "mejores zapatillas de running\nzapatillas para pie plano"
              }
            />
            <p
              className={tooMany ? "o-sk-field-hint o-bad" : "o-sk-field-hint"}
              aria-live="polite"
            >
              {tooMany
                ? `${fmtInt(keywords.length)} palabras clave. Importa hasta ${fmtInt(MAX_IMPORT_KEYWORDS)} cada vez.`
                : keywords.length === 0
                  ? "Se omiten los duplicados y la fila de cabecera «keyword»."
                  : `${fmtInt(keywords.length)} ${noun} para importar`}
            </p>
          </div>
          <div className="o-sk-form-field">
            <label className="o-sk-label" htmlFor={tagId}>
              Etiqueta <span className="o-sk-optional">opcional</span>
            </label>
            <span className="o-field">
              <input
                id={tagId}
                value={tag}
                maxLength={64}
                onChange={(event) => setTag(event.target.value)}
                placeholder="Lista del cliente"
              />
            </span>
          </div>
          <div className="o-toggle-row o-sk-toggle">
            <label htmlFor={statsId}>
              <b>Obtener ahora volumen, dificultad y CPC</b>
              <small id={statsNoteId}>
                {fetchStats
                  ? "Consume créditos por cada palabra clave."
                  : "Se guardan sin datos hasta que actualices las métricas."}
              </small>
            </label>
            <Switch
              id={statsId}
              checked={fetchStats}
              onCheckedChange={setFetchStats}
              aria-describedby={statsNoteId}
            />
          </div>
        </div>
        <div className="o-dialog-actions o-sk-dialog-foot">
          <button
            type="button"
            className="o-btn o-btn-quiet"
            disabled={pending}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="o-btn o-btn-primary"
            disabled={!canImport}
            onClick={() =>
              importMutation.mutate({
                keywords,
                tag: tag.trim() || null,
                fetchStats,
              })
            }
          >
            {pending ? <Spinner size="xs" /> : null}
            {pending
              ? "Importando"
              : keywords.length > 0 && !tooMany
                ? `Importar ${fmtInt(keywords.length)} ${noun}`
                : "Importar"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
