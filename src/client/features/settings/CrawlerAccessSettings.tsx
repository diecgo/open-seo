import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { toast } from "sonner";
import {
  Btn,
  ConfirmAction,
  DataGrid,
  type GridColumn,
} from "@/client/components/optic";
import {
  CrawlerAccessForm,
  crawlerCredentialsQueryKey,
} from "@/client/features/crawler-access/CrawlerAccessForm";
import {
  deleteCrawlerCredential,
  listCrawlerCredentials,
} from "@/serverFunctions/crawlerAccess";
import { isCrawlerAccessExpired } from "@/shared/crawler-access";
import { LoadError, Section } from "./optic/layout";

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("es-ES");

type Credential = Awaited<ReturnType<typeof listCrawlerCredentials>>[number];

const COLUMNS: GridColumn<Credential>[] = [
  {
    id: "host",
    header: "Dominio",
    width: "minmax(180px, 1fr)",
    cell: (credential) => <span className="o-ws-mono">{credential.host}</span>,
  },
  {
    id: "type",
    header: "Tipo",
    width: "150px",
    hideBelow: 560,
    cell: () => <span className="o-ws-muted">Firma de Shopify</span>,
  },
  {
    id: "added",
    header: "Añadido",
    width: "110px",
    hideBelow: 640,
    cell: (credential) => (
      <span className="o-ws-muted">{formatDate(credential.createdAt)}</span>
    ),
  },
  {
    id: "expires",
    header: "Caduca",
    width: "150px",
    cell: (credential) =>
      isCrawlerAccessExpired(credential.expiresAt) ? (
        <span className="o-ws-status" data-tone="bad">
          Caducado
          {credential.expiresAt ? ` ${formatDate(credential.expiresAt)}` : ""}
        </span>
      ) : (
        <span className="o-ws-muted">
          {credential.expiresAt
            ? formatDate(credential.expiresAt)
            : "Desconocida"}
        </span>
      ),
  },
];

/**
 * Shopify crawler-access signatures saved on this project. The audit crawler
 * replays them per host, and other projects in the organization that audit
 * the same host pick them up too.
 */
export function CrawlerAccessSettings({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [isAdding, setIsAdding] = useState(false);
  const [removing, setRemoving] = useState<Credential | null>(null);

  const credentialsQuery = useQuery({
    queryKey: crawlerCredentialsQueryKey,
    queryFn: () => listCrawlerCredentials(),
    select: (rows) => rows.filter((row) => row.projectId === projectId),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteCrawlerCredential({ data: { id } }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: crawlerCredentialsQueryKey,
      });
      setRemoving(null);
      toast.success("Acceso del rastreador eliminado");
    },
  });

  const credentials = credentialsQuery.data ?? [];
  const hasBody =
    isAdding || credentialsQuery.isError || credentials.length > 0;

  return (
    <Section
      title="Shopify"
      description="Deja pasar al rastreador de auditorías por la protección contra bots de Shopify."
      actions={
        <Btn size="sm" onClick={() => setIsAdding((value) => !value)}>
          {isAdding ? "Cancelar" : "Conectar"}
        </Btn>
      }
      flush
    >
      {hasBody ? (
        <>
          {isAdding ? (
            <div className="o-ws-shopify-form">
              <p className="o-ws-muted">
                Pega la firma que creaste en el admin de Shopify, en Online
                Store → Preferences → Crawler access. Todas las auditorías de
                ese dominio en tu organización la envían en cada petición.
              </p>
              <CrawlerAccessForm
                projectId={projectId}
                initialHost=""
                onSaved={() => setIsAdding(false)}
              />
            </div>
          ) : null}
          {credentialsQuery.isError ? (
            <LoadError
              error={credentialsQuery.error}
              fallback="No hemos podido cargar el acceso del rastreador."
              onRetry={() => void credentialsQuery.refetch()}
              retrying={credentialsQuery.isFetching}
            />
          ) : credentials.length > 0 ? (
            <DataGrid
              label="Acceso del rastreador a Shopify"
              columns={COLUMNS}
              rows={credentials}
              getRowId={(credential) => credential.id}
              actionsWidth="48px"
              rowActions={(credential) => (
                <button
                  type="button"
                  className="o-btn o-btn-quiet o-sm o-icon-btn"
                  aria-label={`Quitar el acceso del rastreador de ${credential.host}`}
                  title="Quitar"
                  disabled={deleteMutation.isPending}
                  onClick={() => setRemoving(credential)}
                >
                  <TrashIcon aria-hidden />
                </button>
              )}
            />
          ) : null}
        </>
      ) : null}
      {removing ? (
        <ConfirmAction
          title={`¿Quitar el acceso del rastreador para ${removing.host}?`}
          confirmLabel="Quitar"
          pending={deleteMutation.isPending}
          onClose={() => setRemoving(null)}
          onConfirm={() => deleteMutation.mutate(removing.id)}
        >
          Las auditorías de {removing.host} dejarán de enviar esta firma, así
          que Shopify puede volver a bloquear el rastreador.
        </ConfirmAction>
      ) : null}
    </Section>
  );
}
