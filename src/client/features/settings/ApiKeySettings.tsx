import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRightIcon,
  KeyIcon,
  PlusIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import { revalidateLogic } from "@tanstack/react-form";
import { toast } from "sonner";
import { z } from "zod";
import {
  Btn,
  ConfirmAction,
  CopyButton,
  DataGrid,
  GlassDialog,
  type GridColumn,
  SectionMessage,
} from "@/client/components/optic";
import { useAppForm } from "@/client/components/form/useAppForm";
import { useOrganizations } from "@/client/features/settings/useOrganizations";
import { captureClientEvent } from "@/client/lib/posthog";
import { authClient } from "@/lib/auth-client";
import { GhostMessage, LoadError, Section } from "./optic/layout";

// Better Auth rejects longer names with INVALID_NAME_LENGTH.
const MAX_KEY_NAME_LENGTH = 32;

const createKeySchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio"),
});

// Stamped server-side when the key is created (see the /api-key/create hook
// in lib/auth.ts). Older keys were backfilled; only keys whose user had no
// organization at the time have none.
const apiKeyMetadataSchema = z.looseObject({
  organizationId: z.string().optional(),
});

export function ApiKeySettings() {
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [revoking, setRevoking] = useState<{ id: string; name: string } | null>(
    null,
  );
  const {
    hasMultiple: showOrganization,
    activeOrganizationName,
    organizationName,
  } = useOrganizations();

  const mcpUrl =
    typeof window === "undefined"
      ? "https://app.openseo.so/mcp"
      : `${window.location.origin}/mcp`;

  const apiKeysQuery = useQuery({
    queryKey: ["apiKeys"],
    queryFn: async () => {
      const result = await authClient.apiKey.list();
      if (result.error) {
        throw new Error(
          result.error.message ?? "No se han podido cargar las claves API",
        );
      }
      return result.data.apiKeys.map((key) => ({
        id: key.id,
        name: key.name,
        start: key.start,
        createdAt: new Date(key.createdAt),
        lastRequest: key.lastRequest ? new Date(key.lastRequest) : null,
        organizationId:
          apiKeyMetadataSchema.safeParse(key.metadata).data?.organizationId ??
          null,
      }));
    },
  });

  const createMutation = useMutation({
    mutationFn: async (keyName: string) => {
      const result = await authClient.apiKey.create({ name: keyName });
      if (result.error || !result.data?.key) {
        throw new Error(
          result.error?.message ?? "No se ha podido crear la clave",
        );
      }
      return result.data.key;
    },
    onSuccess: (key) => {
      setCreatedKey(key);
      captureClientEvent("mcp:api_key_created");
      void queryClient.invalidateQueries({ queryKey: ["apiKeys"] });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (keyId: string) => {
      const result = await authClient.apiKey.delete({ keyId });
      if (result.error) {
        throw new Error(
          result.error.message ?? "No se ha podido revocar la clave",
        );
      }
    },
    onSuccess: () => {
      captureClientEvent("mcp:api_key_revoked");
      toast.success("Clave API revocada");
      setRevoking(null);
      void queryClient.invalidateQueries({ queryKey: ["apiKeys"] });
    },
  });

  const form = useAppForm({
    defaultValues: { name: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: createKeySchema },
    onSubmit: async ({ value }) => {
      await createMutation.mutateAsync(value.name.trim());
    },
  });

  const closeCreateModal = () => {
    setIsCreateOpen(false);
    setCreatedKey(null);
    form.reset();
  };

  type ApiKey = NonNullable<typeof apiKeysQuery.data>[number];
  const columns: GridColumn<ApiKey>[] = [
    {
      id: "name",
      header: "Nombre",
      width: "minmax(160px, 1fr)",
      cell: (key) => (
        <span className="o-ws-strong">{key.name || "Clave sin nombre"}</span>
      ),
    },
    {
      id: "key",
      header: "Clave",
      width: "120px",
      cell: (key) => (
        <span className="o-ws-mono o-ws-muted" data-ph-mask>
          {key.start || "oseo_"}…
        </span>
      ),
    },
    ...(showOrganization
      ? [
          {
            id: "organization",
            header: "Organización",
            width: "minmax(120px, 0.8fr)",
            hideBelow: 640,
            cell: (key: ApiKey) => (
              <span className="o-ws-muted">
                {organizationName(key.organizationId) ?? "—"}
              </span>
            ),
          },
        ]
      : []),
    {
      id: "created",
      header: "Creada",
      width: "110px",
      hideBelow: 560,
      cell: (key) => (
        <span className="o-ws-muted">
          {key.createdAt.toLocaleDateString("es-ES")}
        </span>
      ),
    },
    {
      id: "lastUsed",
      header: "Último uso",
      width: "110px",
      cell: (key) => (
        <span className="o-ws-muted">
          {key.lastRequest
            ? key.lastRequest.toLocaleDateString("es-ES")
            : "Nunca"}
        </span>
      ),
    },
  ];

  return (
    <Section
      title="Claves API"
      count={apiKeysQuery.data?.length || undefined}
      description={
        <>
          Para clientes MCP en los que no funciona iniciar sesión con OAuth,
          como agentes remotos tipo Hermes.{" "}
          <a
            className="o-ws-link"
            href="https://openseo.so/docs/mcp"
            target="_blank"
            rel="noreferrer"
          >
            Guía de configuración
            <ArrowUpRightIcon aria-hidden />
          </a>
        </>
      }
      actions={
        <Btn
          size="sm"
          icon={<PlusIcon aria-hidden />}
          onClick={() => setIsCreateOpen(true)}
        >
          Crear clave API
        </Btn>
      }
      flush
    >
      {apiKeysQuery.isPending ? (
        <GhostMessage lines={1} label="Cargando claves API" />
      ) : apiKeysQuery.data === undefined ? (
        <LoadError
          error={apiKeysQuery.error}
          fallback="No hemos podido cargar tus claves API."
          onRetry={() => void apiKeysQuery.refetch()}
          retrying={apiKeysQuery.isFetching}
        />
      ) : apiKeysQuery.data.length === 0 ? (
        <SectionMessage compact icon={KeyIcon} title="Aún no hay claves API" />
      ) : (
        <DataGrid
          label="Claves API"
          columns={columns}
          rows={apiKeysQuery.data}
          getRowId={(key) => key.id}
          actionsWidth="48px"
          rowActions={(key) => (
            <button
              type="button"
              className="o-btn o-btn-quiet o-sm o-icon-btn o-ws-quiet-danger"
              aria-label={`Revocar ${key.name || "clave API"}`}
              title="Revocar"
              onClick={() =>
                setRevoking({
                  id: key.id,
                  name: key.name || "Clave sin nombre",
                })
              }
            >
              <TrashIcon aria-hidden />
            </button>
          )}
        />
      )}

      {revoking ? (
        <ConfirmAction
          title={`¿Revocar «${revoking.name}»?`}
          confirmLabel="Revocar clave"
          pending={revokeMutation.isPending}
          onClose={() => setRevoking(null)}
          onConfirm={() => revokeMutation.mutate(revoking.id)}
        >
          Los clientes que la usen dejarán de funcionar.
        </ConfirmAction>
      ) : null}

      {isCreateOpen ? (
        createdKey ? (
          <GlassDialog
            title="Copia tu nueva clave API"
            // The key is shown once, so only Done closes the reveal step.
            busy
            onClose={closeCreateModal}
            description={
              <>
                No se volverá a mostrar. Envíala como{" "}
                <code>Authorization: Bearer</code> a{" "}
                <code className="o-ws-break">{mcpUrl}</code>.
              </>
            }
          >
            <div className="o-ws-cmd">
              <pre data-ph-mask>
                <code>{createdKey}</code>
              </pre>
              <CopyButton
                value={createdKey}
                successMessage="Clave API copiada"
                label="Copiar clave API"
                variant="quiet"
                iconOnly
              />
            </div>
            <div className="o-dialog-actions">
              <Btn variant="primary" onClick={closeCreateModal}>
                Hecho
              </Btn>
            </div>
          </GlassDialog>
        ) : (
          <GlassDialog
            title="Crear clave API"
            description={
              showOrganization
                ? `Esta clave funciona en ${activeOrganizationName}.`
                : undefined
            }
            onClose={closeCreateModal}
            busy={createMutation.isPending}
            size="sm"
          >
            <form.AppForm>
              <form.Form>
                <form.AppField name="name">
                  {(field) => (
                    <field.TextField
                      label="Nombre"
                      placeholder="Claude Code en el portátil"
                      maxLength={MAX_KEY_NAME_LENGTH}
                      required
                      autoFocus
                    />
                  )}
                </form.AppField>
                <div className="o-dialog-actions">
                  <Btn variant="quiet" onClick={closeCreateModal}>
                    Cancelar
                  </Btn>
                  <form.Subscribe selector={(state) => state.isSubmitting}>
                    {(isSubmitting) => (
                      <Btn
                        type="submit"
                        variant="primary"
                        pending={isSubmitting}
                      >
                        Crear
                      </Btn>
                    )}
                  </form.Subscribe>
                </div>
              </form.Form>
            </form.AppForm>
          </GlassDialog>
        )
      ) : null}
    </Section>
  );
}
