import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Checkbox, Spinner } from "@/client/components/optic";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/client/components/ui/dialog";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { addTrackingKeywords } from "@/serverFunctions/rank-tracking";
import { MAX_TRACKED_KEYWORD_LENGTH } from "@/shared/rank-tracking";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";

export type AddKeywordsResult = {
  added: number;
  overLimit?: { limit: number; notAdded: number };
  checkTriggered: boolean;
  checkScheduledSoon: boolean;
};

function parseLines(text: string) {
  return [
    ...new Set(
      text
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    ),
  ];
}

/** Paste keywords, one per line. They join the tracker and its next check. */
export function AddKeywordsDialog({
  open,
  config,
  projectId,
  onClose,
  onAdded,
}: {
  open: boolean;
  config: RankTrackingConfig;
  projectId: string;
  onClose: () => void;
  onAdded: (result: AddKeywordsResult) => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        className="o-area-rank-tracking rt-dialog gap-5 p-6 sm:max-w-lg"
        showCloseButton={false}
      >
        {open ? (
          <AddKeywordsForm
            config={config}
            projectId={projectId}
            onClose={onClose}
            onAdded={onAdded}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function AddKeywordsForm({
  config,
  projectId,
  onClose,
  onAdded,
}: {
  config: RankTrackingConfig;
  projectId: string;
  onClose: () => void;
  onAdded: (result: AddKeywordsResult) => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const lines = parseLines(text);
  const tooLong = lines.filter(
    (line) => line.length > MAX_TRACKED_KEYWORD_LENGTH,
  );
  const mutation = useMutation({
    mutationFn: (keywords: string[]) =>
      addTrackingKeywords({
        data: { projectId, configId: config.id, keywords, matchCase },
      }),
    onSuccess: onAdded,
  });

  const submit = () => {
    if (lines.length === 0 || tooLong.length > 0 || mutation.isPending) return;
    mutation.mutate(lines);
  };

  return (
    <form
      className="rt-form"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="rt-dialog-head">
        <DialogTitle>Añadir palabras clave</DialogTitle>
        <DialogDescription className="o-dialog-body">
          A {config.domain}. Se comprueban en la próxima ejecución.
        </DialogDescription>
      </div>
      <div className="rt-field">
        <label className="rt-label" htmlFor={`${id}-kw`}>
          Palabras clave
        </label>
        <textarea
          id={`${id}-kw`}
          className="rt-textarea"
          rows={7}
          autoFocus
          placeholder={
            "mejores zapatillas de running\nzapatillas para pie plano"
          }
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              submit();
            }
          }}
          aria-describedby={`${id}-hint`}
          aria-invalid={tooLong.length > 0 || undefined}
        />
        <p
          className="rt-hint"
          id={`${id}-hint`}
          data-tone={tooLong.length > 0 ? "bad" : undefined}
        >
          {tooLong.length > 0
            ? `Las palabras clave pueden tener ${MAX_TRACKED_KEYWORD_LENGTH} caracteres como máximo. ${tooLong.length === 1 ? "Una es más larga" : `${tooLong.length} son más largas`}.`
            : lines.length > 0
              ? `${lines.length} ${lines.length === 1 ? "palabra clave" : "palabras clave"}, una por línea.`
              : "Una por línea."}
        </p>
      </div>
      {/* The checkbox stops its own clicks, so the row toggles only once. */}
      <div
        className="rt-check-row"
        title="Google puede devolver resultados distintos para un nombre de marca con mayúsculas"
        onClick={() => setMatchCase((current) => !current)}
      >
        <Checkbox
          label="Respetar mayúsculas"
          checked={matchCase}
          onChange={(next) => setMatchCase(next)}
        />
        <span>
          <b>Respetar mayúsculas</b>
          <small>Seguir tal como se escribe, sin pasar a minúsculas.</small>
        </span>
      </div>
      {mutation.isError ? (
        <p className="rt-hint" data-tone="bad" role="alert">
          {getStandardErrorMessage(
            mutation.error,
            "No se han podido añadir estas palabras clave.",
          )}
        </p>
      ) : null}
      <div className="o-dialog-actions">
        <button type="button" className="o-btn o-btn-quiet" onClick={onClose}>
          Cancelar
        </button>
        <button
          type="submit"
          className="o-btn o-btn-primary"
          disabled={
            lines.length === 0 || tooLong.length > 0 || mutation.isPending
          }
        >
          {mutation.isPending ? <Spinner size="xs" /> : null}
          {lines.length > 1
            ? `Añadir ${lines.length} palabras clave`
            : "Añadir palabra clave"}
        </button>
      </div>
    </form>
  );
}
