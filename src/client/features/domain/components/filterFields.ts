import type {
  KeywordsFilterValues,
  PagesFilterValues,
} from "@/client/features/domain/types";
import { cpcRangeFormat, type Money } from "@/client/lib/money";
import type { RangeFilterDef, TextFilter } from "./DomainFilters";

/* The filters each table offers, in sheet order. */

const compact = new Intl.NumberFormat("es-ES", {
  notation: "compact",
  maximumFractionDigits: 1,
});

// Top keywords
export const KEYWORD_TEXT_FILTERS: TextFilter<KeywordsFilterValues>[] = [
  {
    key: "include",
    chip: "Incluye",
    label: "Incluir términos",
    placeholder: "auditoría, comprobador, plantilla",
  },
  {
    key: "exclude",
    chip: "Excluye",
    label: "Excluir términos",
    placeholder: "empleo, sueldo, curso",
    exclude: true,
  },
];

// Traffic, then Volume: the order the filter tests count Min and Max fields in.
// CPC bounds are in the user's currency.
export const keywordRangeFilters = (
  money: Money,
): RangeFilterDef<KeywordsFilterValues>[] => [
  {
    title: "Tráfico",
    chip: "Tráfico",
    min: "minTraffic",
    max: "maxTraffic",
    format: (n) => compact.format(n),
    presets: [
      { label: "10+", min: "10", max: "" },
      { label: "100+", min: "100", max: "" },
      { label: "1K+", min: "1000", max: "" },
    ],
  },
  {
    title: "Volumen",
    chip: "Volumen",
    min: "minVol",
    max: "maxVol",
    format: (n) => compact.format(n),
    presets: [
      { label: "Menos de 1K", min: "", max: "999" },
      { label: "100+", min: "100", max: "" },
      { label: "1K+", min: "1000", max: "" },
      { label: "10K+", min: "10000", max: "" },
    ],
  },
  {
    title: "Rango",
    chip: "Rango",
    min: "minRank",
    max: "maxRank",
    format: (n) => String(n),
    presets: [
      { label: "Top 3", min: "1", max: "3" },
      { label: "Top 10", min: "1", max: "10" },
      { label: "11–20", min: "11", max: "20" },
      { label: "21+", min: "21", max: "" },
    ],
  },
  {
    title: "Dificultad",
    chip: "Dificultad",
    min: "minKd",
    max: "maxKd",
    format: (n) => String(n),
    presets: [
      { label: "Fácil", min: "", max: "29" },
      { label: "Media", min: "30", max: "49" },
      { label: "Difícil", min: "50", max: "69" },
      { label: "Muy difícil", min: "70", max: "" },
    ],
  },
  {
    title: "Coste por clic",
    chip: "CPC",
    min: "minCpc",
    max: "maxCpc",
    ...cpcRangeFormat(money),
  },
];

// Top pages
export const PAGE_TEXT_FILTERS: TextFilter<PagesFilterValues>[] = [
  {
    key: "include",
    chip: "Incluye",
    label: "Incluir términos de la página",
    placeholder: "precios, herramientas, guías",
  },
  {
    key: "exclude",
    chip: "Excluye",
    label: "Excluir términos de la página",
    placeholder: "blog, etiqueta, archivo",
    exclude: true,
  },
];

// Traffic, then Keywords: the order the filter tests count Min and Max in.
export const PAGE_RANGE_FILTERS: RangeFilterDef<PagesFilterValues>[] = [
  {
    title: "Tráfico",
    chip: "Tráfico",
    min: "minTraffic",
    max: "maxTraffic",
    format: (n) => compact.format(n),
    presets: [
      { label: "10+", min: "10", max: "" },
      { label: "100+", min: "100", max: "" },
      { label: "1K+", min: "1000", max: "" },
    ],
  },
  {
    title: "Palabras clave",
    chip: "Palabras clave",
    min: "minVol",
    max: "maxVol",
    format: (n) => compact.format(n),
    presets: [
      { label: "5+", min: "5", max: "" },
      { label: "20+", min: "20", max: "" },
      { label: "100+", min: "100", max: "" },
    ],
  },
];
