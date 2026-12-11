import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CopyButton, Seg, Switch } from "@/client/components/optic";
import { organizationContextQueryOptions } from "@/client/features/team/organizationQueries";
import {
  LoadError,
  Row,
  Section,
} from "@/client/features/settings/optic/layout";
import { usesBetterAuthClient } from "@/lib/auth-mode";
import { hasOrgPermission } from "@/lib/org-permissions";
import { getEmbedLink, setEmbedLink } from "@/serverFunctions/embeds";
import { EmbedWidget, embedPath } from "@/shared/embeds";

const OVERVIEW = "overview";

// The overview has every widget; the others are one widget each.
const VIEWS: { value: string; label: string; widget?: EmbedWidget }[] = [
  { value: OVERVIEW, label: "Resumen" },
  {
    value: EmbedWidget.Rankings,
    label: "Seguimiento de posiciones",
    widget: EmbedWidget.Rankings,
  },
  {
    value: EmbedWidget.SearchConsole,
    label: "Search Console",
    widget: EmbedWidget.SearchConsole,
  },
];

/**
 * The project's embed link: live, read-only views another dashboard can
 * frame. One switch covers the project; the view picker builds each URL.
 * Owners and admins only, like the integrations it publishes.
 */
export function EmbedSettings({ projectId }: { projectId: string }) {
  const org = useQuery(organizationContextQueryOptions());
  if (
    !usesBetterAuthClient() ||
    !org.data ||
    !hasOrgPermission(org.data.role, { integration: ["manage"] })
  )
    return null;
  return <EmbedSettingsCard projectId={projectId} />;
}

function EmbedSettingsCard({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const switchId = useId();
  const [view, setView] = useState(OVERVIEW);
  const queryKey = ["embed-link", projectId];
  const linkQuery = useQuery({
    queryKey,
    queryFn: () => getEmbedLink({ data: { projectId } }),
  });
  const mutation = useMutation({
    mutationFn: (enabled: boolean) =>
      setEmbedLink({ data: { projectId, enabled } }),
    onSuccess: (link) => queryClient.setQueryData(queryKey, link),
  });
  const token = linkQuery.data?.token;
  const widget = VIEWS.find((item) => item.value === view)?.widget;
  const url = token
    ? `${window.location.origin}${embedPath(token, widget)}`
    : null;

  return (
    <Section
      id="embed-links"
      title="Enlaces para insertar"
      description="Vistas en directo y de solo lectura de este proyecto para cualquier sitio que pueda insertar una página."
    >
      {linkQuery.isError ? (
        <LoadError
          error={linkQuery.error}
          fallback="No se han podido cargar los enlaces para insertar."
          onRetry={() => void linkQuery.refetch()}
          retrying={linkQuery.isFetching}
        />
      ) : (
        <>
          <Row
            label="Mostrar este proyecto en otro panel"
            htmlFor={switchId}
            description={
              token
                ? "Si lo desactivas, dejarán de funcionar todos los enlaces para insertar de este proyecto."
                : "Cualquiera con un enlace puede verlo."
            }
          >
            <Switch
              id={switchId}
              checked={mutation.isPending ? mutation.variables : Boolean(token)}
              disabled={!linkQuery.data || mutation.isPending}
              onCheckedChange={(checked) => mutation.mutate(checked)}
            />
          </Row>
          {url ? (
            <Row field label="Enlace">
              <div className="o-ws-embed">
                <Seg
                  label="Ver"
                  block
                  value={view}
                  onChange={setView}
                  options={VIEWS.map(({ value, label }) => ({ value, label }))}
                />
                <div className="o-ws-copy-field">
                  <input
                    readOnly
                    value={url}
                    aria-label="Enlace para insertar"
                    className="o-input o-ws-mono"
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <CopyButton
                    value={url}
                    successMessage="Enlace copiado"
                    label="Copiar enlace"
                    variant="quiet"
                    iconOnly
                  />
                </div>
              </div>
            </Row>
          ) : null}
        </>
      )}
    </Section>
  );
}
