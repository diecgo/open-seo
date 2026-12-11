import { shortDate } from "./positions";
import type { ComponentType, ReactNode } from "react";
import { ArrowDownIcon, ArrowUpIcon, SparkleIcon } from "@phosphor-icons/react";
import { cn } from "cn";
import { isGoogleRedirect } from "@/shared/google-serp-url";
import type { RankTrackingDeviceResult } from "@/types/schemas/rank-tracking";
import {
  FEATURE_SHORT_LABELS,
  FEATURE_TOOLTIPS,
  toFullUrl,
  toPath,
} from "../RankTrackingTableParts";
import { bucketOf, movement, type Movement } from "./positions";

/**
 * A position as the table shows it. Three kinds of "no number" stay apart:
 * not checked yet, checked and beyond the tracked depth, and a number.
 */
export function PositionValue({
  result,
  depth,
}: {
  result: RankTrackingDeviceResult;
  depth: number;
}) {
  if (!result.checkedAt) {
    return (
      <span className="rt-pos-note" title="Esperando la primera comprobación">
        Sin comprobar
      </span>
    );
  }
  if (result.position === null) {
    return (
      <span
        className="rt-pos-note"
        title={`Fuera del top ${depth} de Google el ${shortDate(result.checkedAt)}`}
      >
        Fuera del top {depth}
      </span>
    );
  }
  return (
    <span
      className="rt-pos"
      data-bucket={bucketOf(result.position)}
      title={`Posición ${result.position} el ${shortDate(result.checkedAt)}`}
    >
      <i aria-hidden />
      {result.position}
    </span>
  );
}

function changeTitle(
  move: Movement,
  previous: number | null,
  since: string,
): string | undefined {
  switch (move.kind) {
    case "up":
      return `Sube ${move.by}: estaba en la ${previous} ${since}`;
    case "down":
      return `Baja ${move.by}: estaba en la ${previous} ${since}`;
    case "same":
      return `Sin cambios desde ${since}`;
    case "new":
      return `Sin posición ${since}, ahora posiciona`;
    case "lost":
      return `Estaba en la ${previous} ${since}, ahora fuera de los resultados`;
    default:
      return undefined;
  }
}

/** The change since the comparison check. Up is a smaller number. */
export function ChangeValue({
  result,
  since,
}: {
  result: RankTrackingDeviceResult;
  /** "la semana pasada", "ayer": read as "desde la semana pasada". */
  since: string;
}) {
  const move = movement(result);
  return (
    <MoveBadge
      move={move}
      title={changeTitle(move, result.previousPosition, since)}
    />
  );
}

export function MoveBadge({ move, title }: { move: Movement; title?: string }) {
  switch (move.kind) {
    case "up":
      return (
        <span className="rt-move" data-dir="up" title={title}>
          <ArrowUpIcon aria-hidden />
          {move.by}
          <span className="o-sr"> sube</span>
        </span>
      );
    case "down":
      return (
        <span className="rt-move" data-dir="down" title={title}>
          <ArrowDownIcon aria-hidden />
          {move.by}
          <span className="o-sr"> baja</span>
        </span>
      );
    case "same":
      return (
        <span className="rt-move" data-dir="same" title={title}>
          –<span className="o-sr">Sin cambios</span>
        </span>
      );
    case "new":
      return (
        <span className="rt-move rt-word" data-dir="up" title={title}>
          Nueva
        </span>
      );
    case "lost":
      return (
        <span className="rt-move rt-word" data-dir="down" title={title}>
          Perdida
        </span>
      );
    default:
      return null;
  }
}

/** The ranking page as a path on the tracked domain. */
/** Each project competitor's position on the same results page. */
export function CompetitorPositions({
  competitors,
  depth,
  checkedAt,
}: {
  competitors: RankTrackingDeviceResult["competitors"];
  depth: number;
  checkedAt: string | null;
}) {
  if (competitors.length === 0) return <span className="o-nil">–</span>;
  return (
    <span className="flex flex-col gap-1">
      {competitors.map((c) => (
        <span
          key={c.domain}
          className="flex items-center justify-between gap-2"
        >
          <span className="max-w-32 truncate" title={c.url ?? c.domain}>
            {c.domain}
          </span>
          <PositionValue
            depth={depth}
            result={{
              position: c.position,
              previousPosition: c.previousPosition,
              rankingUrl: c.url,
              serpFeatures: [],
              competitors: [],
              checkedAt,
            }}
          />
        </span>
      ))}
    </span>
  );
}

export function RankingUrl({
  url,
  domain,
}: {
  url: string | null;
  domain: string;
}) {
  if (!url) return <span className="o-nil">–</span>;
  const href = toFullUrl(url, domain);
  // Until a run resolves them, Google's goto links have no useful path to show.
  const hidden = isGoogleRedirect(url);
  return (
    <a
      className="rt-url"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={hidden ? "Google ocultó la dirección de esta página" : url}
      onClick={(event) => event.stopPropagation()}
    >
      {hidden ? "Ver página" : toPath(url)}
    </a>
  );
}

export function SerpTags({ features }: { features: string[] }) {
  const notable = features.filter((feature) => feature in FEATURE_SHORT_LABELS);
  if (notable.length === 0) return null;
  return (
    <span className="rt-serp">
      {notable.map((feature) => (
        <span
          key={feature}
          className="rt-serp-tag"
          title={FEATURE_TOOLTIPS[feature] ?? feature}
        >
          {feature === "ai_overview" ? <SparkleIcon aria-hidden /> : null}
          {FEATURE_SHORT_LABELS[feature]}
        </span>
      ))}
    </span>
  );
}

/**
 * A page-level message in a strip of glass: what happened, in one or two
 * sentences, and at most one action. Info for news, warn for something that
 * needs attention, bad for a failure.
 */
export function Notice({
  tone = "info",
  icon: Icon,
  title,
  children,
  action,
}: {
  tone?: "info" | "warn" | "bad";
  icon: ComponentType<{ "aria-hidden"?: boolean }>;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      className={cn("rt-notice o-panel o-thick o-cast")}
      data-tone={tone}
      role={tone === "bad" ? "alert" : "status"}
    >
      <span className="rt-notice-ic">
        <Icon aria-hidden />
      </span>
      <p>
        <b>{title}</b>
        {children ? <> {children}</> : null}
      </p>
      {action ? <div className="rt-notice-act">{action}</div> : null}
    </div>
  );
}

export function ExternalTextLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      className="rt-link"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  );
}

export const WHAT_CHANGED_URL =
  "https://openseo.so/blogs/state-of-rank-tracking-november-2026";
