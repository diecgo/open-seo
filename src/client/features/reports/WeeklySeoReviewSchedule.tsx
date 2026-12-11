import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Btn, Panel } from "@/client/components/optic";
import { QueryError } from "@/client/components/QueryState";
import {
  getWeeklySeoReview,
  setWeeklySeoReview,
} from "@/serverFunctions/weeklySeoReview";

export function WeeklySeoReviewSchedule({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const queryKey = ["weeklySeoReview", projectId];
  const query = useQuery({
    queryKey,
    queryFn: () => getWeeklySeoReview({ data: { projectId } }),
  });
  const update = useMutation({
    mutationFn: (enabled: boolean) =>
      setWeeklySeoReview({ data: { projectId, enabled } }),
    onSuccess: (value) => queryClient.setQueryData(queryKey, value),
  });
  if (query.isError) {
    return (
      <QueryError
        error={query.error}
        fallback="No se ha podido cargar la programación de la revisión"
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (!query.data || (!query.data.enabled && !query.data.canManage))
    return null;

  const { enabled, lastEnd, canManage } = query.data;
  return (
    <Panel className="mb-4 flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <h2 className="text-sm font-semibold">
          Revisión SEO semanal {enabled ? "· Activa" : ""}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Los jueves a las 09:00 (hora peninsular española). Guarda aquí un
          informe de la semana con Search Console, posiciones, visibilidad en IA
          y Google Maps.
        </p>
        {lastEnd ? (
          <p className="mt-1 text-xs text-muted-foreground">
            Última semana guardada hasta el {lastEnd}.
          </p>
        ) : null}
      </div>
      {canManage ? (
        <Btn
          variant="secondary"
          pending={update.isPending}
          onClick={() => update.mutate(!enabled)}
        >
          {enabled ? "Pausar revisión semanal" : "Activar revisión semanal"}
        </Btn>
      ) : null}
    </Panel>
  );
}
