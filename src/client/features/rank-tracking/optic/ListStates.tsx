import { plural } from "./positions";
import {
  WarningIcon,
  PlusIcon,
  ArrowClockwiseIcon,
  TrendUpIcon,
} from "@phosphor-icons/react";
import {
  Panel,
  SectionMessage,
  Spinner,
  StartSteps,
} from "@/client/components/optic";
import { GetCreditsButton } from "@/client/features/billing/InsufficientCreditsError";
import { useCreditBalance } from "@/client/features/billing/useCreditBalance";
import { Notice } from "./cells";

export function RetryButton({
  busy,
  onClick,
}: {
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="o-btn o-btn-secondary o-sm"
      disabled={busy}
      onClick={onClick}
    >
      {busy ? <Spinner size="xs" /> : <ArrowClockwiseIcon aria-hidden />}
      Reintentar
    </button>
  );
}

/** A spent auto-reload budget holds credits back, so it isn't "sin créditos". */
export function CreditsSkipNotice({ count }: { count: number }) {
  const { autoReloadState } = useCreditBalance();
  const reason =
    autoReloadState === "budget_spent"
      ? "se ha agotado tu presupuesto mensual de recarga automática"
      : "te has quedado sin créditos";
  return (
    <Notice
      tone="warn"
      icon={WarningIcon}
      title={`${count === 1 ? "Se ha omitido" : "Se han omitido"} ${plural(count, "comprobación programada", "comprobaciones programadas")}`}
      action={<GetCreditsButton />}
    >
      porque {reason}.
    </Notice>
  );
}

/** First visit: the action, then what rank tracking does in three steps. */
export function StartPanel({ onAddDomain }: { onAddDomain: () => void }) {
  return (
    <Panel labelledBy="rt-start-title">
      <SectionMessage
        size="page"
        icon={TrendUpIcon}
        title="Sigue tus posiciones en Google"
        titleId="rt-start-title"
        actions={
          <button
            type="button"
            className="o-btn o-btn-primary"
            onClick={onAddDomain}
          >
            <PlusIcon aria-hidden />
            Añadir dominio
          </button>
        }
      />
      <StartSteps
        steps={[
          {
            title: "Añade un dominio",
            body: "Elige el país, la ciudad y los dispositivos que comprobar.",
          },
          {
            title: "Elige palabras clave",
            body: "Te sugerimos las que ya posicionan para el sitio.",
          },
          {
            title: "Mira qué ha cambiado",
            body: "Cada comprobación muestra subidas, bajadas y el historial completo.",
          },
        ]}
      />
    </Panel>
  );
}
