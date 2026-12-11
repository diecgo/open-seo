import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  WarningIcon,
  ClockIcon,
  CreditCardIcon,
  LockIcon,
} from "@phosphor-icons/react";
import { useHostedPlanGate } from "@/client/features/billing/HostedPlanGate";
import { GetCreditsButton } from "@/client/features/billing/InsufficientCreditsError";
import { getScheduledRankChecksPaused } from "@/serverFunctions/rank-tracking";
import { SUBSCRIBE_ROUTE } from "@/shared/billing";
import {
  isOutOfCreditsRunError,
  isUnsupportedLocationRunError,
  RANK_CHECK_DELAYED_ERROR,
} from "@/shared/rank-tracking";
import type { useRankRunPolling } from "../useRankRunPolling";
import { ExternalTextLink, Notice, WHAT_CHANGED_URL } from "./cells";

/**
 * Shown while ops has paused scheduled checks during a provider outage. Free
 * plans never run scheduled checks, so they get the upgrade notice instead.
 */
export function ScheduledChecksPausedNotice({
  hasScheduledCheck,
}: {
  hasScheduledCheck: boolean;
}) {
  const affected = useHostedPlanGate() === "paid" && hasScheduledCheck;
  const { data: paused } = useQuery({
    queryKey: ["scheduledRankChecksPaused"],
    queryFn: () => getScheduledRankChecksPaused(),
    enabled: affected,
  });
  if (!affected || !paused) return null;
  return (
    <Notice
      tone="warn"
      icon={WarningIcon}
      title="Las comprobaciones programadas están en pausa"
    >
      mientras nuestro proveedor de datos de posiciones se recupera de una
      caída. Se pondrán al día solas cuando vuelva.
    </Notice>
  );
}

export function FreePlanNotice() {
  return (
    <Notice
      tone="warn"
      icon={LockIcon}
      title="En el plan gratuito no se comprueban las posiciones."
      action={
        <Link
          className="o-btn o-btn-secondary o-sm"
          to={SUBSCRIBE_ROUTE}
          search={{ upgrade: true }}
        >
          Mejorar plan
        </Link>
      }
    />
  );
}

/** What the latest check needs you to know: running, delayed, stale, failed or incomplete. */
export function RunNotice({
  run,
}: {
  run: ReturnType<typeof useRankRunPolling>;
}) {
  if (!run) return null;

  if (run.maybeStale) {
    return (
      <Notice
        tone="warn"
        icon={WarningIcon}
        title="Esta comprobación ha dejado de responder."
      >
        Puedes iniciar una nueva para sustituirla.
      </Notice>
    );
  }
  if (run.isDelayed) {
    return (
      <Notice
        tone="warn"
        icon={ClockIcon}
        title="Esta comprobación va con retraso"
      >
        porque nuestro proveedor de datos de búsqueda va lento. Seguimos
        esperando hasta 6 horas, y puedes salir de esta página.
      </Notice>
    );
  }
  if (run.status === "pending" || run.status === "running") {
    return (
      <Notice
        icon={ClockIcon}
        title="Esta comprobación tarda alrededor de una hora"
      >
        porque los resultados de Google han sido poco fiables últimamente.
        Puedes salir de esta página mientras se ejecuta.{" "}
        <ExternalTextLink href={WHAT_CHANGED_URL}>
          Lee qué ha cambiado
        </ExternalTextLink>
      </Notice>
    );
  }
  if (run.status === "failed" && isOutOfCreditsRunError(run.errorMessage)) {
    return (
      <Notice
        tone="bad"
        icon={CreditCardIcon}
        title="Tu última comprobación de posiciones no se ha ejecutado."
        action={<GetCreditsButton />}
      >
        No había créditos suficientes.
      </Notice>
    );
  }
  if (
    run.status === "failed" &&
    isUnsupportedLocationRunError(run.errorMessage)
  ) {
    return (
      <Notice
        tone="bad"
        icon={WarningIcon}
        title="Tu última comprobación de posiciones no se ha ejecutado."
      >
        {run.errorMessage}
      </Notice>
    );
  }
  if (
    run.status === "failed" &&
    run.errorMessage === RANK_CHECK_DELAYED_ERROR
  ) {
    return (
      <Notice
        tone="warn"
        icon={WarningIcon}
        title="No hemos podido terminar tu última comprobación."
      >
        Nuestro proveedor de datos de búsqueda no devolvió los resultados de
        Google en 6 horas. Vuelve a intentarlo más tarde.
      </Notice>
    );
  }
  if (run.status === "failed") {
    return (
      <Notice
        tone="warn"
        icon={WarningIcon}
        title="No hemos podido terminar tu última comprobación."
      >
        Últimamente los resultados de Google han sido poco fiables para todas
        las herramientas de seguimiento de posiciones. Vuelve a intentarlo más
        tarde.{" "}
        <ExternalTextLink href={WHAT_CHANGED_URL}>
          Lee qué ha cambiado
        </ExternalTextLink>
      </Notice>
    );
  }
  // A completed run only has an error message when some checks have no result.
  if (run.status === "completed" && run.errorMessage) {
    return (
      <Notice
        tone="warn"
        icon={WarningIcon}
        title="No se han podido comprobar algunas palabras clave."
      >
        Últimamente los resultados de Google han sido poco fiables para todas
        las herramientas de seguimiento de posiciones, así que estas muestran su
        última posición conocida.{" "}
        <ExternalTextLink href={WHAT_CHANGED_URL}>
          Lee qué ha cambiado
        </ExternalTextLink>
      </Notice>
    );
  }
  return null;
}
