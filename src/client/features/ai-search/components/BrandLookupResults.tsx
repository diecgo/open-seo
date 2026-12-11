import type { ReactNode } from "react";
import {
  InfoIcon,
  ArrowClockwiseIcon,
  MagnifyingGlassIcon,
  WarningIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { fmtInt, SectionMessage, Spinner } from "@/client/components/optic";
import {
  TrendChart,
  trendRange,
} from "@/client/features/keywords/optic/TrendChart";
import { formatPlatformLabel } from "@/client/features/ai-search/platformLabels";
import { RESEARCH_SCOPE_LABELS } from "@/shared/researchScope";
import type { BrandLookupResult } from "@/types/schemas/ai-search";
import { BrandLookupCitations } from "./BrandLookupCitationsCard";
import {
  BrandLookupShareOfVoice,
  sharePercent,
} from "./BrandLookupShareOfVoice";
import { DomainLevelBadge } from "./DomainLevelBadge";
import { ago, ModelIcon } from "./marks";

const DOMAIN_LEVEL_TIP =
  "Los proveedores de búsqueda con IA informan de las menciones por dominio, no por página. Esta cifra cubre todo el dominio; las páginas citadas de abajo se limitan a tu ámbito.";

type Platform = BrandLookupResult["perPlatform"][number];

/**
 * A lookup's results, summary first: how often AI answers cite the brand, the
 * demand behind those answers, and its share against competitors. The prompts
 * and pages that cite it follow.
 */
export function BrandLookupResults({
  result,
  projectId,
  onAddCompetitors,
  onRetry,
  retrying,
  onSearchAgain,
}: {
  result: BrandLookupResult;
  projectId: string;
  /** Opens the competitors field in the search bar. */
  onAddCompetitors: () => void;
  onRetry: () => void;
  retrying: boolean;
  /** Focuses the search bar. */
  onSearchAgain: () => void;
}) {
  if (!result.hasData) {
    const failed = result.perPlatform.filter((p) => p.status === "error");
    const allFailed =
      result.perPlatform.length > 0 &&
      failed.length === result.perPlatform.length;
    return (
      <section className="o-panel o-thick o-cast">
        {allFailed ? (
          <SectionMessage
            icon={WarningIcon}
            tone="warn"
            title="Los datos de menciones en IA no están disponibles ahora mismo"
            actions={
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
                Reintentar
              </button>
            }
          >
            No hemos podido obtener los datos de ChatGPT ni de Google AI
            Overview para {result.resolvedTarget}. Vuelve a intentarlo en unos
            minutos.
          </SectionMessage>
        ) : (
          <SectionMessage
            icon={InfoIcon}
            title={`No se encontraron menciones en IA de ${result.resolvedTarget}`}
            actions={
              <button
                type="button"
                className="o-btn o-btn-secondary o-sm"
                onClick={onSearchAgain}
              >
                <MagnifyingGlassIcon aria-hidden />
                Buscar otra marca
              </button>
            }
          >
            {failed.length > 0
              ? `${failed.map((p) => formatPlatformLabel(p.platform)).join(" y ")} no ${failed.length === 1 ? "estaba disponible" : "estaban disponibles"}, así que pueden faltar algunas menciones.`
              : "Ni ChatGPT ni Google AI Overview la citan en las respuestas de la muestra del proveedor."}
          </SectionMessage>
        )}
      </section>
    );
  }

  return (
    <>
      <Overview result={result} onAddCompetitors={onAddCompetitors} />
      <BrandLookupCitations result={result} projectId={projectId} />
    </>
  );
}

function Overview({
  result,
  onAddCompetitors,
}: {
  result: BrandLookupResult;
  onAddCompetitors: () => void;
}) {
  const sov = result.shareOfVoice;
  const target = sov?.entries.find((entry) => entry.isTarget) ?? null;
  const rank = target && sov ? sov.entries.indexOf(target) + 1 : null;
  const trend = result.monthlyVolume.map((entry) => ({
    year: entry.year,
    month: entry.month,
    searchVolume: entry.volume ?? 0,
  }));
  const range = trendRange(trend);
  const domainLevel = result.aggregatesAreDomainLevel;

  return (
    <section
      className="o-panel bl-overview o-thick o-cast"
      aria-labelledby="bl-title"
    >
      <div className="bl-ov-main">
        <div className="o-ov-top">
          <div className="o-ov-head">
            <h2 id="bl-title" title={result.resolvedTarget}>
              {result.resolvedTarget}
            </h2>
            <span className="o-tag">
              {result.detectedTargetType === "domain"
                ? "Dominio"
                : "Nombre de marca"}
              {result.scope ? (
                <>
                  <span className="bl-tag-sep" aria-hidden>
                    ·
                  </span>
                  {RESEARCH_SCOPE_LABELS[result.scope]}
                </>
              ) : null}
            </span>
            {domainLevel ? (
              <DomainLevelBadge tooltip={DOMAIN_LEVEL_TIP} />
            ) : null}
            <span className="o-grow" />
            <span className="pe-when">
              Actualizado {ago(new Date(result.fetchedAt).getTime())}
            </span>
          </div>
          <dl className="o-metrics">
            <Metric
              label="Menciones en IA"
              help="Respuestas de IA que mencionan la marca o citan su web."
              value={result.totalMentions}
              split={result.perPlatform.map((p) => ({
                platform: p,
                value: p.mentions,
              }))}
            />
            <Metric
              label="Volumen de búsqueda en IA"
              help="Búsquedas mensuales estimadas de prompts en los que la marca aparece en respuestas de IA."
              value={result.totalAiSearchVolume}
              split={result.perPlatform.map((p) => ({
                platform: p,
                value: p.aiSearchVolume,
              }))}
            />
            {target && sov ? (
              <div className="o-metric">
                <dt>Cuota de voz</dt>
                <dd>
                  <span
                    className={target.sharePct == null ? "o-v o-nil" : "o-v"}
                  >
                    {target.sharePct == null
                      ? "–"
                      : sharePercent(target.sharePct)}
                  </span>
                </dd>
                <p className="bl-split">
                  {rank === 1
                    ? `Por delante de ${sov.entries.length - 1} ${sov.entries.length === 2 ? "competidor" : "competidores"}`
                    : `${ordinal(rank ?? 0)} de ${sov.entries.length}, por detrás de ${sov.entries[0]?.label}`}
                </p>
              </div>
            ) : null}
          </dl>
        </div>
        <div className="o-trend-wrap">
          <div className="o-sub-head">
            <h3 className="o-sub-title">
              Demanda de búsqueda por mes
              {range ? <span className="o-hint">{range}</span> : null}
            </h3>
          </div>
          {trend.length > 0 ? (
            <TrendChart
              trend={trend}
              label={`Búsquedas mensuales de prompts cuyas respuestas citan ${result.resolvedTarget}`}
            />
          ) : (
            <div className="o-chart-empty">
              No hay datos mensuales para esta búsqueda
            </div>
          )}
          <p className="bl-trend-note">
            Búsquedas mensuales de los prompts de la muestra cuyas respuestas de
            IA citan {result.resolvedTarget}.
          </p>
        </div>
      </div>
      <aside className="bl-ov-side" aria-label="Cuota de voz">
        {sov ? (
          <BrandLookupShareOfVoice
            shareOfVoice={sov}
            isDomainLevel={domainLevel}
          />
        ) : (
          <CompareInvite onAdd={onAddCompetitors} />
        )}
      </aside>
    </section>
  );
}

function Metric({
  label,
  help,
  value,
  split,
}: {
  label: string;
  help: string;
  value: number | null;
  split: { platform: Platform; value: number | null }[];
}) {
  return (
    <div className="o-metric">
      <dt title={help}>{label}</dt>
      <dd>
        <span className={value == null ? "o-v o-nil" : "o-v"}>
          {fmtInt(value)}
        </span>
      </dd>
      <p className="bl-split">
        {split.map(({ platform, value: part }) => (
          <span
            key={platform.platform}
            title={
              platform.platform === "chat_gpt"
                ? "Los datos de ChatGPT solo cubren inglés de EE. UU."
                : undefined
            }
          >
            <ModelIcon k={platform.platform} />
            {platform.platform === "chat_gpt" ? "ChatGPT" : "Google"}{" "}
            {platform.status === "error" ? (
              <em className="bl-bad">no disponible</em>
            ) : (
              <b className="o-tnum">{fmtInt(part)}</b>
            )}
          </span>
        ))}
      </p>
    </div>
  );
}

function CompareInvite({ onAdd }: { onAdd: () => void }): ReactNode {
  return (
    <div className="bl-invite">
      <span className="bl-invite-ic">
        <UsersIcon aria-hidden />
      </span>
      <h3>Compara con tus competidores</h3>
      <p>
        Añade hasta cinco marcas o dominios para ver tu cuota de menciones en IA
        frente a la suya.
      </p>
      <button
        type="button"
        className="o-btn o-btn-secondary o-sm"
        onClick={onAdd}
      >
        Añadir competidores
      </button>
    </div>
  );
}

function ordinal(n: number) {
  return `${n}.º`;
}
