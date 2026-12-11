import { shortDate } from "./positions";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  MonitorIcon,
  PlusIcon,
  ArrowClockwiseIcon,
  GearSixIcon,
  DeviceMobileIcon,
} from "@phosphor-icons/react";
import {
  PageFrame,
  PageHead,
  Seg,
  Spinner,
  cssVars,
} from "@/client/components/optic";
import { parseDbTimestamp } from "@/client/lib/db-timestamp";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";
import type {
  ComparePeriod,
  RankTrackingDetailSearch,
} from "@/types/schemas/rank-tracking-search";
import { formatNextCheck } from "../scheduleTime";
import type { useRankRunPolling } from "../useRankRunPolling";
import { type Device } from "./positions";
import { LocationSwitcher } from "./LocationSwitcher";

const COMPARE_OPTIONS: { value: ComparePeriod; label: string }[] = [
  { value: "1d", label: "1 día" },
  { value: "7d", label: "7 días" },
  { value: "30d", label: "30 días" },
  { value: "90d", label: "90 días" },
];

export function TrackerHead({
  config,
  configs,
  projectId,
  search,
  onEdit,
  onAdd,
  onAddLocation,
}: {
  config: RankTrackingConfig;
  configs: RankTrackingConfig[];
  projectId: string;
  search: RankTrackingDetailSearch;
  onEdit: () => void;
  onAdd?: () => void;
  onAddLocation: () => void;
}) {
  const active = configs.filter((other) => other.isActive);

  return (
    <PageHead
      parent={<RankTrackingCrumb projectId={projectId} />}
      title={config.domain}
      meta={
        <LocationSwitcher
          config={config}
          activeConfigs={active}
          projectId={projectId}
          search={search}
          onAddLocation={onAddLocation}
        />
      }
      actions={
        <div className="rt-head-actions">
          <button type="button" className="o-btn o-btn-quiet" onClick={onEdit}>
            <GearSixIcon aria-hidden />
            <span className="rt-t">Configurar</span>
          </button>
          {onAdd ? (
            <button
              type="button"
              className="o-btn o-btn-primary"
              onClick={onAdd}
            >
              <PlusIcon aria-hidden />
              <span className="rt-t">Añadir palabras clave</span>
            </button>
          ) : null}
        </div>
      }
    />
  );
}

function RankTrackingCrumb({ projectId }: { projectId: string }) {
  return (
    <Link
      className="o-crumb-link"
      to="/p/$projectId/rank-tracking"
      params={{ projectId }}
    >
      Seguimiento de posiciones
    </Link>
  );
}

const USUAL_CHECK_MS = 60 * 60_000;

/**
 * An estimate, not a measure: the bar follows the time since the check
 * started against how long one usually takes, and stops short of full.
 */
function CheckProgress({ startedAt }: { startedAt: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const elapsed = now - parseDbTimestamp(startedAt).getTime();
  const share = Math.min(0.95, Math.max(0.03, elapsed / USUAL_CHECK_MS));
  return (
    <span
      className="rt-progress"
      role="progressbar"
      aria-label="Progreso estimado de la comprobación de posiciones"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
      style={cssVars({ "--p": `${share * 100}%` })}
    />
  );
}

export function ControlBar({
  config,
  device,
  onDevice,
  comparePeriod,
  onCompare,
  comparing,
  run,
  isRunning,
  lastCheckedAt,
  loading,
  canCheck,
  checkBusy,
  onCheck,
  hasKeywords,
}: {
  config: RankTrackingConfig;
  device: Device;
  onDevice: (device: Device) => void;
  comparePeriod: ComparePeriod;
  onCompare: (period: ComparePeriod) => void;
  comparing: boolean;
  run: ReturnType<typeof useRankRunPolling>;
  isRunning: boolean;
  lastCheckedAt: string | null;
  /** Rankings still loading: no status to state yet. */
  loading: boolean;
  canCheck: boolean;
  checkBusy: boolean;
  onCheck: () => void;
  hasKeywords: boolean;
}) {
  return (
    <div className="o-search o-lens o-thick o-cast rt-bar" data-glass="search">
      {config.devices === "both" ? (
        <Seg
          label="Dispositivo"
          value={device}
          onChange={onDevice}
          options={[
            {
              value: "desktop",
              label: (
                <>
                  <MonitorIcon aria-hidden />
                  <span className="rt-t">Escritorio</span>
                </>
              ),
            },
            {
              value: "mobile",
              label: (
                <>
                  <DeviceMobileIcon aria-hidden />
                  <span className="rt-t">Móvil</span>
                </>
              ),
            },
          ]}
        />
      ) : (
        <span className="rt-bar-device">
          {device === "desktop" ? (
            <MonitorIcon aria-hidden />
          ) : (
            <DeviceMobileIcon aria-hidden />
          )}
          {device === "desktop" ? "Solo escritorio" : "Solo móvil"}
        </span>
      )}
      <span className="o-vsep" aria-hidden />
      <span className="rt-bar-label" aria-hidden>
        Cambio en
      </span>
      <Seg
        label="Cambio en"
        value={comparePeriod}
        onChange={onCompare}
        options={COMPARE_OPTIONS}
      />
      <span className="rt-bar-busy" aria-live="polite">
        {comparing ? <Spinner size="xs" label="Actualizando cambios" /> : null}
      </span>
      <span className="o-grow" />
      <span className="rt-run" role="status">
        {isRunning && run ? (
          <>
            {/* One sign per state: a spinner while it prepares, then the bar. */}
            {run.status === "pending" ? <Spinner size="xs" /> : null}
            <span>
              {run.status === "pending"
                ? "Preparando la comprobación"
                : `Comprobando ${run.keywordsTotal ? `${run.keywordsTotal} ` : "las "}${run.keywordsTotal === 1 ? "palabra clave" : "palabras clave"}`}
            </span>
            {run.status === "running" ? (
              <CheckProgress startedAt={run.startedAt} />
            ) : null}
          </>
        ) : loading ? null : (
          <>
            <span>
              {lastCheckedAt
                ? `Comprobado el ${shortDate(lastCheckedAt)}`
                : "Aún sin comprobar"}
            </span>
            {config.scheduleInterval !== "manual" && config.nextCheckAt ? (
              <span className="rt-run-next">
                · próxima: {formatNextCheck(config.nextCheckAt)}
              </span>
            ) : null}
          </>
        )}
      </span>
      {canCheck ? (
        <>
          <span className="o-vsep rt-check-sep" aria-hidden />
          <button
            type="button"
            className="o-btn o-btn-quiet rt-check"
            disabled={checkBusy || !hasKeywords}
            onClick={onCheck}
            title={hasKeywords ? undefined : "Añade palabras clave primero"}
          >
            <ArrowClockwiseIcon aria-hidden />
            <span className="rt-t">Comprobar ahora</span>
          </button>
        </>
      ) : null}
    </div>
  );
}

/** The tracker page's shape while its settings load, so nothing jumps after. */
export function TrackerLoading({ projectId }: { projectId: string }) {
  return (
    <PageFrame
      head={<TrackerHeadShell projectId={projectId} />}
      band={
        <div className="o-search o-thick o-cast rt-bar" aria-hidden>
          <span
            className="o-ghost"
            style={{ width: 180, height: 10, marginLeft: 12 }}
          />
        </div>
      }
    >
      <OverviewSkeleton />
    </PageFrame>
  );
}

/** The head while the tracker loads. */
export function TrackerHeadShell({ projectId }: { projectId: string }) {
  return (
    <PageHead
      parent={<RankTrackingCrumb projectId={projectId} />}
      title={<span className="o-ghost" style={{ width: 160, height: 12 }} />}
    />
  );
}

export function OverviewSkeleton() {
  return (
    <section
      className="o-panel o-overview o-thick o-cast rt-overview"
      aria-hidden
    >
      <div className="o-ov-main">
        <div className="o-ov-top">
          <div className="o-ov-head">
            <span className="o-ghost" style={{ width: 200, height: 14 }} />
          </div>
          <span className="o-ghost" style={{ width: 360, marginTop: 14 }} />
          <div className="o-metrics">
            {[44, 52, 60, 56].map((width, index) => (
              <div key={index} className="o-metric">
                <span className="o-ghost" style={{ width: 64, height: 6 }} />
                <span
                  className="o-ghost"
                  style={{ width, height: 14, marginTop: 14 }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="o-trend-wrap">
          <div className="o-sub-head">
            <span className="o-ghost" style={{ width: 140 }} />
          </div>
          <div className="rt-dist rt-dist-ghost">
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
        </div>
      </div>
      <div className="o-serp rt-movers">
        <div className="o-sub-head">
          <span className="o-ghost" style={{ width: 110 }} />
        </div>
        <div className="o-serp-body">
          {[70, 54, 62, 48, 58].map((width, index) => (
            <div key={index} className="o-serp-ghost">
              <span className="o-ghost" style={{ width: 18 }} />
              <span className="o-ghost" style={{ width: 0 }} />
              <span className="o-ghost" style={{ width: `${width}%` }} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
