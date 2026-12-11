import { Link } from "@tanstack/react-router";
import { SparkleIcon } from "@phosphor-icons/react";
import { SamGate } from "./SamScreens";

/**
 * Shown on the chat route until the user opts into Sam. Sam is the OpenSEO
 * MCP plus skills wrapped in an in-app chat; the agents people already use
 * run that same toolset with a more mature harness, so the primary action
 * points there and Sam is the explicit fallback.
 */
export function SamBetaGate({ onContinue }: { onContinue: () => void }) {
  return (
    <SamGate
      icon={SparkleIcon}
      title="Sam está en beta"
      actions={
        <>
          <Link className="o-btn o-btn-primary" to="/ai">
            Configura tu agente
          </Link>
          <button
            type="button"
            className="o-btn o-btn-quiet"
            onClick={onContinue}
          >
            Usar Sam igualmente
          </button>
        </>
      }
    >
      <p>
        Sam es el MCP y las skills de OpenSEO dentro de una ventana de chat. El
        agente que ya usas, como Claude Code, ChatGPT, Grok Bot o Hermes,
        ejecuta esas mismas herramientas en un entorno mucho más capaz. Te
        recomendamos usar OpenSEO allí.
      </p>
      <p>
        Puedes usar Sam igualmente, pero está en una fase temprana y aún tiene
        fallos.
      </p>
    </SamGate>
  );
}
