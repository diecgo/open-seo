import { useState } from "react";
import { ArrowClockwiseIcon, UploadSimpleIcon } from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/client/components/ui/dialog";
import { fmtInt, Spinner } from "@/client/components/optic";

/**
 * The page's own actions: bring in a list, or refresh every keyword's numbers
 * (paid, so it asks first).
 */
export function SavedKeywordsHeadActions({
  total,
  refreshing,
  onImport,
  onRefreshMetrics,
}: {
  /** Every saved keyword in the project; null while it loads. */
  total: number | null;
  refreshing: boolean;
  onImport: () => void;
  onRefreshMetrics: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <button
        type="button"
        className="o-btn o-btn-quiet o-sm"
        onClick={onImport}
      >
        <UploadSimpleIcon aria-hidden />
        Importar
      </button>
      <button
        type="button"
        className="o-btn o-btn-quiet o-sm"
        title={
          refreshing
            ? "Actualizando métricas…"
            : "Obtener de nuevo volumen, dificultad y CPC de todas las palabras guardadas"
        }
        // Busy, not disabled: the spinner stays at full strength.
        aria-busy={refreshing}
        disabled={total === null}
        onClick={() => {
          if (!refreshing) setConfirming(true);
        }}
      >
        {refreshing ? (
          <Spinner size="xs" />
        ) : (
          <ArrowClockwiseIcon aria-hidden />
        )}
        Actualizar métricas
      </button>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent
          className="o-area-saved-keywords o-sk-dialog gap-0 p-0 sm:max-w-md"
          showCloseButton={false}
        >
          <div className="o-sk-dialog-head">
            <DialogTitle className="o-sk-dialog-title">
              Update stats for {fmtInt(total ?? 0)}{" "}
              {total === 1 ? "keyword" : "keywords"}?
            </DialogTitle>
            <DialogDescription className="o-dialog-body">
              Se obtendrán de nuevo el volumen, la dificultad y el CPC de todas
              las palabras guardadas de este proyecto, incluidas las que ocultan
              los filtros. Cada palabra clave consume créditos.
            </DialogDescription>
          </div>
          <div className="o-dialog-actions o-sk-dialog-foot">
            <button
              type="button"
              className="o-btn o-btn-quiet"
              onClick={() => setConfirming(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="o-btn o-btn-primary"
              onClick={() => {
                setConfirming(false);
                onRefreshMetrics();
              }}
            >
              Actualizar métricas
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
