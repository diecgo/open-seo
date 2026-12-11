import { useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { WarningIcon, PlayIcon } from "@phosphor-icons/react";
import {
  getErrorCode,
  getStandardErrorMessage,
} from "@/client/lib/error-messages";
import { GetCreditsButton } from "@/client/features/billing/InsufficientCreditsError";
import { GlassDialog, JobMeter, Spinner } from "@/client/components/optic";
import {
  startLocalCheck,
  type getLocalTracker,
} from "@/serverFunctions/local-seo";
import { plural } from "./LocalParts";

type TrackerData = Awaited<ReturnType<typeof getLocalTracker>>;

// The workflow runs a keyword's points in waves of six live searches, each
// wave ~3-5 s, so a check takes about five seconds per wave.
function checkDurationLabel(keywords: number, points: number) {
  const seconds = keywords * Math.ceil(points / 6) * 5;
  return seconds < 60
    ? "menos de un minuto"
    : `unos ${Math.ceil(seconds / 60)} minuto${seconds > 60 ? "s" : ""}`;
}

/** A check in progress, where "Comprobar ahora" was. */
export function CheckMeter({
  data,
  checkId,
}: {
  data: TrackerData;
  checkId: string;
}) {
  const { estimate, scans } = data;
  const done = scans
    .filter((scan) => scan.checkId === checkId)
    .reduce((total, scan) => total + (scan.summary?.completed ?? 0), 0);
  return (
    <JobMeter
      label="Comprobando"
      done={done}
      total={estimate.searches}
      unit="búsquedas"
      title={`Comprobando ${plural(estimate.keywords, "palabra clave", "palabras clave")} desde ${plural(estimate.points, "punto")}. Suele tardar ${checkDurationLabel(estimate.keywords, estimate.points)}.`}
    />
  );
}

/** Asks before a check: what runs, how long it takes, what it costs. */
export function CheckDialog({
  projectId,
  data,
  onClose,
  onStarted,
}: {
  projectId: string;
  data: TrackerData;
  onClose: () => void;
  onStarted: () => void;
}) {
  const { tracker, estimate } = data;
  const queryClient = useQueryClient();
  // One id per dialog, so a double click can't start two checks.
  const [requestId] = useState(() => uuidv4());
  const start = useMutation({
    mutationFn: () =>
      startLocalCheck({
        data: {
          projectId,
          trackerId: tracker.id,
          requestId,
          maxCostCredits: estimate.costCredits,
        },
      }),
    // The error shows inside the dialog.
    meta: { errorToast: false },
    onSuccess: async () => {
      onStarted();
      await queryClient.invalidateQueries({
        queryKey: ["localSeo", projectId],
      });
    },
  });
  const outOfCredits = getErrorCode(start.error) === "INSUFFICIENT_CREDITS";
  // Credits are $0.001, so three decimals show the exact maximum.
  const cost = estimate.costUsd.toLocaleString("es-ES", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  });
  return (
    <GlassDialog
      className="o-area-local-seo"
      title={`¿Comprobar ${plural(estimate.keywords, "palabra clave", "palabras clave")}?`}
      description={`Buscamos en Google Maps desde el móvil en cada punto de la zona de ${tracker.title}.`}
      onClose={onClose}
      busy={start.isPending}
      actions={
        <>
          <button
            type="button"
            className="o-btn o-btn-quiet"
            disabled={start.isPending}
            onClick={onClose}
          >
            Cancelar
          </button>
          {outOfCredits ? (
            <GetCreditsButton />
          ) : (
            <button
              type="button"
              className="o-btn o-btn-primary"
              disabled={start.isPending}
              onClick={() => start.mutate()}
            >
              {start.isPending ? (
                <Spinner size="xs" />
              ) : (
                <PlayIcon aria-hidden />
              )}
              Lanzar comprobación
            </button>
          )}
        </>
      }
    >
      <dl className="o-ls-sum">
        <div>
          <dt>Búsquedas</dt>
          <dd className="o-tnum">
            {estimate.keywords} palabras clave × {estimate.points} puntos ={" "}
            <b>{estimate.searches.toLocaleString("es-ES")}</b>
          </dd>
        </div>
        <div>
          <dt>Duración</dt>
          <dd>{checkDurationLabel(estimate.keywords, estimate.points)}</dd>
        </div>
        <div>
          <dt>Coste máximo</dt>
          <dd>
            <b className="o-tnum">{cost}</b>
          </dd>
        </div>
      </dl>
      {start.isError ? (
        <p className="o-error-strip o-ls-strip" role="alert">
          <WarningIcon aria-hidden />
          <span>
            {getStandardErrorMessage(
              start.error,
              "No se ha podido iniciar la comprobación. Vuelve a intentarlo.",
            )}
          </span>
        </p>
      ) : null}
    </GlassDialog>
  );
}
