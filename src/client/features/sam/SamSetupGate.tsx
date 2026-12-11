import { Link } from "@tanstack/react-router";
import {
  ArrowSquareOutIcon,
  ShieldWarningIcon,
  WrenchIcon,
} from "@phosphor-icons/react";
import { Spinner } from "@/client/components/optic";
import { isEveryAppClientAuthMode } from "@/lib/auth-mode";
import { SamGate } from "./SamScreens";

export function SamSetupGate({
  errorMessage,
  isRefetching,
  onRetry,
}: {
  errorMessage: string | null;
  isRefetching: boolean;
  onRetry: () => void;
}) {
  return (
    <SamGate
      icon={WrenchIcon}
      tone="warn"
      title="Activa las funciones de IA"
      actions={
        <>
          <button
            type="button"
            className="o-btn o-btn-primary"
            disabled={isRefetching}
            onClick={onRetry}
          >
            {isRefetching ? <Spinner size="xs" /> : null}
            Confirmar clave API
          </button>
          <a
            className="o-btn o-btn-secondary"
            href="https://openrouter.ai/settings/keys"
            target="_blank"
            rel="noreferrer"
          >
            Abrir claves de OpenRouter
            <ArrowSquareOutIcon aria-hidden />
          </a>
        </>
      }
    >
      {isEveryAppClientAuthMode() ? (
        <p>
          Sam, el agente de IA de OpenSEO dentro de la app, usa OpenRouter a
          través de tu gateway de Every App. Un administrador crea una clave en
          OpenRouter y la configura en el gateway con{" "}
          <code>pnpm everyapp secret set OPENROUTER_API_KEY</code>; después, la
          confirma aquí.
        </p>
      ) : (
        <p>
          Sam, el agente de IA de OpenSEO dentro de la app, necesita una clave
          API de OpenRouter. Crea una clave en OpenRouter, configúrala como la
          variable de entorno <code>OPENROUTER_API_KEY</code>, reinicia OpenSEO
          y confírmala aquí.
        </p>
      )}
      <p className="o-sam-gate-note">
        Tienes instrucciones paso a paso para cada tipo de despliegue en la{" "}
        <Link to="/help/openrouter-api-key">
          guía de configuración de la clave de API de OpenRouter
        </Link>
        .
      </p>
      {errorMessage ? (
        <div className="o-notice" role="alert">
          <ShieldWarningIcon aria-hidden />
          <span>{errorMessage}</span>
        </div>
      ) : null}
    </SamGate>
  );
}
