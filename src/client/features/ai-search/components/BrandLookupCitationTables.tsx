import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowSquareOutIcon } from "@phosphor-icons/react";
import { fmtInt, type GridColumn, Favicon } from "@/client/components/optic";
import { safeHttpUrl } from "@/shared/safe-url";
import {
  formatPlatformLabel,
  PLATFORM_SHORT_LABEL,
} from "@/client/features/ai-search/platformLabels";
import type { BrandLookupResult } from "@/types/schemas/ai-search";
import { ModelIcon } from "./marks";

export type TopPageRow = BrandLookupResult["topPages"][number];
export type TopQueryRow = BrandLookupResult["topQueries"][number];
type Platform = TopPageRow["platform"];

function platformColumn<T extends { platform: Platform }>(): GridColumn<T> {
  return {
    id: "platform",
    header: "Plataforma",
    width: "112px",
    hideBelow: 640,
    cell: (row) => (
      <span className="bl-platform" title={formatPlatformLabel(row.platform)}>
        <ModelIcon k={row.platform} />
        {PLATFORM_SHORT_LABEL[row.platform]}
      </span>
    ),
  };
}

function count(value: number | null) {
  return value == null ? <span className="o-nil">–</span> : fmtInt(value);
}

function urlPath(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    const path = `${url.pathname}${url.search}`;
    return path === "/" ? "" : path;
  } catch {
    return "";
  }
}

function normalizeDomain(value: string): string {
  return value.replace(/^www\./i, "").toLowerCase();
}

/**
 * The lookup targets a domain with include_subdomains, so the target's own
 * pages can surface under any subdomain (docs.acme.com for acme.com): those
 * are marked as yours too.
 */
function isTargetDomain(domain: string, targetDomain: string): boolean {
  const candidate = normalizeDomain(domain);
  const target = normalizeDomain(targetDomain);
  return candidate === target || candidate.endsWith(`.${target}`);
}

/** A cited page: site first, then its path, linking out. */
function PageCell({
  row,
  targetDomain,
}: {
  row: TopPageRow;
  targetDomain: string | null;
}) {
  // Provider URLs are untrusted: only http(s) links become clickable.
  const href = safeHttpUrl(row.url);
  const domain = normalizeDomain(row.domain ?? "");
  const path = urlPath(row.url);
  const own =
    targetDomain != null &&
    row.domain != null &&
    isTargetDomain(row.domain, targetDomain);
  const body = (
    <>
      <span className="bl-page-top">
        <Favicon domain={domain} />
        <b>{domain || row.url}</b>
        {own ? <span className="bl-you">Tú</span> : null}
        {href ? <ArrowSquareOutIcon className="bl-ext" aria-hidden /> : null}
      </span>
      {path ? <span className="bl-page-path">{path}</span> : null}
    </>
  );
  return href ? (
    <a
      className="bl-page"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={row.url}
    >
      {body}
    </a>
  ) : (
    <span className="bl-page" title={row.url}>
      {body}
    </span>
  );
}

const SHOWN_PROMPTS = 2;

/**
 * The sampled prompts whose answers cited this page, each one click from
 * Prompt Explorer. Two show; the rest open in place.
 */
function CitedForCell({
  keywords,
  projectId,
  brand,
}: {
  keywords: TopPageRow["keywords"];
  projectId: string;
  brand: string;
}) {
  const [open, setOpen] = useState(false);
  if (keywords.length === 0) return <span className="o-nil">–</span>;
  const shown = open ? keywords : keywords.slice(0, SHOWN_PROMPTS);
  const hidden = keywords.length - shown.length;
  return (
    <ul className="bl-cited">
      {shown.map((keyword) => (
        <li key={keyword.question}>
          <Link
            to="/p/$projectId/prompt-explorer"
            params={{ projectId }}
            search={{ q: keyword.question, hb: brand || undefined }}
            title="Preguntar este prompt en el Explorador de prompts"
          >
            {keyword.question}
          </Link>
          {keyword.aiSearchVolume != null ? (
            <span
              className="bl-cited-vol"
              title="Volumen de búsqueda en IA de este prompt"
            >
              {fmtInt(keyword.aiSearchVolume)}
            </span>
          ) : null}
        </li>
      ))}
      {hidden > 0 || open ? (
        <li>
          <button
            type="button"
            className="bl-more"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Ver menos" : `${hidden} más`}
          </button>
        </li>
      ) : null}
    </ul>
  );
}

export function pageColumns({
  showPlatform,
  targetDomain,
  projectId,
  brand,
}: {
  showPlatform: boolean;
  targetDomain: string | null;
  projectId: string;
  brand: string;
}): GridColumn<TopPageRow>[] {
  return [
    {
      id: "url",
      header: "Página citada",
      width: "minmax(200px, 1.1fr)",
      help: "Una página citada como fuente en respuestas de IA en las que aparece la marca o el dominio buscado.",
      cell: (row) => <PageCell row={row} targetDomain={targetDomain} />,
    },
    ...(showPlatform ? [platformColumn<TopPageRow>()] : []),
    {
      id: "keywords",
      header: "Citada por",
      width: "minmax(200px, 1fr)",
      help: "Ejemplos de prompts de la muestra obtenida en los que se citó esta página.",
      hideBelow: 720,
      cell: (row) => (
        <CitedForCell
          keywords={row.keywords}
          projectId={projectId}
          brand={brand}
        />
      ),
    },
    {
      id: "mentions",
      header: "Menciones",
      width: "100px",
      align: "end",
      sortable: true,
      help: "Cuántas respuestas de IA citan esta página, según el proveedor.",
      hideBelow: 520,
      cell: (row) => count(row.mentions),
    },
    {
      id: "capturedVolume",
      header: "Volumen de búsqueda en IA",
      width: "144px",
      align: "end",
      sortable: true,
      help: "Demanda mensual estimada de prompts que indica el proveedor para esta página citada, en los prompts en los que aparece la marca o el dominio buscado.",
      cell: (row) => count(row.capturedVolume),
    },
  ];
}

export function queryColumns({
  showPlatform,
  projectId,
  brand,
}: {
  showPlatform: boolean;
  projectId: string;
  brand: string;
}): GridColumn<TopQueryRow>[] {
  return [
    {
      id: "question",
      header: "Prompt",
      width: "minmax(220px, 1fr)",
      help: "Un prompt de la muestra cuya respuesta de IA citó la marca o el dominio buscado en su texto o en sus fuentes. Puede que el prompt no nombre la marca.",
      cell: (row) => (
        <span className="bl-q">
          <Link
            className="bl-q-text"
            to="/p/$projectId/prompt-explorer"
            params={{ projectId }}
            search={{ q: row.question, hb: brand || undefined }}
            title="Preguntar este prompt en el Explorador de prompts"
          >
            {row.question}
          </Link>
          {row.brandsMentioned.length > 0 ? (
            <span className="bl-q-sub">
              Marcas nombradas: {row.brandsMentioned.slice(0, 5).join(", ")}
            </span>
          ) : null}
        </span>
      ),
    },
    ...(showPlatform ? [platformColumn<TopQueryRow>()] : []),
    {
      id: "aiSearchVolume",
      header: "Volumen de búsqueda en IA",
      width: "144px",
      align: "end",
      sortable: true,
      help: "Demanda de búsqueda mensual estimada del tema de este prompt. Es demanda del prompt, no el número de menciones de la marca.",
      cell: (row) => count(row.aiSearchVolume),
    },
  ];
}
