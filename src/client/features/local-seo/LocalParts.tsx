import { cn } from "cn";

/** Where a Maps rank falls: the same three bands on the map, table and history. */
type RankBand = "top" | "mid" | "low" | "none";

export function rankBand(rank: number | null | undefined): RankBand {
  if (rank == null) return "none";
  if (rank <= 3) return "top";
  if (rank <= 10) return "mid";
  return "low";
}

export const RANK_BANDS: { band: RankBand; label: string }[] = [
  { band: "top", label: "1–3" },
  { band: "mid", label: "4–10" },
  { band: "low", label: "11–20" },
  { band: "none", label: "Fuera del top 20" },
];

export function plural(count: number, one: string, many = `${one}s`) {
  return `${count.toLocaleString("es-ES")} ${count === 1 ? one : many}`;
}

/** "30 nov, 14:41" */
export function checkTime(iso: string) {
  return new Date(iso).toLocaleString("es-ES", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "30 nov" */
export function checkDay(iso: string) {
  return new Date(iso).toLocaleDateString("es-ES", {
    month: "short",
    day: "numeric",
  });
}

/** A small picture of a search grid: one dot per point. */
export function GridGlyph({
  size,
  className,
}: {
  size: number;
  className?: string;
}) {
  return (
    <span className={cn("o-ls-glyph", className)} data-size={size} aria-hidden>
      {Array.from({ length: size * size }, (_, index) => (
        <i key={index} />
      ))}
    </span>
  );
}
