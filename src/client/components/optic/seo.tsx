import type { KeywordIntent } from "@/types/keywords";
import { cssVars } from "./format";

/* SEO metric displays shared by every page that shows keywords. */

type Band = { label: string; color: string; text: string };

/** Organic ranking difficulty, 0–100, in four bands. */
export function difficultyBand(value: number | null | undefined): Band | null {
  if (value == null) return null;
  if (value < 30)
    return {
      label: "Fácil",
      color: "var(--o-kd-1)",
      text: "var(--o-kd-1-text)",
    };
  if (value < 50)
    return {
      label: "Media",
      color: "var(--o-kd-2)",
      text: "var(--o-kd-2-text)",
    };
  if (value < 70)
    return {
      label: "Difícil",
      color: "var(--o-kd-3)",
      text: "var(--o-kd-3-text)",
    };
  return {
    label: "Muy difícil",
    color: "var(--o-kd-4)",
    text: "var(--o-kd-4-text)",
  };
}

/** Paid-search competition, 0–1. */
export function competitionLabel(value: number | null | undefined) {
  if (value == null) return null;
  if (value < 0.34) return "Baja";
  if (value < 0.67) return "Media";
  return "Alta";
}

export const INTENT_LABEL: Record<KeywordIntent, string> = {
  informational: "Informativa",
  commercial: "Comercial",
  transactional: "Transaccional",
  navigational: "Navegacional",
  unknown: "Desconocida",
};

export function intentColor(intent: KeywordIntent) {
  return `var(--o-intent-${intent})`;
}

export function IntentLabel({ intent }: { intent: KeywordIntent }) {
  return (
    <span className="o-intent">
      <i className="o-dot" style={cssVars({ "--c": intentColor(intent) })} />
      <span className="truncate">{INTENT_LABEL[intent]}</span>
    </span>
  );
}

export function Difficulty({ value }: { value: number | null }) {
  const band = difficultyBand(value);
  if (value == null || !band) return <span className="o-nil">–</span>;
  return (
    <span
      className="o-kd"
      title={`Dificultad para posicionar: ${band.label.toLowerCase()}`}
    >
      <span className="o-mini" aria-hidden>
        <i
          style={{ width: `${Math.max(4, value)}%`, background: band.color }}
        />
      </span>
      <span className="o-n o-tnum">{value}</span>
    </span>
  );
}
