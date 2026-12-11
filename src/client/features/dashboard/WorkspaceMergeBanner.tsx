import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { WarningIcon } from "@phosphor-icons/react";
import { Spinner } from "@/client/components/optic";
import { usesBetterAuthClient } from "@/lib/auth-mode";
import {
  getWorkspaceMergeStatus,
  mergeLegacyWorkspaces,
} from "@/serverFunctions/workspace";

// Shown on self-hosted Cloudflare Access deployments that still have per-user
// workspaces from before the shared workspace existed. The server decides
// visibility (AUTH_MODE is a runtime var there); hosted builds skip the query
// entirely since the mode is known at build time.
export function WorkspaceMergeBanner() {
  const queryClient = useQueryClient();

  const statusQuery = useQuery({
    queryKey: ["workspaceMergeStatus"],
    queryFn: () => getWorkspaceMergeStatus(),
    enabled: !usesBetterAuthClient(),
  });

  const mergeMutation = useMutation({
    mutationFn: () => mergeLegacyWorkspaces(),
    onSuccess: ({ mergedWorkspaces }) => {
      toast.success(
        `${mergedWorkspaces === 1 ? "Se ha migrado" : "Se han migrado"} ${mergedWorkspaces} ${mergedWorkspaces === 1 ? "organización" : "organizaciones"} a la organización compartida.`,
      );
      // The merge changes projects, connections, and the banner's own status —
      // refetch everything rather than enumerating keys.
      void queryClient.invalidateQueries();
    },
  });

  if (!statusQuery.data || statusQuery.data.legacyWorkspaceCount === 0) {
    return null;
  }

  return (
    <section
      className="o-panel o-thick o-cast o-dash-merge"
      role="region"
      aria-label="Migración al espacio de trabajo compartido"
    >
      <span className="o-dash-merge-ic">
        <WarningIcon aria-hidden />
      </span>
      <div>
        <p>
          En las instalaciones propias en Cloudflare había un error por el que
          cada usuario tenía su propio espacio de trabajo. La idea era que todos
          workspace. Clicking the button below will migrate everyone&apos;s
          trabajo anterior de todos a este espacio de trabajo compartido.
        </p>
        <button
          type="button"
          className="o-btn o-btn-primary o-sm"
          disabled={mergeMutation.isPending}
          onClick={() => mergeMutation.mutate()}
        >
          {mergeMutation.isPending ? <Spinner size="xs" /> : null}
          {mergeMutation.isPending ? "Migrando…" : "Migrar organizaciones"}
        </button>
      </div>
    </section>
  );
}
