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
          <h3 id="openrouter-key-title">Añade una clave de API de OpenRouter</h3>
          <p>
            AI visibility uses OpenRouter to research your brand and suggest the
            prompts worth tracking, so you don&apos;t have to write them
            yourself. The tracking results, what ChatGPT and other AI engines
            actually answer, come from your DataForSEO account.
          </p>
          <p>
            Create a key on OpenRouter, set it as{" "}
            <code>OPENROUTER_API_KEY</code>, restart OpenSEO, then confirm here.
            The{" "}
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
              Confirm API key
            </Btn>
            <a
              href="https://openrouter.ai/settings/keys"
              target="_blank"
              rel="noreferrer"
              className={btnClass("secondary")}
            >
              Open OpenRouter keys
            </a>
          </div>
        </div>
      </Panel>
    </GateFrame>
  );
}
