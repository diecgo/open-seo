import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/client/components/ui/button";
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
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
      <div>
        <h2 className="text-sm font-semibold">
          Revisión SEO semanal {enabled ? "· Activa" : ""}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Los jueves a las 09:00 (hora peninsular española). Guarda aquí un
          informe de Search Console de la semana anterior.
        </p>
        {lastEnd ? (
          <p className="mt-1 text-xs text-muted-foreground">
            Última semana guardada hasta el {lastEnd}.
          </p>
        ) : null}
      </div>
      {canManage ? (
        <Button
          type="button"
          variant="outline"
          pending={update.isPending}
          onClick={() => update.mutate(!enabled)}
        >
          {enabled ? "Pausar revisión semanal" : "Activar revisión semanal"}
        </Button>
      ) : null}
    </section>
  );
}
