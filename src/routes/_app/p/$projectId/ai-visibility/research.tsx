import { createFileRoute } from "@tanstack/react-router";
import { LinkIcon, ListPlusIcon, ChatsIcon } from "@phosphor-icons/react";
import { z } from "zod";
import { PromptResearchPage } from "@/client/features/ai-visibility/PromptResearchPage";
import { PlanGate } from "@/client/features/billing/PlanGate";
import { pageHead } from "@/client/lib/pageHead";

export const Route = createFileRoute(
  "/_app/p/$projectId/ai-visibility/research",
)({
  head: () => pageHead("Investigación de prompts"),
  validateSearch: z.object({ q: z.string().trim().max(100).optional() }),
  component: AiResearchRoute,
});

const PROMPT_RESEARCH_FEATURES = [
  {
    icon: ChatsIcon,
    title: "Preguntas sobre tu mercado",
    body: "Mira las preguntas que la gente hace sobre una palabra clave, de la más habitual a la menos, con la respuesta de ChatGPT a cada una.",
  },
  {
    icon: LinkIcon,
    title: "Quién sale citado",
    body: "Mira qué sitios citó ChatGPT al responder y si el tuyo es uno de ellos.",
  },
  {
    icon: ListPlusIcon,
    title: "Sigue las que importan",
    body: "Elige las preguntas que merece la pena vigilar y añádelas a Seguimiento de prompts en un paso.",
  },
];

function AiResearchRoute() {
  const { projectId } = Route.useParams();
  const { q } = Route.useSearch();
  return (
    <PlanGate
      projectId={projectId}
      feature="Investigación de prompts"
      description="Encuentra las preguntas que la gente hace sobre tu mercado, mira cómo las responde ChatGPT y comprueba qué sitios citan las respuestas."
      features={PROMPT_RESEARCH_FEATURES}
    >
      <PromptResearchPage key={projectId} projectId={projectId} keyword={q} />
    </PlanGate>
  );
}
