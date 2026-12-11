export type CreditFeature =
  | "keyword_research"
  | "domain_overview"
  | "backlinks"
  | "site_audit"
  | "rank_tracking"
  | "ai_citations"
  | "ai_prompt_responses"
  | "local_seo"
  | "web_research"
  | "agent";

const CREDIT_FEATURE_LABELS: Record<string, string> = {
  keyword_research: "Palabras clave",
  domain_overview: "Análisis de dominio",
  backlinks: "Backlinks",
  site_audit: "Auditoría del sitio",
  rank_tracking: "Seguimiento de posiciones",
  ai_citations: "Citas en IA",
  ai_prompt_responses: "Respuestas a prompts de IA",
  ai_search: "Búsqueda con IA",
  local_seo: "SEO local",
  web_research: "Investigación web",
  // The onboarding chat is gone, but historical usage events still carry this
  // key — keep the label so old billing breakdowns don't render "Other".
  onboarding: "Bienvenida",
  agent: "Agente Sam",
};

export function creditFeatureLabel(key: string) {
  return CREDIT_FEATURE_LABELS[key] ?? "Otros";
}
