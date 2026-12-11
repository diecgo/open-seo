import { Link } from "@tanstack/react-router";
import {
  CopyIcon,
  LayoutIcon,
  ChatCenteredTextIcon,
  PlugIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Panel, PanelHead, Spinner } from "@/client/components/optic";
import { copyText } from "@/client/lib/clipboard";

/** Prompts that make an agent write and save a report. */
const PROMPTS = [
  {
    text: "Audit my site and save the findings as a report",
    note: "Auditoría SEO",
  },
  {
    text: "Compare my site with my biggest competitor and save a report",
    note: "Análisis de la competencia",
  },
  {
    text: "Find keywords I could rank for and save a report",
    note: "Investigación de palabras clave",
  },
];

const GHOST_TITLES = [58, 44, 66, 38, 52];

/** The list's shape while it loads, so nothing jumps when it arrives. */
export function ReportsLoading() {
  return (
    <Panel className="o-results">
      <PanelHead title="Todos los informes" />
      <div className="o-load-line o-rp-load" role="status">
        <Spinner />
        <span>Cargando informes</span>
      </div>
      <div className="o-tbl o-skeleton o-rp-ghost" aria-hidden>
        {GHOST_TITLES.map((width, index) => (
          <div key={index} className="o-row">
            <span className="o-cell o-rp-title">
              <span className="o-ghost" style={{ width: 16, height: 16 }} />
              <span className="o-ghost" style={{ width: `${width}%` }} />
            </span>
            <span className="o-cell">
              <span className="o-ghost" style={{ width: 96 }} />
            </span>
            <span className="o-cell o-rp-ghost-by">
              <span className="o-ghost" style={{ width: 88 }} />
            </span>
            <span className="o-cell">
              <span
                className="o-ghost"
                style={{ width: 64, marginLeft: "auto" }}
              />
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/** No reports yet: how they get here, and the prompts that make one. */
export function ReportsStart({ projectId }: { projectId: string }) {
  const copy = async (text: string) => {
    try {
      await copyText(text);
      toast.success("Prompt copiado. Pégalo en tu agente.");
    } catch {
      toast.error("No se ha podido copiar al portapapeles");
    }
  };
  return (
    <div className="o-start o-rp-start">
      <section className="o-panel o-thick o-cast" aria-labelledby="ask-title">
        <div className="o-sub-head">
          <h2 className="o-sub-title o-rp-sub" id="ask-title">
            <ChatCenteredTextIcon aria-hidden />
            Pide un informe a tu agente
          </h2>
        </div>
        <ul className="o-tiles">
          {PROMPTS.map((prompt) => (
            <li key={prompt.text}>
              <button
                type="button"
                className="o-tile o-rp-prompt"
                title="Copiar este prompt"
                onClick={() => void copy(prompt.text)}
              >
                <ChatCenteredTextIcon aria-hidden />
                <span className="o-tile-main">
                  <b>{prompt.text}</b>
                  <small>{prompt.note}</small>
                </span>
                <CopyIcon className="o-rp-copy" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section
        className="o-panel o-thick o-cast o-rp-connect"
        aria-labelledby="connect-title"
      >
        <div className="o-sub-head">
          <h2 className="o-sub-title o-rp-sub" id="connect-title">
            <PlugIcon aria-hidden />
            Conecta tu agente
          </h2>
        </div>
        <p className="o-rp-lede">
          Los informes los crea el agente que ya usas, como Claude Code, Codex o
          ChatGPT, cuando lo conectas a OpenSEO.
        </p>
        <div className="o-rp-actions">
          <Link className="o-btn o-btn-primary" to="/ai">
            Configura tu agente
          </Link>
        </div>
        <div className="o-rp-aside">
          <h3 className="o-sub-title o-rp-sub">
            <LayoutIcon aria-hidden />
            Plantillas
          </h3>
          <p className="o-rp-lede">
            Para los informes que envías a menudo, una plantilla le dice al
            agente para quién son, qué secciones tienen y qué tono usar.
          </p>
          <div className="o-rp-actions">
            <Link
              className="o-btn o-btn-secondary o-sm"
              to="/p/$projectId/reports/templates"
              params={{ projectId }}
            >
              Crear una plantilla
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
