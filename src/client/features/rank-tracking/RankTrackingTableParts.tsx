import { SparkleIcon } from "@phosphor-icons/react";
import { Badge } from "@/client/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/client/components/ui/tooltip";
import { exportRows } from "@/client/lib/exportRows";
import { fromUsd, type Money } from "@/client/lib/money";
import { captureClientEvent } from "@/client/lib/posthog";
import { isGoogleRedirect } from "@/shared/google-serp-url";
import { formatLocationLabel } from "@/shared/keyword-locations";
import type {
  RankTrackingDeviceResult,
  RankTrackingRow,
} from "@/types/schemas/rank-tracking";
import { formatExportTimestamp } from "@/client/lib/db-timestamp";

export const FEATURE_SHORT_LABELS: Record<string, string> = {
  featured_snippet: "FS",
  people_also_ask: "PAA",
  ai_overview: "AI",
  local_pack: "Local",
  knowledge_panel: "KP",
  video: "Vídeo",
  images: "Img",
  shopping: "Compras",
  top_stories: "Noticias",
};

export const FEATURE_TOOLTIPS: Record<string, string> = {
  featured_snippet:
    "Featured Snippet: cuadro de respuesta destacado arriba de los resultados",
  people_also_ask: "People Also Ask: preguntas relacionadas desplegables",
  ai_overview: "AI Overview: resumen generado por IA arriba de la búsqueda",
  local_pack: "Local Pack: mapa con fichas de negocios locales",
  knowledge_panel: "Knowledge Panel: cuadro informativo sobre una entidad",
  video: "Vídeo: resultados de vídeo en la SERP",
  images: "Imágenes: resultados de imágenes en la SERP",
  shopping: "Shopping: fichas de productos con precios",
  top_stories: "Noticias destacadas: carrusel de artículos de noticias",
};

export function SerpFeatureTags({ features }: { features: string[] }) {
  const notable = features.filter((f) => f in FEATURE_SHORT_LABELS);
  if (notable.length === 0) return null;
  return (
    <div className="flex gap-1 flex-wrap">
      {notable.map((f) => (
        <Badge
          key={f}
          variant="secondary"
          size="sm"
          className="cursor-help"
          title={FEATURE_TOOLTIPS[f] ?? f}
        >
          {f === "ai_overview" && <SparkleIcon />}
          {FEATURE_SHORT_LABELS[f]}
        </Badge>
      ))}
    </div>
  );
}

export function DeviceRankCell({
  result,
}: {
  result: RankTrackingDeviceResult;
}) {
  const { position, previousPosition } = result;

  // Nothing at all
  if (position === null && previousPosition === null) {
    return <span className="text-muted-foreground">-</span>;
  }

  // Was ranking, now lost
  if (position === null && previousPosition !== null) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span className="w-6 text-right font-mono text-xs text-muted-foreground">
          {previousPosition}
        </span>
        <span className="text-muted-foreground/60">→</span>
        <span className="font-mono rounded px-1.5 py-0.5 text-xs font-semibold bg-destructive/15 text-destructive">
          perdida
        </span>
      </span>
    );
  }

  // First check — no previous data
  if (previousPosition === null) {
    return <span className="font-mono">{position}</span>;
  }

  // Both exist — show old → new with colored badge
  const change = previousPosition - position!;
  let badgeClass = "bg-muted text-foreground";
  if (change > 0) badgeClass = "bg-success/20 text-success";
  if (change < 0) badgeClass = "bg-warning/20 text-warning";

  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="w-6 text-right font-mono text-xs text-muted-foreground">
        {previousPosition}
      </span>
      <span className="text-muted-foreground/60">→</span>
      <span
        className={`font-mono rounded px-1.5 py-0.5 text-xs font-semibold ${badgeClass}`}
      >
        {position}
      </span>
    </span>
  );
}

/** Each project competitor's position on the same results page, with its change. */
export function CompetitorPositionsCell({
  competitors,
}: {
  competitors: RankTrackingDeviceResult["competitors"];
}) {
  if (competitors.length === 0) {
    return <span className="text-xs text-muted-foreground">-</span>;
  }
  return (
    <div className="flex flex-col gap-1">
      {competitors.map((c) => (
        <div key={c.domain} className="flex items-center justify-between gap-2">
          <span
            className="max-w-32 truncate text-xs text-muted-foreground"
            title={c.url ?? c.domain}
          >
            {c.domain}
          </span>
          <DeviceRankCell
            result={{
              position: c.position,
              previousPosition: c.previousPosition,
              rankingUrl: c.url,
              serpFeatures: [],
              competitors: [],
              checkedAt: null,
            }}
          />
        </div>
      ))}
    </div>
  );
}

export function DeviceUrlCell({
  result,
  domain,
}: {
  result: RankTrackingDeviceResult;
  domain: string;
}) {
  if (!result.rankingUrl) {
    return <span className="text-xs text-muted-foreground">-</span>;
  }
  const href = toFullUrl(result.rankingUrl, domain);
  // Until a run resolves them, Google's goto links have no useful path to show.
  if (isGoogleRedirect(result.rankingUrl)) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-fit text-xs underline"
            />
          }
        >
          Ver página
        </TooltipTrigger>
        <TooltipContent>
          Google ocultó la dirección de esta página.
        </TooltipContent>
      </Tooltip>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="block truncate text-xs hover:underline"
      title={result.rankingUrl}
    >
      {toPath(result.rankingUrl)}
    </a>
  );
}

const compactFormatter = new Intl.NumberFormat("es-ES", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function VolumeCell({ value }: { value: number | null }) {
  if (value == null) return <span className="text-muted-foreground">-</span>;
  return (
    <span className="font-mono text-sm">{compactFormatter.format(value)}</span>
  );
}

export function CpcCell({ value }: { value: number | null }) {
  if (value == null) return <span className="text-muted-foreground">-</span>;
  return <span className="font-mono text-sm">${value.toFixed(2)}</span>;
}

/** Numeric change for CSV export — numbers bypass the CSV formula-injection sanitizer */
export function csvChange(
  current: number | null,
  previous: number | null,
): number | string {
  if (previous === null) return current !== null ? "nueva" : "";
  if (current === null) return "perdida";
  return previous - current;
}

function buildRankTrackingExport(
  sorted: RankTrackingRow[],
  money: Money,
  showDesktop: boolean,
  showMobile: boolean,
  locationName?: string | null,
): { headers: string[]; rows: (string | number)[][] } {
  const headers = [
    "Palabra clave",
    // Exports lack the table's tooltip, so name the city inline.
    locationName
      ? `Volumen local (${formatLocationLabel(locationName, 2)})`
      : "Volumen",
    "KD",
    "CPC",
    ...(showDesktop
      ? [
          "Posición escritorio",
          "Cambio escritorio",
          "URL escritorio",
          "Elementos SERP escritorio",
          "Comprobado escritorio (UTC)",
        ]
      : []),
    ...(showMobile
      ? [
          "Posición móvil",
          "Cambio móvil",
          "URL móvil",
          "Elementos SERP móvil",
          "Comprobado móvil (UTC)",
        ]
      : []),
  ];
  // Emit empty cells (not "Not ranking" strings) so Sheets infers a numeric
  // column type and the user can sort by position.
  const rows = sorted.map((row) => [
    row.keyword,
    row.searchVolume ?? "",
    row.keywordDifficulty ?? "",
    row.cpc == null ? "" : fromUsd(row.cpc, money),
    ...(showDesktop
      ? [
          row.desktop.position ?? "",
          csvChange(row.desktop.position, row.desktop.previousPosition),
          row.desktop.rankingUrl ?? "",
          row.desktop.serpFeatures.join(", "),
          row.desktop.checkedAt
            ? formatExportTimestamp(row.desktop.checkedAt)
            : "",
        ]
      : []),
    ...(showMobile
      ? [
          row.mobile.position ?? "",
          csvChange(row.mobile.position, row.mobile.previousPosition),
          row.mobile.rankingUrl ?? "",
          row.mobile.serpFeatures.join(", "),
          row.mobile.checkedAt
            ? formatExportTimestamp(row.mobile.checkedAt)
            : "",
        ]
      : []),
  ]);
  return { headers, rows };
}

export function exportRankTracking(args: {
  format: "csv" | "sheets";
  rows: RankTrackingRow[];
  money: Money;
  showDesktop: boolean;
  showMobile: boolean;
  domain: string;
  locationName?: string | null;
  scope?: "selection";
}) {
  const { format, scope } = args;
  const { headers, rows } = buildRankTrackingExport(
    args.rows,
    args.money,
    args.showDesktop,
    args.showMobile,
    args.locationName,
  );
  // CSV file download keeps cents-formatted CPC for human readability;
  // clipboard/Sheets export uses raw numbers (see buildRankTrackingExport).
  const exportedRows =
    format === "csv"
      ? rows.map((row) =>
          row.map((cell, idx) =>
            idx === 3 && typeof cell === "number" ? cell.toFixed(2) : cell,
          ),
        )
      : rows;
  void exportRows({
    format,
    feature: "rank_tracking",
    headers,
    rows: exportedRows,
    filename: `rank-tracking-${args.domain}${scope ? "-selected" : ""}`,
    scope,
  });
  if (format === "csv" && rows.length > 0) {
    captureClientEvent("rank_tracking:export_csv", scope ? { scope } : {});
  }
}

export function toPath(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}

export function toFullUrl(url: string, domain: string): string {
  if (url.startsWith("http")) return url;
  return `https://${domain}${url}`;
}
