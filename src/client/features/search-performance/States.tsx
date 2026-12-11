import {
  WarningIcon,
  ArrowClockwiseIcon,
  MagnifyingGlassMinusIcon,
} from "@phosphor-icons/react";
import { cssVars, Spinner } from "@/client/components/optic";
import { getStandardErrorMessage } from "@/client/lib/error-messages";

const ROWS = [58, 44, 66, 38, 52, 62, 46, 56];

/**
 * The first load: every panel keeps its shape, and one line says what is
 * being fetched.
 */
export function LoadingPanels({ showPosition }: { showPosition: boolean }) {
  return (
    <>
      <section
        className="o-panel o-thick o-cast sp-summary"
        aria-busy
        aria-label="Cargando el rendimiento"
      >
        <div
          className="sp-tiles"
          aria-hidden
          style={cssVars({ "--n": showPosition ? "4" : "3" })}
        >
          {(showPosition ? [0, 1, 2, 3] : [0, 1, 2]).map((index) => (
            <div key={index} className="sp-tile sp-tile-ghost">
              <span className="o-ghost" style={{ width: 84, height: 6 }} />
              <span className="o-ghost" style={{ width: 72, height: 16 }} />
              <span className="o-ghost" style={{ width: 44, height: 6 }} />
            </div>
          ))}
        </div>
        <div className="sp-chart-wrap">
          <div className="o-load-line sp-load-inline" role="status">
            <Spinner />
            <span>
              Cargando tus datos de Search Console
              <span className="o-sep"> · </span>
              suele tardar unos segundos
            </span>
          </div>
          <span className="o-ghost sp-chart-ghost" />
        </div>
      </section>
      <section className="o-panel o-thick o-cast sp-moved" aria-hidden>
        <header className="o-res-head">
          <span className="o-ghost" style={{ width: 120, height: 10 }} />
        </header>
        <div className="sp-moved-body">
          {[0, 1].map((side) => (
            <div key={side} className="sp-moved-side">
              <span
                className="o-ghost"
                style={{ width: 96, height: 8, margin: "14px 20px 18px" }}
              />
              <div className="o-tbl o-skeleton">
                {ROWS.slice(side, side + 5).map((width, index) => (
                  <div key={index} className="o-row sp-ghost-row">
                    <span className="o-cell">
                      <span
                        className="o-ghost"
                        style={{ width: `${width}%` }}
                      />
                    </span>
                    <span className="o-cell">
                      <span
                        className="o-ghost"
                        style={{ width: 32, marginLeft: "auto" }}
                      />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="o-panel o-thick o-cast" aria-hidden>
        <header className="o-res-head">
          <span className="o-ghost" style={{ width: 280, height: 14 }} />
        </header>
        <div
          className="o-tbl o-skeleton sp-ghost-tbl"
          style={cssVars({ "--cols": "minmax(0, 1fr) repeat(3, 96px)" })}
        >
          {ROWS.map((width, index) => (
            <div key={index} className="o-row">
              <span className="o-cell">
                <span className="o-ghost" style={{ width: `${width}%` }} />
              </span>
              {[0, 1, 2].map((col) => (
                <span key={col} className="o-cell">
                  <span
                    className="o-ghost"
                    style={{
                      width: 40 + ((index + col) % 3) * 8,
                      marginLeft: "auto",
                    }}
                  />
                </span>
              ))}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

/** The report failed. With a report still on screen it is a strip above it. */
export function ReportError({
  error,
  retrying,
  onRetry,
  inline,
}: {
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
  inline: boolean;
}) {
  const message = getStandardErrorMessage(
    error,
    "Search Console no ha respondido.",
  );
  const retry = (
    <button
      type="button"
      className="o-btn o-btn-secondary o-sm"
      onClick={onRetry}
      disabled={retrying}
    >
      {retrying ? <Spinner size="xs" /> : <ArrowClockwiseIcon aria-hidden />}
      Reintentar
    </button>
  );
  if (inline) {
    return (
      <div className="o-panel o-thick o-cast sp-strip-panel" role="alert">
        <div className="o-error-strip">
          <WarningIcon aria-hidden />
          <span>
            No se ha podido actualizar el informe. {message} Las cifras de abajo
            son las anteriores.
          </span>
          {retry}
        </div>
      </div>
    );
  }
  return (
    <section className="o-panel o-thick o-cast" role="alert">
      <div className="o-msg">
        <span className="o-ic o-bad">
          <WarningIcon aria-hidden />
        </span>
        <h3>No se han podido cargar tus datos de Search Console</h3>
        <p>{message}</p>
        <div className="o-actions">{retry}</div>
      </div>
    </section>
  );
}

/**
 * Connected, but Search Console has nothing for these dates: one message for
 * the whole report instead of an empty chart, list and table, with the step
 * most likely to bring data back.
 */
export function NoData({
  period,
  filtered,
  isGenerativeAi = false,
  onClearFilters,
  onShowAll,
  onWiden,
}: {
  /** "Nov 1 – Nov 28" */
  period: string;
  filtered: boolean;
  isGenerativeAi?: boolean;
  onClearFilters: () => void;
  /** Set when viewing generative AI scope so the user can return to all search. */
  onShowAll?: () => void;
  /** Set when a longer range is available. */
  onWiden?: () => void;
}) {
  return (
    <section className="o-panel o-thick o-cast">
      <div className="o-msg">
        <span className="o-ic">
          <MagnifyingGlassMinusIcon aria-hidden />
        </span>
        <h3>
          {isGenerativeAi
            ? `No hay datos de búsqueda con IA para ${period}`
            : `No hay datos de Search Console para ${period}`}
        </h3>
        <p>
          {isGenerativeAi
            ? filtered
              ? "Nada coincide con los filtros elegidos en los resultados de búsqueda con IA de estas fechas."
              : "Google no ha registrado clics ni impresiones de sus funciones de búsqueda con IA para esta propiedad en estas fechas. Los datos empiezan el 18 de mayo de 2026."
            : filtered
              ? "Nada coincide con los filtros elegidos en estas fechas."
              : "Un sitio nuevo puede tardar unos días en aparecer."}
        </p>
        <div className="o-actions">
          {filtered ? (
            <button
              type="button"
              className="o-btn o-btn-secondary o-sm"
              onClick={onClearFilters}
            >
              Borrar filtros
            </button>
          ) : null}
          {!filtered && onShowAll ? (
            <button
              type="button"
              className="o-btn o-btn-secondary o-sm"
              onClick={onShowAll}
            >
              Ver toda la búsqueda
            </button>
          ) : null}
          {onWiden ? (
            <button
              type="button"
              className={
                filtered || onShowAll
                  ? "o-btn o-btn-quiet o-sm"
                  : "o-btn o-btn-secondary o-sm"
              }
              onClick={onWiden}
            >
              Ver los últimos 3 meses
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
