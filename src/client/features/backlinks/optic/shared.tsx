import { ArrowSquareOutIcon } from "@phosphor-icons/react";
import { safeHttpUrl } from "@/shared/safe-url";
import {
  DEFAULT_BACKLINKS_SPAM_THRESHOLD,
  type BacklinksTab,
} from "@/types/schemas/backlinks";

export const AUTHORITY_HELP =
  "Puntuación de DataForSEO, de 0 a 100, según los enlaces que apuntan aquí.";

export const SPAM_HELP = `A partir de ${DEFAULT_BACKLINKS_SPAM_THRESHOLD} es posible spam.`;

/** What one row of each view is, for counts, exports and messages. */
export const ROW_NOUN: Record<
  BacklinksTab | "allLinks",
  { one: string; many: string }
> = {
  backlinks: { one: "dominio que enlaza", many: "dominios que enlazan" },
  allLinks: { one: "enlace", many: "enlaces" },
  domains: { one: "dominio de referencia", many: "dominios de referencia" },
  pages: { one: "página", many: "páginas" },
};

export function rowNoun(tab: BacklinksTab, allLinks: boolean) {
  return ROW_NOUN[tab === "backlinks" && allLinks ? "allLinks" : tab];
}

export function plural(count: number, noun: { one: string; many: string }) {
  return count === 1 ? noun.one : noun.many;
}

/** A quiet row button that opens a page from the provider's data, http(s) only. */
export function OpenLink({
  url,
  label,
}: {
  url: string | null;
  label: string;
}) {
  const safe = url ? safeHttpUrl(url) : null;
  if (!safe) return null;
  return (
    <a
      className="o-btn o-btn-quiet o-sm o-icon-btn"
      href={safe}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      title={label}
      tabIndex={-1}
    >
      <ArrowSquareOutIcon aria-hidden />
    </a>
  );
}
