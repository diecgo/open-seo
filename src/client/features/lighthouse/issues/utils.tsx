import type { CsvValue } from "@/client/lib/csv";
import type { CategoryTab, LighthouseIssue } from "./types";

const ISSUE_HEADERS = [
  "Categoría",
  "Gravedad",
  "Puntuación",
  "Título",
  "Valor mostrado",
  "Descripción",
  "Impacto (ms)",
  "Impacto (bytes)",
  "Elementos afectados",
];

function issuesToRows(issues: LighthouseIssue[]): CsvValue[][] {
  return issues.map((issue) => [
    issue.category,
    issue.severity,
    issue.score ?? "",
    issue.title,
    issue.displayValue ?? "",
    issue.description ?? "",
    issue.impactMs ?? "",
    issue.impactBytes ?? "",
    issue.items.length,
  ]);
}

export function issuesToTable(issues: LighthouseIssue[]) {
  return { headers: ISSUE_HEADERS, rows: issuesToRows(issues) };
}

export function categoryLabel(category: CategoryTab) {
  if (category === "best-practices") return "Buenas prácticas";
  if (category === "all") return "Todas";
  if (category === "seo") return "SEO";
  if (category === "performance") return "Rendimiento";
  return "Accesibilidad";
}
