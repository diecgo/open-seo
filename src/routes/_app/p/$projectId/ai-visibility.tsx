import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { PageHead } from "@/client/components/optic";
import { GateHeadProvider } from "@/client/features/projects/GateFrame";
import { DESCRIPTION as TRACKING_DESCRIPTION } from "@/client/features/ai-visibility/TrackingParts";
import { RESEARCH_DESCRIPTION } from "@/client/features/ai-visibility/PromptResearchPage";
import { AiResearchSetupGate } from "@/client/features/ai-visibility/AiResearchSetupGate";
import {
  aiResearchSetupQueryOptions,
  aiTrackerQueryOptions,
} from "@/client/features/ai-visibility/shared";
import { ProjectWebsiteGate } from "@/client/features/projects/ProjectWebsiteGate";
import { queryClient } from "@/client/tanstack-db/queryClient";
import { pageHead } from "@/client/lib/pageHead";

export const Route = createFileRoute("/_app/p/$projectId/ai-visibility")({
  head: () => pageHead("Seguimiento de prompts"),
  // The setup gate below mounts only after the website gate, and each page
  // here only after setup. Start setup and the tracker every page reads
  // together on link intent and on a full load, without holding up navigation.
  loader: ({ params }) => {
    void queryClient.prefetchQuery(
      aiResearchSetupQueryOptions(params.projectId),
    );
    void queryClient.prefetchQuery(aiTrackerQueryOptions(params.projectId));
  },
  component: AiVisibilityLayout,
});

function AiVisibilityLayout() {
  const { projectId } = Route.useParams();
  const research = useLocation({
    select: (location) => location.pathname.endsWith("/research"),
  });
  // The setup screens keep the title of the page they stand in for.
  const gateHead = research ? (
    <PageHead
      title="Investigación de prompts"
      description={RESEARCH_DESCRIPTION}
    />
  ) : (
    <PageHead
      title="Seguimiento de prompts"
      description={TRACKING_DESCRIPTION}
    />
  );
  return (
    // Each page owns its scroll (Optic's PageFrame); the gates' own screens
    // get the page's gutter from the area stylesheet.
    <div className="o-area-ai-visibility" key={projectId}>
      <GateHeadProvider value={gateHead}>
        <ProjectWebsiteGate projectId={projectId}>
          <AiResearchSetupGate
            projectId={projectId}
            intro={
              research
                ? {
                    title: "Encuentra los prompts que vale la pena seguir",
                    body: "Investigaremos tu marca y te sugeriremos las preguntas que la gente hace a la IA sobre tu mercado y los sitios que citan las respuestas.",
                  }
                : undefined
            }
          >
            <Outlet />
          </AiResearchSetupGate>
        </ProjectWebsiteGate>
      </GateHeadProvider>
    </div>
  );
}
