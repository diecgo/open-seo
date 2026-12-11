import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarCheckIcon, CalendarXIcon } from "@phosphor-icons/react";
import { Btn } from "@/client/components/optic";
import { setLocalWeeklyChecks } from "@/serverFunctions/local-seo";

/** Turns the Wednesday check, which feeds the weekly report, on or off. */
export function LocalWeeklyToggle({
  projectId,
  trackerId,
  weeklyChecks,
}: {
  projectId: string;
  trackerId: string;
  weeklyChecks: boolean;
}) {
  const queryClient = useQueryClient();
  const update = useMutation({
    mutationFn: () =>
      setLocalWeeklyChecks({
        data: { projectId, trackerId, weeklyChecks: !weeklyChecks },
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["localSeo", projectId],
      }),
  });
  return (
    <Btn
      variant="secondary"
      pending={update.isPending}
      title={
        weeklyChecks
          ? "Se comprueba cada miércoles y entra en el informe semanal. Pulsa para pausarlo."
          : "Comprobar cada miércoles para el informe semanal"
      }
      icon={
        weeklyChecks ? (
          <CalendarCheckIcon aria-hidden />
        ) : (
          <CalendarXIcon aria-hidden />
        )
      }
      onClick={() => update.mutate()}
    >
      <span className="o-ls-lbl">
        {weeklyChecks ? "Cada semana" : "Solo manual"}
      </span>
    </Btn>
  );
}
