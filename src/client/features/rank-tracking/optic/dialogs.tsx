import { fmtUsd } from "@/client/lib/money";
import { ConfirmAction, fmtInt } from "@/client/components/optic";
import { devicesCount, RANK_CHECK_DURATION_COPY } from "@/shared/rank-tracking";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";

/* Confirmations for the rank-tracking pages: one question, what happens, two buttons. */

export function RemoveDialog({
  open,
  count,
  pending,
  onConfirm,
  onClose,
}: {
  open: boolean;
  count: number;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  const noun = count === 1 ? "palabra clave" : "palabras clave";
  return (
    <ConfirmAction
      title={`¿Dejar de seguir ${count} ${noun}?`}
      confirmLabel={`Quitar ${count} ${noun}`}
      pending={pending}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      Salen de la tabla y de las próximas comprobaciones. Su historial de
      posiciones se conserva.
    </ConfirmAction>
  );
}

export function CheckDialog({
  open,
  keywordCount,
  devices,
  costUsd,
  isScheduled,
  pending,
  onConfirm,
  onClose,
}: {
  open: boolean;
  keywordCount: number;
  devices: RankTrackingConfig["devices"];
  /** Server estimate; it prices each keyword's text (operators cost 5x). */
  costUsd: number | undefined;
  isScheduled: boolean;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  const dc = devicesCount(devices);
  const noun = keywordCount === 1 ? "palabra clave" : "palabras clave";
  return (
    <ConfirmAction
      className="o-area-rank-tracking"
      title={`¿Comprobar ahora ${keywordCount} ${noun}?`}
      confirmLabel="Iniciar comprobación"
      tone="default"
      pending={pending}
      onConfirm={onConfirm}
      onClose={onClose}
      extra={
        <dl className="rt-cost">
          <div>
            <dt>Comprobaciones</dt>
            <dd>
              {keywordCount} {noun} × {dc}{" "}
              {dc === 1 ? "dispositivo" : "dispositivos"}
            </dd>
          </div>
          {costUsd != null ? (
            <div>
              <dt>Coste máximo</dt>
              <dd>{fmtUsd(costUsd)}</dd>
            </div>
          ) : null}
        </dl>
      }
    >
      {RANK_CHECK_DURATION_COPY}
      {isScheduled ? " Tus comprobaciones programadas no cambian." : null}
    </ConfirmAction>
  );
}

export function RefreshStatsDialog({
  open,
  keywordCount,
  onConfirm,
  onClose,
}: {
  open: boolean;
  keywordCount: number;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <ConfirmAction
      title="¿Actualizar métricas de las palabras clave?"
      confirmLabel="Actualizar métricas"
      tone="default"
      onConfirm={onConfirm}
      onClose={onClose}
    >
      Obtiene nuevos datos de volumen, dificultad y CPC para{" "}
      {keywordCount === 1 ? "la" : "las"} {fmtInt(keywordCount)}{" "}
      {keywordCount === 1 ? "palabra clave seguida" : "palabras clave seguidas"}
      . Cada palabra clave usa créditos. Las posiciones no cambian.
    </ConfirmAction>
  );
}

export function ArchiveDialog({
  target,
  pending,
  onConfirm,
  onClose,
}: {
  target: { id: string; domain: string } | null;
  pending: boolean;
  onConfirm: (id: string) => void;
  onClose: () => void;
}) {
  if (!target) return null;
  return (
    <ConfirmAction
      title={`¿Archivar ${target.domain}?`}
      confirmLabel="Archivar dominio"
      pending={pending}
      onConfirm={() => onConfirm(target.id)}
      onClose={onClose}
    >
      Las comprobaciones programadas se detienen y el dominio sale de esta
      lista. Su historial de posiciones se conserva.
    </ConfirmAction>
  );
}
