import { useQuery } from "@tanstack/react-query";
import { WarningIcon } from "@phosphor-icons/react";
import { percentChange } from "@/client/components/MetricsTable";
import { GoogleAnalyticsLogo } from "@/client/features/integrations/GoogleProductLogos";
import {
  formatCount,
  formatCtr,
} from "@/client/features/search-performance/SearchPerformanceColumns";
import { getGa4DashboardReport } from "@/serverFunctions/ga4";
import { Ga4ConnectCard } from "./Ga4ConnectCard";
import {
  DashPanel,
  Delta,
  Ghost,
  MetaParts,
  PanelError,
  PanelLink,
  Stat,
} from "./parts";
import { TrendLines } from "./TrendLines";

const SERIES = [
  {
    key: "sessions",
    label: "Sesiones",
    color: "var(--o-dash-c1)",
    format: formatCount,
  },
];

function statValue(value: number | null, format: (value: number) => string) {
  return value === null ? "–" : format(value);
}

/** Organic traffic from Google Analytics over the last 28 days. */
export function Ga4Card({
  projectId,
  connected,
}: {
  projectId: string;
  connected: boolean;
}) {
  const reportQuery = useQuery({
    queryKey: ["dashboardGa4Report", projectId],
    queryFn: () => getGa4DashboardReport({ data: { projectId } }),
    enabled: connected,
  });
  const report = reportQuery.data;

  // Not connected (or a dead grant discovered by the report call): the
  // connection card sells and runs the whole flow itself.
  if (!connected || (report && !report.connected)) {
    return <Ga4ConnectCard projectId={projectId} connected={connected} />;
  }

  const vs = "frente a los 28 días anteriores";
  return (
    <DashPanel
      id="traffic"
      title="Tráfico orgánico"
      icon={<GoogleAnalyticsLogo className="size-4" />}
      meta={<MetaParts parts={["Google Analytics", "últimos 28 días"]} />}
      action={
        <PanelLink
          to="/p/$projectId/settings"
          params={{ projectId }}
          hash="google-analytics"
        >
          Gestionar
        </PanelLink>
      }
    >
      {reportQuery.isError ? (
        <PanelError
          title="No se han podido cargar los datos de Google Analytics"
          error={reportQuery.error}
          icon={WarningIcon}
          retrying={reportQuery.isFetching}
          onRetry={() => void reportQuery.refetch()}
        />
      ) : !report ? (
        <div className="o-dash-body" aria-hidden>
          <div className="o-dash-stats">
            {[56, 48, 52, 40].map((width, index) => (
              <div key={index} className="o-stat">
                <Ghost width={72} height={6} />
                <Ghost width={width} height={14} className="o-dash-ghost-v" />
              </div>
            ))}
          </div>
          <div className="o-dash-ghost-chart o-short" />
        </div>
      ) : !report.totals.sessions ? (
        // Null sessions (no report row) and 0 both land here: a zero-session
        // period would otherwise draw a flat line in an empty box.
        <div className="o-dash-body">
          <div className="o-dash-chart-empty o-dash-fill">
            Aún no hay tráfico de búsqueda orgánica registrado en los últimos 28
            días.
          </div>
        </div>
      ) : (
        <div className="o-dash-body">
          <dl className="o-dash-stats">
            <Stat
              label="Sesiones"
              value={statValue(report.totals.sessions, formatCount)}
            >
              <Delta
                change={percentChange(
                  report.totals.sessions,
                  report.prevTotals.sessions,
                )}
                label={vs}
              />
            </Stat>
            <Stat
              label="Usuarios activos"
              value={statValue(report.totals.activeUsers, formatCount)}
            >
              <Delta
                change={percentChange(
                  report.totals.activeUsers,
                  report.prevTotals.activeUsers,
                )}
                label={vs}
              />
            </Stat>
            <Stat
              label="Tasa de interacción"
              value={statValue(report.totals.engagementRate, formatCtr)}
            >
              <Delta
                change={
                  report.totals.engagementRate !== null &&
                  report.prevTotals.engagementRate !== null &&
                  report.prevTotals.sessions
                    ? Math.round(
                        (report.totals.engagementRate -
                          report.prevTotals.engagementRate) *
                          1000,
                      ) / 10
                    : null
                }
                unit=" pts"
                label={vs}
              />
            </Stat>
            <Stat
              label="Eventos clave"
              value={statValue(report.totals.keyEvents, formatCount)}
            >
              <Delta
                change={percentChange(
                  report.totals.keyEvents,
                  report.prevTotals.keyEvents,
                )}
                label={vs}
              />
            </Stat>
          </dl>
          <TrendLines
            series={SERIES}
            data={report.trend}
            label="Sesiones orgánicas diarias"
          />
        </div>
      )}
    </DashPanel>
  );
}
