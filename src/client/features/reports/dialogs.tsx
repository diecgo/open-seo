import { useId } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CopyIcon, ArrowSquareOutIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/client/components/ui/dialog";
import { ConfirmAction, Switch } from "@/client/components/optic";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { formatRelativeTime } from "@/client/lib/relative-time";
import {
  shareReport,
  unshareReport,
  type ReportListItem,
} from "@/serverFunctions/reports";
import { sharePath } from "@/shared/report-share";
import { reportQueryKey, reportsQueryKey } from "./shared";
import { copyText } from "@/client/lib/clipboard";

/** Reports have no version history and no undo, so deletes are confirmed by name. */
export function DeleteReportDialog({
  title,
  pending,
  onClose,
  onConfirm,
}: {
  title: string;
  pending: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ConfirmAction
      title={`¿Eliminar «${title}»?`}
      confirmLabel="Eliminar informe"
      pending={pending}
      onClose={onClose}
      onConfirm={onConfirm}
    >
      El informe y cualquier enlace público a él desaparecen para siempre. No se
      puede deshacer.
    </ConfirmAction>
  );
}

/**
 * The public-link toggle. The link is built from the browser's own origin, so
 * the same report shares correctly from app.openseo.so and from a self-hosted
 * hostname without the server knowing either.
 */
export function ShareReportDialog({
  report,
  onClose,
}: {
  report: Pick<
    ReportListItem,
    "id" | "projectId" | "title" | "shareToken" | "sharedAt"
  >;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const id = useId();
  const { projectId, id: reportId } = report;
  // Share and unshare in one mutation, keyed by the state the toggle is moving
  // to. The response goes straight into the report query so the link shows
  // without waiting for a refetch; the list is invalidated because its rows
  // carry the same metadata.
  const mutation = useMutation({
    meta: { errorToast: false },
    mutationFn: (shared: boolean) =>
      shared
        ? shareReport({ data: { projectId, reportId } })
        : unshareReport({ data: { projectId, reportId } }),
    onSuccess: (result) => {
      // No client event: the service captures report:shared and
      // report:unshared server-side, and a second one would double the count.
      queryClient.setQueryData(
        reportQueryKey(projectId, reportId),
        (previous: ReportListItem | undefined) =>
          previous ? { ...previous, ...result } : previous,
      );
      void queryClient.invalidateQueries({
        queryKey: reportsQueryKey(projectId),
      });
    },
  });
  const shared = Boolean(report.shareToken);
  const url = report.shareToken
    ? `${window.location.origin}${sharePath(report.shareToken)}`
    : "";

  const copy = async () => {
    try {
      await copyText(url);
      toast.success("Enlace copiado");
    } catch {
      toast.error("No se ha podido copiar al portapapeles");
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="o-area-reports-pop gap-5 p-6 sm:max-w-lg"
        showCloseButton={false}
      >
        <div className="flex min-w-0 flex-col gap-1.5">
          <DialogTitle className="o-rp-dlg-title">
            Compartir informe
          </DialogTitle>
          <DialogDescription className="o-dialog-body truncate">
            {report.title}
          </DialogDescription>
        </div>

        <div className="o-rp-share">
          <div className="o-toggle-row">
            <span>
              <b id={`${id}-label`}>Enlace público</b>
              <small id={`${id}-help`}>
                {shared
                  ? "Cualquiera con el enlace puede leerlo. No hace falta iniciar sesión."
                  : "Solo los miembros de tu organización pueden abrirlo. Un enlace que ya estaba abierto puede seguir cargando hasta un minuto."}
              </small>
            </span>
            {/* The toggle follows the click while the request is in flight;
                a switch that sits in its old position reads as broken. */}
            <Switch
              id={id}
              aria-labelledby={`${id}-label`}
              aria-describedby={`${id}-help`}
              checked={mutation.isPending ? mutation.variables : shared}
              disabled={mutation.isPending}
              onCheckedChange={(checked) => mutation.mutate(checked)}
            />
          </div>

          {shared ? (
            <div className="o-rp-share-link">
              <div className="o-rp-share-row">
                <div className="o-field">
                  <input
                    readOnly
                    value={url}
                    aria-label="Enlace para compartir"
                    onFocus={(event) => event.target.select()}
                  />
                </div>
                <a
                  className="o-btn o-btn-secondary o-icon-btn"
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Abrir enlace"
                  title="Abrir enlace"
                >
                  <ArrowSquareOutIcon aria-hidden />
                </a>
                <button
                  type="button"
                  className="o-btn o-btn-primary"
                  onClick={() => void copy()}
                >
                  <CopyIcon aria-hidden />
                  Copiar enlace
                </button>
              </div>
              <p className="o-rp-share-note">
                Muestra la última versión guardada. Oculto para los buscadores.
                {report.sharedAt
                  ? ` Enlace creado ${formatRelativeTime(report.sharedAt)}.`
                  : ""}
              </p>
            </div>
          ) : null}
        </div>

        {/* In place rather than a toast: the message belongs next to the
            toggle that would not move. */}
        {mutation.isError ? (
          <p className="o-rp-error" role="alert">
            {getStandardErrorMessage(
              mutation.error,
              "No se pudo actualizar el uso compartido",
            )}
          </p>
        ) : null}

        <div className="o-dialog-actions">
          <button type="button" className="o-btn o-btn-quiet" onClick={onClose}>
            Hecho
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
