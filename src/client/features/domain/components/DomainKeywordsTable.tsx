import type { ReactNode } from "react";
import {
  DataGrid,
  Difficulty,
  fmtInt,
  type GridColumn,
} from "@/client/components/optic";
import { cpcHelp, formatUsd, type Money } from "@/client/lib/money";
import type {
  DomainSortMode,
  KeywordRow,
  SortOrder,
} from "@/client/features/domain/types";
import { toSortMode } from "@/client/features/domain/utils";
import { ResultUrl } from "./ResultUrl";

type Props = {
  /** Hostname, for resolving relative result URLs. */
  domain: string;
  rows: KeywordRow[];
  /** The currency CPC shows in. */
  money: Money;
  sortMode: DomainSortMode;
  sortOrder: SortOrder;
  onSort: (sort: DomainSortMode) => void;
  selection?: {
    selected: Set<string>;
    onChange: (next: Set<string>) => void;
  };
  rowActions?: (row: KeywordRow) => ReactNode;
};

/**
 * The keywords a site ranks for: where it ranks, the visits that brings, and
 * the page that ranks. Traffic leads, because it's what the page is about.
 */
export function DomainKeywordsTable({
  domain,
  rows,
  money,
  sortMode,
  sortOrder,
  onSort,
  selection,
  rowActions,
}: Props) {
  const columns: GridColumn<KeywordRow>[] = [
    {
      id: "keyword",
      header: "Palabra clave",
      width: "minmax(180px, 1.5fr)",
      cell: (row) => (
        <span className="o-kw" title={row.keyword}>
          <span>{row.keyword}</span>
        </span>
      ),
    },
    {
      id: "rank",
      header: "Rango",
      width: "72px",
      align: "end",
      sortable: true,
      cell: (row) => nil(row.position, String(row.position)),
    },
    {
      id: "traffic",
      header: "Tráfico",
      width: "92px",
      align: "end",
      sortable: true,
      help: "Visitas estimadas al mes por esta palabra clave",
      cell: (row) => nil(row.traffic, fmtInt(Math.round(row.traffic ?? 0))),
    },
    {
      id: "volume",
      header: "Volumen",
      width: "96px",
      align: "end",
      sortable: true,
      help: "Búsquedas mensuales medias",
      hideBelow: 640,
      cell: (row) => nil(row.searchVolume, fmtInt(row.searchVolume)),
    },
    {
      id: "score",
      header: "Dificultad",
      width: "112px",
      align: "end",
      sortable: true,
      help: "Dificultad para posicionar en orgánico, de 0 a 100. Cuanto más alta, más cuesta llegar al top 10 de Google.",
      hideBelow: 760,
      cell: (row) => <Difficulty value={row.keywordDifficulty} />,
    },
    {
      id: "cpc",
      header: "CPC",
      width: "84px",
      align: "end",
      sortable: true,
      help: cpcHelp(money),
      hideBelow: 900,
      cell: (row) => nil(row.cpc, formatUsd(row.cpc, money)),
    },
    {
      id: "url",
      header: "Página posicionada",
      width: "minmax(140px, 1fr)",
      hideBelow: 560,
      cell: (row) => (
        <ResultUrl
          value={row.url || row.relativeUrl}
          label={row.relativeUrl ?? row.url ?? ""}
          domain={domain}
        />
      ),
    },
  ];

  return (
    <DataGrid
      label="Mejores palabras clave"
      columns={columns}
      rows={rows}
      getRowId={(row) => row.keyword}
      sort={{ field: sortMode, dir: sortOrder }}
      onSort={(field) => {
        const mode = toSortMode(field);
        if (mode) onSort(mode);
      }}
      selection={selection}
      rowActions={rowActions}
    />
  );
}

function nil(value: number | null, text: string) {
  return value == null ? <span className="o-nil">–</span> : text;
}
