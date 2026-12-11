import { fmtUsd } from "@/client/lib/money";
import { formatNextCheck } from "../scheduleTime";
import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { WarningIcon, ClockIcon, TrendUpIcon } from "@phosphor-icons/react";
import { Seg } from "@/client/components/optic";
import { CountryFlag } from "@/client/components/CountryFlag";
import { parseDbTimestamp } from "@/client/lib/db-timestamp";
import { getRankConfigTrend } from "@/serverFunctions/rank-tracking";
import { SERP_LANGUAGE_OPTIONS } from "@/shared/keyword-locations";
import { devicesLabel } from "@/shared/rank-tracking";
import type {
  RankTrackingConfig,
  RankTrackingRow,
} from "@/types/schemas/rank-tracking";
import {
  BucketLegend,
  DistributionChart,
  type DistributionPoint,
} from "./DistributionChart";
import {
  marketLabel,
  plural,
  signed,
  summarize,
  type Device,
} from "./positions";
import { MoversColumn } from "./Movers";

const SCHEDULE_CHECKS = {
  daily: "Comprobación diaria",
  weekly: "Comprobación semanal",
  monthly: "Comprobación mensual",
};

const RANGES = [
  { value: 30, label: "30 días" },
  { value: 90, label: "90 días" },
  { value: 730, label: "Todas" },
];

/**
 * The tracker at a glance: where its keywords rank now and what changed, how
 * the spread of positions moved over time, and the biggest moves to look at.
 */
export function OverviewPanel({
  config,
  projectId,
  rows,
  device,
  since,
  costUsd,
  hasHistory,
  onOpenKeyword,
}: {
  config: RankTrackingConfig;
  projectId: string;
  rows: RankTrackingRow[];
  device: Device;
  /** "last week": read as "since last week". */
  since: string;
  costUsd: number | undefined;
  /** At least two checks on this device. */
  hasHistory: boolean;
  onOpenKeyword: (row: RankTrackingRow) => void;
}) {
  const summary = useMemo(() => summarize(rows, device), [rows, device]);
  const depth = config.serpDepth;
  // With one check there is nothing to compare: the previous position is the
  // same check, so every keyword would read as "no change".
  const compared = hasHistory && summary.compared > 0;

  return (
    <section
      className="o-panel o-overview o-thick o-cast rt-overview"
      aria-labelledby="rt-domain-title"
    >
      <div className="o-ov-main">
        <div className="o-ov-top">
          <div className="o-ov-head">
            <h2 id="rt-domain-title" title={config.domain}>
              {config.domain}
            </h2>
          </div>
          <TrackerMeta config={config} costUsd={costUsd} />
          {summary.checked === 0 ? (
            <p className="rt-first-check">
              <ClockIcon aria-hidden />
              <span>
                Aún no hay posiciones. Aparecerán aquí tras la primera
                comprobación
                {config.scheduleInterval !== "manual" && config.nextCheckAt
                  ? `, prevista para el ${formatNextCheck(config.nextCheckAt)}.`
                  : "."}
              </span>
            </p>
          ) : (
            <dl className="o-metrics rt-metrics">
              <Metric
                label="Top 3"
                value={summary.top3}
                change={compared ? summary.top3 - summary.prevTop3 : null}
                since={since}
              />
              <Metric
                label="Top 10"
                value={summary.top10}
                change={compared ? summary.top10 - summary.prevTop10 : null}
                since={since}
              />
              <Metric
                label={`En el top ${depth}`}
                value={summary.ranking}
                of={summary.checked}
                change={compared ? summary.ranking - summary.prevRanking : null}
                since={since}
              />
              <div className="o-metric">
                <dt>Cambios desde {since}</dt>
                <dd>
                  {compared ? (
                    <span className="rt-moved">
                      <span
                        data-dir="up"
                        data-zero={
                          summary.up + summary.entered === 0 ? "" : undefined
                        }
                        title={`${summary.up} suben, ${summary.entered} nuevas`}
                      >
                        ↑ {summary.up + summary.entered}
                      </span>
                      <span
                        data-dir="down"
                        data-zero={
                          summary.down + summary.lost === 0 ? "" : undefined
                        }
                        title={`${summary.down} bajan, ${summary.lost} perdidas`}
                      >
                        ↓ {summary.down + summary.lost}
                      </span>
                    </span>
                  ) : (
                    <span className="o-v o-nil">–</span>
                  )}
                </dd>
              </div>
            </dl>
          )}
        </div>
        <TrendSection
          projectId={projectId}
          configId={config.id}
          device={device}
        />
      </div>
      <MoversColumn
        rows={rows}
        device={device}
        depth={depth}
        since={since}
        hasChecks={summary.checked > 0}
        compared={compared}
        onOpenKeyword={onOpenKeyword}
      />
    </section>
  );
}

function TrackerMeta({
  config,
  costUsd,
}: {
  config: RankTrackingConfig;
  costUsd: number | undefined;
}) {
  const market = marketLabel(config);
  const language =
    SERP_LANGUAGE_OPTIONS.find((option) => option.code === config.languageCode)
      ?.label ?? config.languageCode;
  const items: ReactNode[] = [
    <span
      key="market"
      className="rt-meta-market"
      title={config.locationName ?? undefined}
    >
      <CountryFlag locationCode={config.locationCode} className="o-flag" />
      {market}
    </span>,
    <span key="language">{language}</span>,
    <span
      key="devices"
      title={
        config.devices === "desktop"
          ? undefined
          : "Los resultados en móvil suelen diferir de los de escritorio. Search Console promedia ambos, así que sus posiciones pueden no coincidir."
      }
    >
      {devicesLabel(config.devices)}
    </span>,
    <span key="schedule">
      {config.scheduleInterval === "manual"
        ? "Comprobación manual"
        : SCHEDULE_CHECKS[config.scheduleInterval]}
    </span>,
    <span key="depth">Top {config.serpDepth} resultados</span>,
  ];
  if (costUsd != null && costUsd > 0) {
    items.push(
      <span key="cost">Hasta {fmtUsd(costUsd)} por comprobación</span>,
    );
  }
  return <p className="rt-meta">{items}</p>;
}

function Metric({
  label,
  value,
  of,
  change,
  since,
}: {
  label: string;
  value: number;
  of?: number;
  change: number | null;
  since: string;
}) {
  return (
    <div className="o-metric">
      <dt>{label}</dt>
      <dd>
        <span className="o-v">{value}</span>
        {of != null ? <span className="o-u">de {of}</span> : null}
        {change != null ? (
          <span
            className="rt-delta"
            data-dir={change > 0 ? "up" : change < 0 ? "down" : "same"}
            title={
              change === 0
                ? `Sin cambios desde ${since}`
                : `${signed(change)} desde ${since}`
            }
          >
            {change === 0 ? "±0" : signed(change)}
          </span>
        ) : null}
      </dd>
    </div>
  );
}

function TrendSection({
  projectId,
  configId,
  device,
}: {
  projectId: string;
  configId: string;
  device: Device;
}) {
  const [sinceDays, setSinceDays] = useState(730);
  const trendQuery = useQuery({
    queryKey: ["rankConfigTrend", projectId, configId, device, sinceDays],
    queryFn: () =>
      getRankConfigTrend({ data: { projectId, configId, device, sinceDays } }),
  });
  const points = useMemo<DistributionPoint[]>(
    () =>
      (trendQuery.data ?? []).map((point) => ({
        checkedAt: parseDbTimestamp(point.checkedAt).getTime(),
        top3: point.top3,
        top4to10: point.top4to10,
        top11to20: point.top11to20,
        notRanking: point.notRanking,
        notChecked: point.notChecked,
      })),
    [trendQuery.data],
  );
  const first = points[0];
  const last = points.at(-1);

  return (
    <div className="o-trend-wrap">
      <div className="o-sub-head">
        <h3 className="o-sub-title">
          Posiciones a lo largo del tiempo
          {points.length > 1 && first && last ? (
            <span className="o-hint">
              {plural(points.length, "comprobación", "comprobaciones")} ·{" "}
              {new Date(first.checkedAt).toLocaleDateString("es-ES", {
                month: "short",
                day: "numeric",
              })}{" "}
              –{" "}
              {new Date(last.checkedAt).toLocaleDateString("es-ES", {
                month: "short",
                day: "numeric",
              })}
            </span>
          ) : null}
        </h3>
        <Seg
          size="sm"
          label="Periodo"
          value={sinceDays}
          onChange={setSinceDays}
          options={RANGES}
        />
      </div>
      <BucketLegend />
      {trendQuery.isPending ? (
        <div className="rt-dist rt-dist-ghost" aria-busy>
          <div className="rt-dist-plot">
            {Array.from({ length: 12 }, (_, index) => (
              <div key={index} className="rt-dist-col">
                <span
                  className="o-ghost rt-dist-bar"
                  style={{ height: "88%" }}
                />
              </div>
            ))}
          </div>
        </div>
      ) : trendQuery.isError ? (
        <div className="o-chart-empty rt-chart-msg" role="alert">
          <span>
            <WarningIcon aria-hidden />
            No se ha podido cargar el historial de posiciones.{" "}
            <button
              type="button"
              className="rt-link"
              onClick={() => void trendQuery.refetch()}
            >
              Reintentar
            </button>
          </span>
        </div>
      ) : points.length <= 1 ? (
        <div className="o-chart-empty rt-chart-msg">
          <span>
            <TrendUpIcon aria-hidden />
            {points.length === 0
              ? sinceDays < 730
                ? "No hay comprobaciones en este periodo."
                : "El gráfico empieza tras la primera comprobación."
              : "De momento hay una comprobación. La tendencia se completa tras la siguiente."}
          </span>
        </div>
      ) : (
        <DistributionChart
          points={points}
          label="Palabras clave en cada franja de posiciones, por comprobación"
        />
      )}
    </div>
  );
}
