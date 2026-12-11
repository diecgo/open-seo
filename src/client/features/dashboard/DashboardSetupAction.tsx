import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ONE_CLICK_INSTALLS } from "@/client/features/ai-mcp/agentInstalls";
import { getAgentSetupPrompt } from "@/client/features/ai-mcp/agentSetupPrompt";
import {
  AGENT_SETUP_DESCRIPTION,
  AGENT_SETUP_DOCS_URL,
} from "@/client/features/ai-mcp/AgentSetupPanel";
import { CreateProjectModal } from "@/client/features/projects/CreateProjectModal";
import { InviteTeammateModal } from "@/client/features/team/InviteTeammateModal";
import { Collapsible } from "@base-ui/react/collapsible";
import { CaretRightIcon } from "@phosphor-icons/react";
import { organizationContextQueryOptions } from "@/client/features/team/organizationQueries";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { captureClientEvent } from "@/client/lib/posthog";
import { usesBetterAuthClient } from "@/lib/auth-mode";
import { hasOrgPermission } from "@/lib/org-permissions";
import { listMcpConnections } from "@/serverFunctions/mcp-connections";
import type { DashboardSetupStep } from "@/types/schemas/dashboard";
import { parseResearchTarget } from "@/shared/researchScope";
import { CopyButton } from "@/client/components/optic";

const projectPrompt = `Use OpenSEO to set up a separate project for each website below. List my existing projects first and reuse matches so you don’t create duplicates. Set the country and language for each site, and ask me about anything missing.

Sustituye esta lista por mis sitios web:
- Project name — website — country — language`;

export function DashboardSetupAction({
  step,
  projectId,
  domain,
  onComplete,
}: {
  step: DashboardSetupStep;
  projectId: string;
  domain: string | null;
  onComplete: () => void;
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [showModal, setShowModal] = useState(false);
  const org = useQuery(organizationContextQueryOptions());
  // Research steps open the page with the user's input already applied, so
  // the research runs on arrival and completes the step.
  if (step === "competitor")
    return (
      <StepInputForm
        description="Explora el dominio de un competidor para descubrir los temas por los que posiciona y los sitios que lo enlazan."
        label="Sitio web del competidor"
        placeholder="competitor.com"
        submitLabel="Explorar competidor"
        validate={validateDomain}
        onSubmit={(value) => {
          onComplete();
          void navigate({
            to: "/p/$projectId/domain",
            params: { projectId },
            search: { domain: parseDomain(value) },
          });
        }}
      />
    );
  if (step === "keywords")
    return (
      <StepInputForm
        description="Empieza con una palabra clave que describa lo que ofreces. Obtendrás búsquedas relacionadas con volumen y dificultad."
        label="Palabra clave semilla"
        placeholder="p. ej., zapatillas de running"
        submitLabel="Obtener ideas de palabras clave"
        validate={(value) =>
          value.trim() ? undefined : "Introduce una palabra clave para empezar"
        }
        onSubmit={(value) => {
          onComplete();
          void navigate({
            to: "/p/$projectId/keywords",
            params: { projectId },
            search: { q: value.trim() },
          });
        }}
      />
    );
  if (step === "audit")
    return (
      <StepInputForm
        description="Rastrea tu sitio para encontrar enlaces rotos, etiquetas ausentes y páginas que los buscadores no pueden indexar. Puedes ajustar el tamaño del rastreo antes de empezar."
        label="URL del sitio"
        placeholder="https://example.com"
        defaultValue={domain ? `https://${domain}` : ""}
        submitLabel="Configurar auditoría"
        validate={validateDomain}
        onSubmit={(value) => {
          onComplete();
          void navigate({
            to: "/p/$projectId/audit",
            params: { projectId },
            search: { url: value.trim() },
          });
        }}
      />
    );
  if (step === "mcp")
    return (
      <div className="o-dash-action">
        <p>{AGENT_SETUP_DESCRIPTION}</p>
        <div className="o-dash-action-row">
          <CopyButton
            variant="primary"
            value={getAgentSetupPrompt(
              typeof window === "undefined"
                ? "https://app.openseo.so"
                : window.location.origin,
            )}
            label="Copiar prompt de configuración"
            successMessage="Prompt de configuración copiado"
            onCopy={() =>
              captureClientEvent("onboarding:setup_prompt_copy", {
                source: "dashboard",
              })
            }
          />
          <a
            className="o-btn o-btn-quiet o-sm"
            href={AGENT_SETUP_DOCS_URL}
            target="_blank"
            rel="noreferrer"
          >
            Configuración manual
          </a>
        </div>
      </div>
    );
  if (step === "skills") return <DashboardSkillsAction domain={domain} />;

  const canManage =
    org.data &&
    hasOrgPermission(
      org.data.role,
      step === "project" ? { project: ["create"] } : { invitation: ["create"] },
    );
  if (!canManage)
    return (
      <div className="o-dash-action">
        <p>
          {org.isPending
            ? "Comprobando permisos del espacio de trabajo…"
            : org.isError
              ? getStandardErrorMessage(org.error)
              : "Pide ayuda con este paso a un propietario o administrador de la organización."}
        </p>
      </div>
    );
  if (step === "project")
    return (
      <div className="o-dash-action">
        <p>
          Mantén la investigación, las posiciones y las conexiones de cada sitio
          web en su propio proyecto. Usa el selector de proyectos de la barra
          anytime.
        </p>
        <div className="o-dash-action-row">
          <button
            type="button"
            className="o-btn o-btn-primary o-sm"
            onClick={() => setShowModal(true)}
          >
            Crear otro proyecto
          </button>
        </div>
        <Collapsible.Root className="o-dash-disclose o-dash-boxed">
          <Collapsible.Trigger className="o-dash-disclose-t">
            <CaretRightIcon className="o-chev" aria-hidden />
            ¿Tienes una lista de sitios web? Deja que tu agente los configure.
          </Collapsible.Trigger>
          <Collapsible.Panel className="o-dash-disclose-body">
            <p>
              <Link to="/ai" className="o-dash-inline-link">
                Conecta tu agente
              </Link>
              y pega este prompt con tu lista de sitios web.
            </p>
            <pre className="o-dash-prompt">{projectPrompt}</pre>
            <div className="o-dash-action-row">
              <CopyButton
                value={projectPrompt}
                label="Copiar prompt de proyectos"
                successMessage="Prompt de proyectos copiado"
              />
            </div>
          </Collapsible.Panel>
        </Collapsible.Root>
        {showModal && (
          <CreateProjectModal onClose={() => setShowModal(false)} />
        )}
      </div>
    );
  return (
    <div className="o-dash-action">
      <p>
        Invita a un compañero a tu espacio de trabajo para compartir proyectos,
        results.
      </p>
      <div className="o-dash-action-row">
        <button
          type="button"
          className="o-btn o-btn-primary o-sm"
          onClick={() => setShowModal(true)}
        >
          Invitar a un compañero
        </button>
      </div>
      {showModal && (
        <InviteTeammateModal
          onClose={() => setShowModal(false)}
          onInvited={() => {
            void queryClient.invalidateQueries({
              queryKey: ["organization-team"],
            });
            void queryClient.invalidateQueries({
              queryKey: ["dashboardActivation"],
            });
          }}
        />
      )}
    </div>
  );
}

function getSkillsSetupPrompt(domain: string | null) {
  const site = domain ? ` para ${domain}` : "";
  return `Comprueba si tengo las skills de OpenSEO configuradas en este agente. Si no, guíame para instalarlas con https://openseo.so/docs/skills/setup. Después recomiéndame la skill de OpenSEO más útil para probar primero${site} y enséñame a usarla.`;
}

function DashboardSkillsAction({ domain }: { domain: string | null }) {
  const connections = useQuery({
    queryKey: ["mcpConnections"],
    queryFn: () => listMcpConnections(),
    enabled: usesBetterAuthClient(),
  });
  const grants = connections.data ?? [];
  const chats = ONE_CLICK_INSTALLS.filter(({ agent }) =>
    grants.some((grant) => grant.webChat === agent),
  );
  const prompt = getSkillsSetupPrompt(domain);

  return (
    <div className="o-dash-action o-wide">
      <p>
        Las skills guían a tu agente por flujos de SEO completos y guardan los
        as reports.{" "}
        {chats.length > 0
          ? "Abre un chat para comprobar tu configuración de skills y elegir una para probar."
          : "Pega este prompt en tu agente para comprobar tu configuración de skills y elegir una para probar."}
      </p>
      <pre className="o-dash-prompt">{prompt}</pre>
      <div className="o-dash-action-row">
        {chats.map(({ agent, name, newChatUrl, Icon }) => (
          <a
            key={agent}
            className={
              chats.length === 1
                ? "o-btn o-btn-primary o-sm"
                : "o-btn o-btn-secondary o-sm"
            }
            href={newChatUrl(prompt)}
            target="_blank"
            rel="noreferrer"
            onClick={() =>
              captureClientEvent("dashboard:skills_open_in_agent_click", {
                agent,
              })
            }
          >
            <Icon aria-hidden />
            Abrir en {name}
          </a>
        ))}
        <CopyButton
          value={prompt}
          label="Copiar prompt"
          successMessage="Prompt copiado"
          variant={chats.length === 0 ? "primary" : "secondary"}
          onCopy={() => captureClientEvent("dashboard:skills_prompt_copy")}
        />
        <Link
          to="/ai"
          search={{ tab: "skills" }}
          className="o-btn o-btn-quiet o-sm"
        >
          Ver skills
        </Link>
      </div>
    </div>
  );
}

function validateDomain(value: string) {
  const parsed = parseResearchTarget(value);
  return parsed.ok ? undefined : parsed.message;
}

function parseDomain(value: string) {
  const parsed = parseResearchTarget(value);
  return parsed.ok ? parsed.target.hostname : value.trim();
}

function StepInputForm({
  description,
  label,
  placeholder,
  defaultValue = "",
  submitLabel,
  validate,
  onSubmit,
}: {
  description: string;
  label: string;
  placeholder: string;
  defaultValue?: string;
  submitLabel: string;
  validate: (value: string) => string | undefined;
  onSubmit: (value: string) => void;
}) {
  const form = useForm({
    defaultValues: { value: defaultValue },
    onSubmit: ({ value }) => onSubmit(value.value),
  });
  const id = `step-${label.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <form
      className="o-dash-action"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void form.handleSubmit();
      }}
    >
      <p>{description}</p>
      <form.Field
        name="value"
        validators={{
          // Stay quiet while the user is still typing; validate on submit, and
          // keep validating live after the first attempt.
          onChange: ({ value, fieldApi }) =>
            fieldApi.form.state.submissionAttempts > 0
              ? validate(value)
              : undefined,
        }}
      >
        {(field) => {
          const error = field.state.meta.errors.join(", ");
          return (
            <div className="o-dash-form">
              <label htmlFor={id} className="o-dash-label">
                {label}
              </label>
              <div className="o-dash-form-row">
                <div className="o-dash-form-field">
                  <span
                    className="o-field o-dash-input"
                    data-invalid={error ? "" : undefined}
                  >
                    <input
                      id={id}
                      type="text"
                      maxLength={255}
                      autoComplete="off"
                      placeholder={placeholder}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(event) =>
                        field.handleChange(event.target.value)
                      }
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? `${id}-error` : undefined}
                    />
                  </span>
                  {error ? (
                    <p className="o-dash-field-error" id={`${id}-error`}>
                      {error}
                    </p>
                  ) : null}
                </div>
                <form.Subscribe selector={(state) => state.canSubmit}>
                  {(canSubmit) => (
                    <button
                      type="submit"
                      className="o-btn o-btn-primary"
                      disabled={!canSubmit}
                    >
                      {submitLabel}
                    </button>
                  )}
                </form.Subscribe>
              </div>
            </div>
          );
        }}
      </form.Field>
    </form>
  );
}
