import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { everyAppAccountQueryOptions } from "@/client/features/every-app/everyAppAccountQueries";
import { z } from "zod";
import { ArrowUpRightIcon } from "@phosphor-icons/react";
import { getClientAuthMode } from "@/lib/auth-mode";
import { captureClientEvent } from "@/client/lib/posthog";
import {
  agentUpdatePrompt,
  getAgentSetupPrompt,
} from "@/client/features/ai-mcp/agentSetupPrompt";
import { AgentList } from "@/client/features/ai-mcp/AgentList";
import { CopyButton } from "@/client/components/optic";
import {
  NavSeg,
  navLinkActive,
  Note,
  Row,
  Section,
  WorkspacePage,
} from "@/client/features/settings/optic/layout";
import { pageHead } from "@/client/lib/pageHead";

const DOCS_URL = "https://openseo.so/docs/agent-setup";

const COACH_DOCS_URL = "https://openseo.so/docs/skills/seo-coach";
const SKILLS = [
  ["seo-coach", "Te explica dónde estás y elige tu siguiente paso."],
  [
    "seo-project-setup",
    "Guarda tus objetivos, competidores y páginas clave como contexto compartido.",
  ],
  [
    "seo-audit",
    "Auditoría del sitio en una página, centrada en una sola acción para esta semana.",
  ],
  [
    "ai-visibility-audit",
    "Encuentra los pocos cambios con más probabilidades de que te citen en las respuestas de IA.",
  ],
  [
    "ai-prompt-research",
    "Descubre qué pregunta la gente a ChatGPT sobre tu mercado y a quién cita.",
  ],
  [
    "keyword-research",
    "Encuentra oportunidades de palabras clave a partir de unos pocos temas semilla.",
  ],
  [
    "keyword-clustering",
    "Agrupa las palabras clave por intención y las asigna a páginas.",
  ],
  ["competitive-landscape", "Muestra quién gana en tu mercado y por qué."],
  [
    "competitor-analysis",
    "Estudia las palabras clave, el contenido y los backlinks de un competidor.",
  ],
  [
    "link-prospecting",
    "Encuentra oportunidades de enlaces y redacta los mensajes de contacto.",
  ],
  [
    "local-seo",
    "Audita un perfil de Google Business y la visibilidad en Maps.",
  ],
  [
    "seo-report",
    "Guarda cualquiera de los anteriores como informe en tu página de Informes.",
  ],
];

const aiSearchSchema = z.object({
  // Active tab. Omitted for the default "setup" tab.
  tab: z.enum(["skills"]).optional().catch(undefined),
});

export const Route = createFileRoute("/_app/ai")({
  head: () => pageHead("Configurar agente"),
  validateSearch: aiSearchSchema,
  component: AiPage,
});

const everyApp = getClientAuthMode() === "everyapp";

function AiPage() {
  const { tab = "setup" } = Route.useSearch();

  return (
    <WorkspacePage
      title="Configurar agente"
      description="La forma más potente de usar OpenSEO es a través del agente de IA que ya usas. Configúralo una vez y pregúntale lo que quieras."
      nav={
        <NavSeg label="Agent setup sections">
          <Link
            to="/ai"
            search={{}}
            replace
            activeOptions={{ exact: true, includeSearch: true }}
            activeProps={navLinkActive}
          >
            Configura tu agente
          </Link>
          <Link
            to="/ai"
            search={{ tab: "skills" }}
            replace
            activeOptions={{ exact: true, includeSearch: true }}
            activeProps={navLinkActive}
          >
            Skills
          </Link>
        </NavSeg>
      }
    >
      {tab === "skills" ? (
        <SkillsList />
      ) : everyApp ? (
        <EveryAppAgentSetup />
      ) : (
        <AgentSetup />
      )}
    </WorkspacePage>
  );
}

function CoachTip() {
  return (
    <p className="o-ws-foot-note">
      Una vez conectado, pide a tu agente que use{" "}
      <a
        href={COACH_DOCS_URL}
        target="_blank"
        rel="noreferrer"
        className="o-ws-link"
      >
        SEO Coach
      </a>{" "}
      para que te ayude a elegir qué hacer después.
    </p>
  );
}

function AgentSetup() {
  const origin = window.location.origin;
  const mcpUrl = `${origin}/mcp`;
  const prompt = getAgentSetupPrompt(origin);
  return (
    <>
      <Section
        title="Conecta tu agente"
        description="Pega el prompt de configuración en tu agente para conectar OpenSEO e instalar sus skills de SEO. Te guiará en los pasos manuales."
        footer={<CoachTip />}
      >
        <div className="o-ws-agent-setup">
          <AgentList />
          <div className="o-ws-agent-actions">
            <CopyButton
              variant="primary"
              size="lg"
              value={prompt}
              label="Copiar prompt de configuración"
              successMessage="Prompt de configuración copiado"
              onCopy={() => captureClientEvent("mcp:setup_prompt_copy")}
            />
            <a
              href={`${DOCS_URL}#set-up-your-agent`}
              target="_blank"
              rel="noreferrer"
              className="o-btn o-btn-quiet"
            >
              Instrucciones de configuración
              <ArrowUpRightIcon aria-hidden />
            </a>
          </div>
        </div>
      </Section>

      <Section
        title="Actualiza tus skills"
        description="¿Ya está conectado? Pega el prompt de actualización en tu agente para tener las últimas skills de OpenSEO sin perder tu configuración de conexión ni tus cambios personales."
      >
        <div className="o-ws-agent-actions o-ws-agent-update">
          <CopyButton
            size="md"
            value={agentUpdatePrompt}
            label="Copiar prompt de actualización"
            successMessage="Prompt de actualización copiado"
            onCopy={() => captureClientEvent("mcp:update_prompt_copy")}
          />
          <a
            href={`${DOCS_URL}#update-your-skills`}
            target="_blank"
            rel="noreferrer"
            className="o-btn o-btn-quiet"
          >
            Instrucciones de actualización
            <ArrowUpRightIcon aria-hidden />
          </a>
        </div>
      </Section>

      <Section title="Datos de conexión">
        <Row label="URL del servidor MCP">
          <div className="o-ws-url">
            <code>{mcpUrl}</code>
            <CopyButton
              value={mcpUrl}
              successMessage="URL de MCP copiada"
              label="Copiar URL de MCP"
              variant="quiet"
              iconOnly
              onCopy={() => captureClientEvent("mcp:setup_url_copy")}
            />
          </div>
        </Row>
        {getClientAuthMode() === "cloudflare_access" ? (
          <div className="o-ws-row-note">
            <Note>
              Esta instancia está detrás de Cloudflare Access, así que los
              clientes MCP se conectan mediante Managed OAuth en tu aplicación
              de Access. Si un cliente ve una página de inicio de sesión en vez
              de conectarse, comprueba que Managed OAuth está activado.{" "}
              <a
                href="https://github.com/every-app/open-seo/blob/main/docs/SELF_HOSTING_CLOUDFLARE_OPERATIONS.md#through-cloudflare-access"
                target="_blank"
                rel="noreferrer"
              >
                Guía de configuración
              </a>
            </Note>
          </div>
        ) : null}
      </Section>
    </>
  );
}

function SkillsList() {
  return (
    <Section
      title="Skills"
      count={SKILLS.length}
      description={
        <>
          {everyApp ? (
            <>
              Instálalas con <code>npx skills add every-app/open-seo</code>.
            </>
          ) : (
            "El prompt de configuración las instala."
          )}{" "}
          Ejecuta una por su nombre cuando quieras un informe completo en vez de
          una respuesta rápida.
        </>
      }
      flush
    >
      <ul className="o-ws-skills">
        {SKILLS.map(([name, blurb]) => (
          <li key={name}>
            <a
              href={`https://openseo.so/docs/skills/${name}`}
              target="_blank"
              rel="noreferrer"
            >
              <code>/{name}</code>
              <span>{blurb}</span>
              <ArrowUpRightIcon aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const EVERY_APP_SKILLS_COMMAND = "npx skills add every-app/open-seo";

/**
 * Behind Every App the agent connects to the gateway's MCP address, which
 * covers every app on it; OpenSEO serves no MCP of its own here. The skills
 * install on their own.
 */
function EveryAppAgentSetup() {
  const gatewayUrl = useQuery(everyAppAccountQueryOptions()).data?.gatewayUrl;
  return (
    <>
      <Section
        title="Conecta tu agente a Every App"
        description="Every App tiene una sola dirección para tu agente, que cubre OpenSEO y tus otras apps. Conéctala una vez."
      >
        {gatewayUrl ? (
          <Row label="URL del servidor MCP">
            <div className="o-ws-url">
              <code>{gatewayUrl}/mcp</code>
              <CopyButton
                value={`${gatewayUrl}/mcp`}
                successMessage="URL de MCP copiada"
                label="Copiar URL de MCP"
                variant="quiet"
                iconOnly
              />
            </div>
          </Row>
        ) : null}
      </Section>

      <Section
        title="Instala las skills de SEO"
        description="Ejecuta esto en un terminal para añadir las skills de OpenSEO a tu agente. Usan OpenSEO a través de tu conexión con Every App."
        footer={<CoachTip />}
      >
        <Row label="Comando">
          <div className="o-ws-url">
            <code>{EVERY_APP_SKILLS_COMMAND}</code>
            <CopyButton
              value={EVERY_APP_SKILLS_COMMAND}
              successMessage="Comando copiado"
              label="Copiar comando"
              variant="quiet"
              iconOnly
            />
          </div>
        </Row>
      </Section>
    </>
  );
}
