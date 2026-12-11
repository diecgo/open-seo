import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SparkleIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Panel } from "@/client/components/optic";
import { WebsiteResearchProgress } from "./WebsiteResearchProgress";
import { Input } from "@/client/components/ui/input";
import { Field, FieldLabel } from "@/client/components/ui/field";
import { Note } from "@/client/features/settings/optic/layout";
import { InsufficientCreditsError } from "@/client/features/billing/InsufficientCreditsError";
import { getErrorCode } from "@/client/lib/error-messages";
import { isEveryAppClientAuthMode } from "@/lib/auth-mode";
import { projectsQueryOptions } from "@/client/features/projects/projectQueries";
import { projectContextQueryKey } from "@/client/features/projects/project-context/shared";
import { getProjectContext } from "@/serverFunctions/projectContext";
import { WebsiteSetupReview } from "@/client/features/projects/WebsiteSetupReview";
import {
  researchProjectWebsite,
  saveProjectWebsiteSetup,
} from "@/serverFunctions/projectWebsite";
import type {
  WebsiteResearch,
  SaveProjectWebsiteSetup,
} from "@/types/schemas/projectWebsite";

export function ProjectWebsiteSetup({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [website, setWebsite] = useState("");
  const [research, setResearch] = useState<WebsiteResearch | null>(null);
  // Saved context decides which research steps run.
  const context = useQuery({
    queryKey: projectContextQueryKey(projectId),
    queryFn: () => getProjectContext({ data: { projectId } }),
  });
  const researchMutation = useMutation({
    mutationFn: () => researchProjectWebsite({ data: { projectId, website } }),
    onSuccess: setResearch,
  });
  const saveMutation = useMutation({
    mutationFn: (accepted: Omit<SaveProjectWebsiteSetup, "projectId">) =>
      saveProjectWebsiteSetup({ data: { ...accepted, projectId } }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: projectsQueryOptions().queryKey,
        }),
        queryClient.invalidateQueries({
          queryKey: ["projectAccess", projectId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["projectContext", projectId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["aiVisibility", projectId],
        }),
      ]);
      toast.success("Contexto del proyecto guardado");
    },
  });
  if (research)
    return (
      <WebsiteSetupReview
        projectId={projectId}
        research={research}
        saving={saveMutation.isPending}
        error={saveMutation.isError}
        onSave={(accepted) => saveMutation.mutate(accepted)}
        onBack={() => {
          setResearch(null);
          saveMutation.reset();
        }}
      />
    );
  if (researchMutation.isPending)
    return (
      <WebsiteResearchProgress
        missingOverview={
          !context.data?.sections.some(
            (section) => section.key === "business_overview",
          )
        }
        missingCompetitors={!context.data?.competitors.length}
      />
    );
  return (
    <Panel labelledBy="website-setup-title">
      <form
        className="o-msg o-msg-page"
        onSubmit={(event) => {
          event.preventDefault();
          researchMutation.mutate();
        }}
      >
        <span className="o-ic">
          <SparkleIcon aria-hidden />
        </span>
        <h3 id="website-setup-title">Configura la visibilidad en IA</h3>
        <p>
          Investigaremos tu marca y encontraremos los temas más relevantes que
          vigilar.
        </p>
        <Field className="mt-4 max-w-[400px]">
          <FieldLabel htmlFor="project-website">URL de la web</FieldLabel>
          <Input
            id="project-website"
            inputMode="url"
            autoComplete="url"
            placeholder="example.com"
            value={website}
            onChange={(event) => setWebsite(event.target.value)}
            required
            // Spaces alone pass `required`; the browser stops those too.
            pattern=".*\S.*"
            title="Introduce tu web, como example.com"
          />
        </Field>
        {getErrorCode(researchMutation.error) === "INSUFFICIENT_CREDITS" ? (
          <div className="mt-4">
            <InsufficientCreditsError title="No hemos podido investigar esta web" />
          </div>
        ) : (
          researchMutation.isError && (
            <div className="mt-4">
              <Note tone="bad">
                No hemos podido investigar esta web. Revisa la URL y los ajustes
                del proveedor y vuelve a intentarlo.
              </Note>
            </div>
          )
        )}
        <div className="o-actions">
          {/* Enabled while empty: the required field says what's missing. */}
          <button type="submit" className="o-btn o-btn-primary">
            Empezar investigación
          </button>
          <span className="o-setup-note">
            {isEveryAppClientAuthMode()
              ? "La investigación y la primera ejecución de tus prompts usan las claves de DataForSEO y OpenRouter de tu gateway de Every App."
              : "La investigación y la primera ejecución de tus prompts consumen créditos."}
          </span>
        </div>
      </form>
    </Panel>
  );
}
