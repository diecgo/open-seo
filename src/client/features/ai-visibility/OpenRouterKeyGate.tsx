import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { KeyIcon } from "@phosphor-icons/react";
import { Btn, btnClass, Panel } from "@/client/components/optic";
import { QueryError } from "@/client/components/QueryState";
import { useSamAccess } from "@/client/features/sam/useSamAccess";
import { GateFrame } from "@/client/features/projects/GateFrame";

/**
 * AI visibility setup researches the brand and suggests prompts through
 * OpenRouter, so a self-hosted install without a key would only fail after
 * the user starts research. Ask for the key first (hosted always has one).
 */
export function OpenRouterKeyGate({
  projectId,
  children,
}: {
  projectId: string;
  children: ReactNode;
}) {
  const access = useSamAccess(projectId);
  if (access.status === "ready") return children;
  if (access.status === "checking") return null;
  if (access.status === "error")
    return (
      <QueryError
        error={access.error}
        fallback="No se pudo comprobar la clave de API de OpenRouter."
        onRetry={access.onRetry}
        isRetrying={access.isRetrying}
      />
    );
  return (
    <GateFrame>
      <Panel labelledBy="openrouter-key-title">
        <div className="o-msg o-msg-page">
          <span className="o-ic o-warn">
            <KeyIcon aria-hidden />
          </span>
          <h3 id="openrouter-key-title">
            Añade una clave de API de OpenRouter
          </h3>
          <p>
            La visibilidad en IA usa OpenRouter para investigar tu marca y
            sugerirte los prompts que merece la pena seguir, para que no tengas
            que escribirlos tú. Los resultados del seguimiento, lo que responden
            de verdad ChatGPT y otros modelos de IA, vienen de tu cuenta de
            DataForSEO.
          </p>
          <p>
            Crea una clave en OpenRouter, configúrala como{" "}
            <code>OPENROUTER_API_KEY</code>, reinicia OpenSEO y confírmala aquí.
            La{" "}
            <Link to="/help/openrouter-api-key">
              guía de configuración de la clave de API de OpenRouter
            </Link>{" "}
            explica los pasos para cada despliegue.
          </p>
          <div className="o-actions">
            <Btn
              variant="primary"
              pending={access.isRefetching}
              onClick={access.onRetry}
            >
              Confirmar clave API
            </Btn>
            <a
              href="https://openrouter.ai/settings/keys"
              target="_blank"
              rel="noreferrer"
              className={btnClass("secondary")}
            >
              Abrir claves de OpenRouter
            </a>
          </div>
        </div>
      </Panel>
    </GateFrame>
  );
}
