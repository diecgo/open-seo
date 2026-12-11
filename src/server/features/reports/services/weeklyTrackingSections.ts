import { sortBy } from "remeda";
import { AiVisibilityService } from "@/server/features/ai-visibility/services/AiVisibilityService";
import { LocalSeoService } from "@/server/features/local-seo/services/LocalSeoService";
import { RankTrackingRepository } from "@/server/features/rank-tracking/repositories/RankTrackingRepository";
import { getLatestResults } from "@/server/features/rank-tracking/services/rankTrackingResults";
import {
  AI_ENGINE_LABELS,
  type AiTrendComparison,
  type AiTrendMetric,
} from "@/shared/ai-visibility";
import { isLocalScanActive, LocalScanStatus } from "@/shared/local-seo";

const decimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
const day = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  timeZone: "Europe/Madrid",
});
const date = (iso: string | null) => (iso ? day.format(new Date(iso)) : "—");
const position = (value: number | null) =>
  value === null ? "fuera" : String(value);
const average = (values: number[]) =>
  values.length
    ? decimal.format(values.reduce((sum, v) => sum + v, 0) / values.length)
    : "—";

type Move = { keyword: string; now: number | null; before: number | null };
// Dropping out of the results counts as a fall, entering as a rise.
const delta = (m: Move) => (m.before ?? 101) - (m.now ?? 101);
const mapsRank = (value: number | null | undefined) =>
  value == null ? "no aparece" : decimal.format(value);
const mapsTop3 = (value: number | null | undefined) =>
  value == null ? "—" : `${value}\u00A0%`;

/** Positions, AI visibility and Maps for the weekly review. Each section
 * reads data the scheduled checks already collected and spends no credits;
 * a section that fails is left out so the rest of the report still saves. */
export async function weeklyTrackingLines(projectId: string) {
  const sections = await Promise.all([
    section("posiciones", () => rankLines(projectId)),
    section("visibilidad en IA", () => aiLines(projectId)),
    section("Google Maps", () => mapsLines(projectId)),
  ]);
  return sections.flat();
}

async function section(name: string, build: () => Promise<string[]>) {
  try {
    const lines = await build();
    return lines.length ? ["", ...lines] : [];
  } catch (error) {
    console.error(`[cron] Weekly SEO review: ${name} section failed`, error);
    return ["", `No se han podido leer los datos de ${name} esta semana.`];
  }
}

async function rankLines(projectId: string) {
  const configs = await RankTrackingRepository.getConfigsForProject(projectId);
  const lines: string[] = [];
  for (const config of configs) {
    const { rows, run } = await getLatestResults(config.id, projectId);
    if (!run?.completedAt || !rows.length) continue;
    const device = config.devices === "mobile" ? "mobile" : "desktop";
    const moves: Move[] = rows.map((row) => ({
      keyword: row.keyword,
      now: row[device].position,
      before: row[device].previousPosition,
    }));
    const ranked = moves.flatMap((m) => (m.now === null ? [] : [m.now]));
    const rankedBefore = moves.flatMap((m) =>
      m.before === null ? [] : [m.before],
    );
    const up = sortBy(
      moves.filter((m) => delta(m) > 0),
      [delta, "desc"],
    );
    const down = sortBy(
      moves.filter((m) => delta(m) < 0),
      delta,
    );
    const list = (items: Move[]) =>
      items
        .slice(0, 3)
        .map((m) => `${m.keyword} (${position(m.before)} → ${position(m.now)})`)
        .join(", ");
    lines.push(
      `Posiciones en Google · ${config.domain} (${device === "mobile" ? "móvil" : "ordenador"}), comprobación del ${date(run.completedAt)} frente a hace 7 días`,
      `Posición media de las palabras posicionadas: ${average(ranked)} (antes ${average(rankedBefore)})`,
      `En el top 3: ${ranked.filter((p) => p <= 3).length} · En el top 10: ${ranked.filter((p) => p <= 10).length} · Sin posicionar: ${moves.length - ranked.length} de ${moves.length}`,
      `Suben: ${up.length} · Bajan: ${down.length} · Sin cambios: ${moves.length - up.length - down.length}`,
      ...(up.length ? [`Mayores subidas: ${list(up)}`] : []),
      ...(down.length ? [`Mayores bajadas: ${list(down)}`] : []),
    );
  }
  return lines;
}

const aiComparisonNote: Record<AiTrendComparison, string | null> = {
  comparable: null,
  incomplete:
    "Una de las dos semanas tiene menos del 90 % de respuestas recogidas, así que no se calcula el cambio.",
  scope_changed:
    "Los prompts o motores cambiaron entre las dos semanas, así que no se calcula el cambio.",
  no_previous: "Todavía no hay semana anterior con la que comparar.",
  no_data: null,
};

function aiMetric(label: string, metric: AiTrendMetric) {
  if (metric.current === null) return `${label}: sin respuestas válidas`;
  const now = `${decimal.format(metric.current)} %`;
  if (metric.change === null || metric.previous === null)
    return `${label}: ${now}`;
  const sign = metric.change > 0 ? "+" : "";
  return `${label}: ${now} (antes ${decimal.format(metric.previous)} %, ${sign}${decimal.format(metric.change)} pts)`;
}

async function aiLines(projectId: string) {
  const trend = await AiVisibilityService.getTrend({ projectId, days: 7 });
  if (trend.comparison === "no_data") return [];
  const note = aiComparisonNote[trend.comparison];
  return [
    "Visibilidad en IA · prompts neutrales, últimos 7 días frente a los 7 anteriores",
    aiMetric("Menciones de la marca", trend.mentions),
    aiMetric("Citas de la web", trend.citations),
    ...trend.engines.map((row) =>
      aiMetric(`Menciones en ${AI_ENGINE_LABELS[row.engine]}`, row.mentions),
    ),
    ...(note ? [note] : []),
  ];
}

async function mapsLines(projectId: string) {
  const lines: string[] = [];
  for (const { id } of await LocalSeoService.listTrackers(projectId)) {
    const { tracker, keywords, checks, scans } =
      await LocalSeoService.getTracker(projectId, id);
    const [latest, previous] = checks.filter(
      (check) =>
        !isLocalScanActive(check.status) &&
        check.status !== LocalScanStatus.Failed,
    );
    if (!latest || !keywords.length) continue;
    const summaryFor = (checkId: string | undefined, keywordId: string) =>
      scans.find((s) => s.checkId === checkId && s.keywordId === keywordId)
        ?.summary;
    lines.push(
      `Google Maps · ${tracker.title}, comprobación del ${date(latest.completedAt ?? latest.createdAt)}${previous ? ` frente a la del ${date(previous.completedAt ?? previous.createdAt)}` : ""}`,
      ...keywords.map((keyword) => {
        const now = summaryFor(latest.id, keyword.id);
        const before = summaryFor(previous?.id, keyword.id);
        const was = (text: string) => (previous ? ` (antes ${text})` : "");
        return `${keyword.keyword}: posición media ${mapsRank(now?.averageRank)}${was(mapsRank(before?.averageRank))} · top 3 en ${mapsTop3(now?.top3Percent)} de los puntos${was(mapsTop3(before?.top3Percent))}`;
      }),
    );
  }
  return lines;
}
