import { Link } from "@tanstack/react-router";
import {
  WarningIcon,
  CopyIcon,
  ArrowSquareOutIcon,
  ArrowClockwiseIcon,
  MagnifyingGlassIcon,
  SkipForwardIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { SectionMessage, Spinner, Favicon } from "@/client/components/optic";
import { safeHttpUrl } from "@/shared/safe-url";
import { formatModelLabel } from "@/shared/prompt-explorer-labels";
import type {
  PromptExplorerCitation,
  PromptExplorerModelResult,
} from "@/types/schemas/ai-search";
import { MarkdownAnswer } from "./MarkdownAnswer";
import { ModelIcon } from "./marks";
import { copyText } from "@/client/lib/clipboard";

/**
 * The picked answer in full, set for reading, with its sources and the
 * searches the model ran alongside.
 */
export function Reader({
  entry,
  brand,
  projectId,
  answered,
  onRetry,
  retrying,
}: {
  entry: PromptExplorerModelResult;
  brand: string | null;
  projectId: string;
  /** When there is no comparison above, the reader says when it answered. */
  answered: string | null;
  onRetry: () => void;
  retrying: boolean;
}) {
  const label = formatModelLabel(entry.model);
  const head = (
    <header className="pe-reader-head">
      <ModelIcon k={entry.model} />
      <h2 id="answer-title">{label}</h2>
      {entry.status === "success" && entry.modelName ? (
        <span className="pe-model-id">{entry.modelName}</span>
      ) : null}
      <span className="o-grow" />
      {answered ? <span className="pe-when">Respondido {answered}</span> : null}
      {entry.status === "success" && entry.text.trim() ? (
        <button
          type="button"
          className="o-btn o-btn-quiet o-sm"
          onClick={() => void copyAnswer(label, entry.text)}
        >
          <CopyIcon aria-hidden />
          Copiar respuesta
        </button>
      ) : null}
    </header>
  );

  if (entry.status === "error") {
    const skipped = entry.errorCode === "UNSUPPORTED_COUNTRY";
    return (
      <section
        className="o-panel pe-reader-solo o-thick o-cast"
        aria-labelledby="answer-title"
      >
        {head}
        <SectionMessage
          icon={skipped ? SkipForwardIcon : WarningIcon}
          tone={skipped ? "neutral" : "bad"}
          title={skipped ? `Se omitió ${label}` : `${label} no respondió`}
          divider
          actions={
            skipped ? null : (
              <button
                type="button"
                className="o-btn o-btn-secondary o-sm"
                onClick={onRetry}
                disabled={retrying}
              >
                {retrying ? (
                  <Spinner size="xs" />
                ) : (
                  <ArrowClockwiseIcon aria-hidden />
                )}
                Volver a preguntar
              </button>
            )
          }
        >
          {entry.message}
        </SectionMessage>
      </section>
    );
  }

  const matches = brand
    ? entry.citations.filter((citation) => citation.matchedBrand).length
    : 0;

  return (
    <section
      className="o-panel pe-reader o-thick o-cast"
      aria-labelledby="answer-title"
    >
      <div className="pe-reader-main">
        {head}
        <div className="pe-answer">
          <MarkdownAnswer text={entry.text} />
        </div>
      </div>
      <aside className="pe-reader-side" aria-label={`Fuentes de ${label}`}>
        <div className="o-sub-head">
          <h3 className="o-sub-title">
            Fuentes
            <span className="o-hint o-tnum">{entry.citations.length}</span>
          </h3>
          {matches > 0 ? (
            <span className="pe-match-count">
              {matches} coinciden con {brand}
            </span>
          ) : null}
        </div>
        {entry.citations.length === 0 ? (
          <p className="pe-side-empty">
            {entry.webSearch
              ? `${label} buscó en la web, pero no citó ninguna fuente.`
              : `${label} respondió con lo que ya sabía, así que no cita fuentes.`}
          </p>
        ) : (
          <ol className="o-serp-list pe-sources">
            {entry.citations.map((citation, index) => (
              <SourceRow
                key={`${citation.url}-${index}`}
                citation={citation}
                position={index + 1}
                brand={brand}
              />
            ))}
          </ol>
        )}
        {entry.fanOutQueries.length > 0 ? (
          <>
            <div className="o-sub-head pe-side-gap">
              <h3 className="o-sub-title">
                Búsquedas realizadas
                <span className="o-hint o-tnum">
                  {entry.fanOutQueries.length}
                </span>
              </h3>
            </div>
            <ul className="o-serp-list pe-queries">
              {entry.fanOutQueries.map((query, index) => (
                <li key={`${query}-${index}`}>
                  <Link
                    className="o-serp-row"
                    to="/p/$projectId/keywords"
                    params={{ projectId }}
                    search={{ q: query }}
                    title={`Investigar «${query}» en Palabras clave`}
                  >
                    <MagnifyingGlassIcon aria-hidden />
                    <span className="o-url">{query}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </aside>
    </section>
  );
}

function SourceRow({
  citation,
  position,
  brand,
}: {
  citation: PromptExplorerCitation;
  position: number;
  brand: string | null;
}) {
  // Provider URLs are untrusted: only http(s) links become clickable.
  const safeUrl = safeHttpUrl(citation.url);
  const domain = (citation.domain ?? "").replace(/^www\./, "");
  const title = citation.title?.trim() ?? "";
  const match = citation.matchedBrand && brand;
  const content = (
    <>
      <span className="o-pos">{position}</span>
      <Favicon domain={domain} />
      <span className="o-url">
        {domain || title || citation.url}
        {domain && title ? <span>{title}</span> : null}
      </span>
      {match ? <span className="pe-match">{brand}</span> : null}
      <ArrowSquareOutIcon className="o-ext" aria-hidden />
    </>
  );
  const tooltip = [title, citation.url].filter(Boolean).join("\n");
  return (
    <li data-match={match ? "" : undefined}>
      {safeUrl ? (
        <a
          className="o-serp-row"
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={tooltip}
        >
          {content}
        </a>
      ) : (
        <div className="o-serp-row" title={tooltip}>
          {content}
        </div>
      )}
    </li>
  );
}

async function copyAnswer(model: string, text: string) {
  try {
    await copyText(text);
    toast.success(`Respuesta de ${model} copiada`);
  } catch {
    toast.error("No se pudo copiar al portapapeles");
  }
}
