import type { ReactNode } from "react";
import {
  WarningIcon,
  ArrowClockwiseIcon,
  MagnifyingGlassMinusIcon,
} from "@phosphor-icons/react";
import { getErrorCode } from "@/client/lib/error-messages";
import { GetCreditsButton } from "@/client/features/billing/InsufficientCreditsError";
import { fmtInt, Pager, Seg, Spinner } from "@/client/components/optic";
import {
  BACKLINKS_PAGE_SIZES,
  DEFAULT_BACKLINKS_SPAM_THRESHOLD,
  type BacklinksTab,
} from "@/types/schemas/backlinks";
import { plural } from "./shared";
import { GhostRows } from "./States";

export type ResultsStatus = {
  /** No rows for this view yet: the first load of a view. */
  loading: boolean;
  /** Rows on screen are from the previous sort, page or filters. */
  refreshing: boolean;
  /** Rows for the current request, or the last good ones after a failed refetch. */
  hasRows: boolean;
  errorMessage: string | null;
  error: unknown;
  /** Over the filter-condition budget: the request never ran. */
  budgetError: string | null;
  onRetry?: () => void;
  retrying: boolean;
};

const openFilters = () =>
  document.querySelector<HTMLButtonElement>("[data-filter-trigger]")?.click();

/**
 * What the results panel shows under its head: the table, or the message that
 * takes its place (loading, error, empty, over the filter budget).
 */
export function ResultsBody({
  tab,
  status,
  filtered,
  spamHidden,
  onShowSpam,
  noun,
  isEmpty,
  onClearFilters,
  children,
}: {
  tab: BacklinksTab;
  status: ResultsStatus;
  filtered: boolean;
  /** Links only: likely spam is hidden, so an empty list may not be the whole story. */
  spamHidden: boolean;
  onShowSpam: () => void;
  noun: { one: string; many: string };
  isEmpty: boolean;
  onClearFilters: () => void;
  children: ReactNode;
}) {
  if (status.budgetError) {
    return (
      <Message
        tone="warn"
        title="Demasiados filtros para una sola petición"
        text={status.budgetError}
        actions={
          <button
            type="button"
            className="o-btn o-btn-secondary o-sm"
            onClick={openFilters}
          >
            Editar filtros
          </button>
        }
      />
    );
  }
  if (status.loading) {
    return <GhostRows tab={tab} label={`Cargando ${noun.many}`} />;
  }
  const outOfCredits = getErrorCode(status.error) === "INSUFFICIENT_CREDITS";
  const retry = status.onRetry ? (
    <button
      type="button"
      className="o-btn o-btn-secondary o-sm"
      disabled={status.retrying}
      onClick={status.onRetry}
    >
      {status.retrying ? (
        <Spinner size="xs" />
      ) : (
        <ArrowClockwiseIcon aria-hidden />
      )}
      Reintentar
    </button>
  ) : null;

  if (status.errorMessage && !status.hasRows) {
    return (
      <Message
        tone={outOfCredits ? "warn" : "bad"}
        title={
          outOfCredits
            ? "Te has quedado sin créditos"
            : `No se han podido cargar los resultados`
        }
        text={status.errorMessage}
        actions={outOfCredits ? <GetCreditsButton /> : retry}
      />
    );
  }
  if (isEmpty && !status.errorMessage) {
    return filtered ? (
      <Message
        icon={MagnifyingGlassMinusIcon}
        title={`No hay ${noun.many} que coincidan con estos filtros`}
        text="Prueba con un rango más amplio o con menos palabras."
        actions={
          <>
            <button
              type="button"
              className="o-btn o-btn-secondary o-sm"
              onClick={openFilters}
            >
              Editar filtros
            </button>
            <button
              type="button"
              className="o-btn o-btn-quiet o-sm"
              onClick={onClearFilters}
            >
              Borrar todos los filtros
            </button>
          </>
        }
      />
    ) : spamHidden ? (
      <Message
        icon={MagnifyingGlassMinusIcon}
        title={`No hay ${noun.many} sin posible spam`}
        text={`Se ocultan los enlaces con una puntuación de spam de ${DEFAULT_BACKLINKS_SPAM_THRESHOLD} o más.`}
        actions={
          <button
            type="button"
            className="o-btn o-btn-secondary o-sm"
            onClick={onShowSpam}
          >
            Mostrar posible spam
          </button>
        }
      />
    ) : (
      <Message
        icon={MagnifyingGlassMinusIcon}
        title={`No se han encontrado ${noun.many}`}
        text={
          tab === "pages"
            ? "Ninguna página de este sitio tiene aún enlaces desde otros sitios."
            : "El rastreador aún no ha encontrado enlaces a este sitio. Los sitios nuevos pueden tardar unas semanas en aparecer."
        }
      />
    );
  }
  return (
    <>
      {status.errorMessage ? (
        <div className="o-error-strip bl-strip" role="alert">
          <WarningIcon aria-hidden />
          <span>{status.errorMessage}</span>
          {outOfCredits ? <GetCreditsButton /> : retry}
        </div>
      ) : null}
      <div className="bl-grid" data-busy={status.refreshing ? "" : undefined}>
        {children}
      </div>
    </>
  );
}

function Message({
  icon: Icon = WarningIcon,
  tone = "neutral",
  title,
  text,
  actions,
}: {
  icon?: typeof WarningIcon;
  tone?: "neutral" | "warn" | "bad";
  title: string;
  text: string;
  actions?: ReactNode;
}) {
  return (
    <div
      className="o-msg o-msg-divider"
      role={tone === "neutral" ? undefined : "alert"}
    >
      <span
        className={
          tone === "bad"
            ? "o-ic o-bad"
            : tone === "warn"
              ? "o-ic o-warn"
              : "o-ic"
        }
      >
        <Icon aria-hidden />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {actions ? <div className="o-actions">{actions}</div> : null}
    </div>
  );
}

export function ResultsFooter({
  noun,
  shown,
  refreshing,
  pagination,
  onPageChange,
  onPageSizeChange,
}: {
  noun: { one: string; many: string };
  shown: number;
  refreshing: boolean;
  pagination: {
    page: number;
    pageSize: number;
    totalCount: number | null;
    hasMore: boolean;
  };
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const { page, pageSize, totalCount, hasMore } = pagination;
  const start = (page - 1) * pageSize + 1;
  const end = start + shown - 1;
  const pageCount =
    totalCount != null
      ? Math.max(1, Math.ceil(totalCount / pageSize))
      : hasMore
        ? page + 1
        : page;
  const showSizes =
    (totalCount ?? (hasMore ? Infinity : shown)) > BACKLINKS_PAGE_SIZES[0];

  return (
    <footer className="o-res-foot">
      <span className="bl-foot-count o-tnum">
        {refreshing ? <Spinner size="xs" label="Actualizando" /> : null}
        {shown === 0
          ? totalCount != null
            ? `${fmtInt(totalCount)} ${plural(totalCount, noun)}`
            : ""
          : totalCount != null && totalCount > shown
            ? `${fmtInt(start)}–${fmtInt(end)} de ${fmtInt(totalCount)} ${noun.many}`
            : totalCount == null && (hasMore || page > 1)
              ? `${fmtInt(start)}–${fmtInt(end)} ${noun.many}`
              : `${fmtInt(shown)} ${plural(shown, noun)}`}
      </span>
      <div className="o-right">
        {showSizes ? (
          <>
            <span>Filas</span>
            <Seg
              size="sm"
              label="Filas por página"
              value={pageSize}
              onChange={onPageSizeChange}
              options={BACKLINKS_PAGE_SIZES.map((size) => ({
                value: size,
                label: String(size),
              }))}
            />
          </>
        ) : null}
        <Pager page={page} pageCount={pageCount} onPage={onPageChange} />
      </div>
    </footer>
  );
}
