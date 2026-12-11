import { useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  CaretRightIcon,
  InfoIcon,
  MagnifyingGlassIcon,
  BinocularsIcon,
  XIcon,
} from "@phosphor-icons/react";
import {
  PageFrame,
  PageHead,
  Panel,
  SectionMessage,
  usePageShortcuts,
} from "@/client/components/optic";
import { EditResearchKeywordsButton } from "./EditResearchKeywords";
import { PromptResearchKeyword } from "./PromptResearchKeyword";
import {
  AiLoadFailed,
  AiQueryError,
  aiResearchKeywordsQueryOptions,
  useAiVisibilityTracker,
} from "./shared";

export const RESEARCH_DESCRIPTION =
  "Descubre qué preguntan a la IA sobre tu mercado y qué webs citan las respuestas.";

/**
 * Prompt Research: pick a keyword (yours, or one typed in the bar) to see the
 * questions people ask AI about it, then track the ones worth watching.
 */
export function PromptResearchPage({
  projectId,
  keyword,
}: {
  projectId: string;
  keyword: string | undefined;
}) {
  const navigate = useNavigate();
  const trackerQuery = useAiVisibilityTracker(projectId);
  const state = trackerQuery.data;
  const inputRef = useRef<HTMLInputElement>(null);
  usePageShortcuts({ "/": () => inputRef.current?.focus() });

  const head = keyword ? (
    <PageHead
      title="Investigación de prompts"
      tabs={
        <span className="o-chip av-kw-chip">
          <span className="av-kw-chip-text" title={keyword}>
            {keyword}
          </span>
          <button
            type="button"
            className="o-x"
            aria-label="Cerrar esta palabra clave y mostrar todas"
            onClick={() =>
              void navigate({
                to: "/p/$projectId/ai-visibility/research",
                params: { projectId },
              })
            }
          >
            <XIcon aria-hidden />
          </button>
        </span>
      }
    />
  ) : (
    <PageHead
      title="Investigación de prompts"
      description={RESEARCH_DESCRIPTION}
    />
  );
  const band = state?.configured ? (
    <KeywordSearch
      key={`search:${keyword ?? ""}`}
      projectId={projectId}
      keyword={keyword}
      inputRef={inputRef}
    />
  ) : null;

  if (trackerQuery.isError)
    return (
      <PageFrame head={head}>
        <Panel>
          <AiLoadFailed
            title="No se pudo cargar la investigación de prompts"
            error={trackerQuery.error}
            retry={() => void trackerQuery.refetch()}
            retrying={trackerQuery.isFetching}
          />
        </Panel>
      </PageFrame>
    );
  if (!state)
    return (
      <PageFrame head={head}>
        <KeywordListGhost />
      </PageFrame>
    );
  if (!state.configured)
    return (
      <PageFrame head={head}>
        <Panel>
          <SectionMessage
            icon={BinocularsIcon}
            title="La investigación de prompts empieza con un rastreador"
            actions={
              <Link
                to="/p/$projectId/ai-visibility"
                params={{ projectId }}
                className="o-btn o-btn-primary"
              >
                Configurar seguimiento de prompts
              </Link>
            }
          />
        </Panel>
      </PageFrame>
    );
  if (keyword)
    return (
      <PromptResearchKeyword
        key={keyword}
        projectId={projectId}
        state={state}
        keyword={keyword}
        head={head}
        band={band}
      />
    );
  return (
    <PageFrame head={head} band={band}>
      <KeywordList projectId={projectId} />
    </PageFrame>
  );
}

/** Keywords worth researching: your tracked topics and the ones you saved. */
function KeywordList({ projectId }: { projectId: string }) {
  const query = useQuery(aiResearchKeywordsQueryOptions(projectId));
  const data = query.data;
  let body: ReactNode;
  if (query.isPending) body = <TileGhosts />;
  else if (query.isError)
    body = (
      <div className="av-gap-top">
        <AiQueryError
          error={query.error}
          retry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      </div>
    );
  else if (!query.data.keywords.length)
    body = (
      <p className="av-tiles-empty">
        Añade temas a tu seguimiento o palabras clave aquí, o busca una palabra
        clave arriba.
      </p>
    );
  else
    body = (
      <ul className="o-tiles av-tiles">
        {query.data.keywords.map((keyword) => (
          <li key={keyword}>
            <Link
              to="/p/$projectId/ai-visibility/research"
              params={{ projectId }}
              search={{ q: keyword }}
              className="o-tile"
            >
              <MagnifyingGlassIcon aria-hidden />
              <span className="o-tile-main">
                <b>{keyword}</b>
              </span>
              {query.data.trackedTopics.includes(keyword) ? (
                <span className="o-note">Tema seguido</span>
              ) : null}
              <CaretRightIcon className="o-chev" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    );
  return (
    <Panel className="av-kw-panel" labelledBy="av-kw-title">
      <div className="o-sub-head">
        <h2 className="o-sub-title" id="av-kw-title">
          Tus palabras clave
          {data ? <span className="o-hint">{data.keywords.length}</span> : null}
        </h2>
        {data ? (
          <EditResearchKeywordsButton
            projectId={projectId}
            saved={data.keywords.filter(
              (keyword) => !data.trackedTopics.includes(keyword),
            )}
          />
        ) : null}
      </div>
      {body}
    </Panel>
  );
}

function TileGhosts() {
  return (
    <ul className="o-tiles av-tiles" aria-hidden>
      {[38, 30, 44, 26].map((width, index) => (
        <li key={index} className="o-tile">
          <span className="o-ghost" style={{ width: `${width}%` }} />
        </li>
      ))}
    </ul>
  );
}

function KeywordListGhost() {
  return (
    <Panel className="av-kw-panel">
      <div className="o-sub-head">
        <span className="o-ghost" style={{ width: 120 }} />
      </div>
      <TileGhosts />
    </Panel>
  );
}

/** The search bar: one keyword, researched on submit. */
function KeywordSearch({
  projectId,
  keyword,
  inputRef,
}: {
  projectId: string;
  keyword: string | undefined;
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(keyword ?? "");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      noValidate
      role="search"
      aria-label="Investigación de prompts"
      onSubmit={(event) => {
        event.preventDefault();
        if (!draft.trim()) {
          setError("Introduce una palabra clave.");
          return;
        }
        void navigate({
          to: "/p/$projectId/ai-visibility/research",
          params: { projectId },
          search: { q: draft.trim() },
        });
      }}
    >
      <div
        className="o-search o-lens o-thick o-cast av-search-bar"
        data-glass="search"
        data-invalid={error ? "" : undefined}
      >
        <label className="o-q">
          <MagnifyingGlassIcon aria-hidden />
          <input
            ref={inputRef}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setError(null);
            }}
            placeholder="Introduce una palabra clave, como software de nóminas"
            aria-label="Palabra clave"
            aria-invalid={error ? true : undefined}
            aria-describedby={
              error ? "ai-keyword-research-error" : "ai-keyword-research-cost"
            }
            maxLength={100}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <div className="o-search-tools">
          <button type="submit" className="o-btn o-btn-primary">
            Investigar
          </button>
        </div>
      </div>
      {error ? (
        <p
          id="ai-keyword-research-error"
          role="alert"
          className="o-search-note o-bad"
        >
          <InfoIcon aria-hidden />
          {error}
        </p>
      ) : (
        <p id="ai-keyword-research-cost" className="o-search-note">
          <InfoIcon aria-hidden />
          Unos 0,25 $ en créditos por palabra clave.
        </p>
      )}
    </form>
  );
}
