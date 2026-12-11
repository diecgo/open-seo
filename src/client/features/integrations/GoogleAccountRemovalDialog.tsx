import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { Btn, GlassDialog } from "@/client/components/optic";
import {
  getGoogleAccountRemovalImpact,
  removeGoogleAccount,
} from "@/serverFunctions/googleAccounts";

export function GoogleAccountRemovalDialog({
  provider,
  accountId,
  label,
  onClose,
  onRemoved,
}: {
  provider: "gsc" | "ga4";
  accountId: string;
  label: string;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const queryClient = useQueryClient();
  const impact = useQuery({
    queryKey: ["googleAccountRemovalImpact", provider, accountId],
    queryFn: () =>
      getGoogleAccountRemovalImpact({ data: { provider, accountId } }),
    staleTime: 0,
    gcTime: 0,
  });
  const removal = useMutation({
    meta: { errorToast: false },
    mutationFn: () =>
      removeGoogleAccount({ data: { provider, accountId, confirmed: true } }),
    onSuccess: async () => {
      const keys =
        provider === "gsc"
          ? [
              "gscConnection",
              "gscSites",
              "gscGrantStatus",
              "searchPerformance",
              "searchPerformanceTable",
              "dashboardGscReport",
              "dashboardActivation",
              "seoWrapped",
            ]
          : [
              "ga4Connection",
              "ga4Properties",
              "dashboardGa4Report",
              "dashboardActivation",
            ];
      await Promise.all(
        keys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
      );
      toast.success("Cuenta de Google quitada");
      onRemoved();
    },
  });
  const name = provider === "gsc" ? "Search Console" : "Google Analytics";
  return (
    <GlassDialog
      size="sm"
      title="¿Quitar la cuenta de Google?"
      description={
        <>
          Se quitará de OpenSEO la conexión de {name} de esta cuenta. Puedes
          volver a conectarla cuando quieras.
        </>
      }
      busy={removal.isPending}
      onClose={onClose}
      actions={
        <>
          <Btn variant="quiet" disabled={removal.isPending} onClick={onClose}>
            Cancelar
          </Btn>
          <Btn
            variant="destroy"
            disabled={
              !impact.isSuccess || impact.isFetching || removal.isPending
            }
            onClick={() => removal.mutate()}
          >
            {removal.isPending ? "Quitando…" : "Quitar cuenta"}
          </Btn>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        <p className="break-all font-medium">{label}</p>
        {impact.isPending ? (
          <p role="status" className="text-muted-foreground">
            Comprobando los proyectos conectados…
          </p>
        ) : impact.isError ? (
          <div role="alert" className="flex flex-wrap items-center gap-2">
            <p className="text-destructive">
              No se han podido comprobar los proyectos conectados.
            </p>
            <Btn
              variant="quiet"
              size="sm"
              onClick={() => void impact.refetch()}
            >
              Reintentar
            </Btn>
          </div>
        ) : impact.data.projectCount > 0 ? (
          <p className="font-medium">
            También se desconectará {name} de {impact.data.projectCount}{" "}
            {impact.data.projectCount === 1 ? "proyecto" : "proyectos"}.
          </p>
        ) : (
          <p className="text-muted-foreground">
            No afectará a ningún proyecto.
          </p>
        )}
        {removal.isError ? (
          <p role="alert" className="text-destructive">
            {getStandardErrorMessage(removal.error)}
          </p>
        ) : null}
      </div>
    </GlassDialog>
  );
}
