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
  ["keyword-research", "Finds keyword opportunities from a few seed topics."],
  ["keyword-clustering", "Groups keywords by intent and maps them to pages."],
  ["competitive-landscape", "Maps who wins in your market and why."],
  [
    "competitor-analysis",
    "Studies one competitor's keywords, content, and backlinks.",
  ],
  ["link-prospecting", "Finds link prospects and drafts outreach."],
  ["local-seo", "Audits a Google Business Profile and Maps visibility."],
  ["seo-report", "Saves any of the above as a report on your Reports page."],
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
      Once connected, ask your agent to use{" "}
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
        description="Paste the setup prompt into your agent to connect OpenSEO and install its SEO skills. It will guide you through any manual steps."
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
        description="Already connected? Paste the update prompt into your agent to get the latest OpenSEO skills while preserving your connection settings and personal edits."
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

      <Section title="Connection details">
        <Row label="MCP server URL">
          <div className="o-ws-url">
            <code>{mcpUrl}</code>
            <CopyButton
              value={mcpUrl}
              successMessage="URL de MCP copiada"
              label="Copy MCP URL"
              variant="quiet"
              iconOnly
              onCopy={() => captureClientEvent("mcp:setup_url_copy")}
            />
          </div>
        </Row>
        {getClientAuthMode() === "cloudflare_access" ? (
          <div className="o-ws-row-note">
            <Note>
              This instance is behind Cloudflare Access, so MCP clients connect
              through Managed OAuth on your Access application. If a client gets
              a login page instead of connecting, check that Managed OAuth is
              on.{" "}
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
              Install them with <code>npx skills add every-app/open-seo</code>.
            </>
          ) : (
            "El prompt de configuración las instala."
          )}{" "}
          Run one by name when you want a full report instead of a quick answer.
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
        description="Every App has one address for your agent, and it covers OpenSEO and your other apps. Connect it once."
      >
        {gatewayUrl ? (
          <Row label="MCP server URL">
            <div className="o-ws-url">
              <code>{gatewayUrl}/mcp</code>
              <CopyButton
                value={`${gatewayUrl}/mcp`}
                successMessage="URL de MCP copiada"
                label="Copy MCP URL"
                variant="quiet"
                iconOnly
              />
            </div>
          </Row>
        ) : null}
      </Section>

      <Section
        title="Instala las skills de SEO"
        description="Run this in a terminal to add OpenSEO's skills to your agent. They use OpenSEO through your Every App connection."
        footer={<CoachTip />}
      >
        <Row label="Command">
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
