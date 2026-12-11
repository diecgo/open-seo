import { formatRelativeTime } from "@/client/lib/relative-time";
import type { ContextAuthor } from "@/types/schemas/projectContext";

const AUTHOR_LABELS: Record<ContextAuthor, string> = {
  user: "you",
  sam: "Sam",
  mcp: "tu cliente de IA",
};

/** "Updated by Sam · 2 hours ago": who last wrote a piece of context. */
export function provenance(by: ContextAuthor, at?: string): string {
  return at
    ? `Actualizado por ${AUTHOR_LABELS[by]} · ${formatRelativeTime(at)}`
    : `Añadido por ${AUTHOR_LABELS[by]}`;
}
