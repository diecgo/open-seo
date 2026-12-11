import { useMemo } from "react";
import { ArrowRightIcon } from "@phosphor-icons/react";
import type { RankTrackingRow } from "@/types/schemas/rank-tracking";
import { MoveBadge } from "./cells";
import { biggestMoves, type Device, type Mover } from "./positions";

const MOVER_LIMIT = 5;

export function MoversColumn({
  rows,
  device,
  depth,
  since,
  hasChecks,
  compared,
  onOpenKeyword,
}: {
  rows: RankTrackingRow[];
  device: Device;
  depth: number;
  since: string;
  hasChecks: boolean;
  compared: boolean;
  onOpenKeyword: (row: RankTrackingRow) => void;
}) {
  const { gains, drops } = useMemo(
    () => biggestMoves(rows, device, depth, MOVER_LIMIT),
    [rows, device, depth],
  );
  const none = gains.length === 0 && drops.length === 0;

  return (
    <div className="o-serp rt-movers">
      <div className="o-sub-head">
        <h3 className="o-sub-title">
          Mayores cambios
          <span className="o-hint">desde {since}</span>
        </h3>
      </div>
      <div className="o-serp-body">
        {!hasChecks ? (
          <p className="rt-movers-empty">
            Los cambios aparecen aquí cuando las palabras clave se hayan
            comprobado dos veces.
          </p>
        ) : !compared ? (
          <p className="rt-movers-empty">
            Aún no hay nada que comparar. Los cambios aparecen tras la próxima
            comprobación.
          </p>
        ) : none ? (
          <p className="rt-movers-empty">
            Ninguna palabra clave ha cambiado desde {since}.
          </p>
        ) : (
          <>
            {gains.length > 0 ? (
              <MoverGroup
                title="Suben"
                movers={gains}
                device={device}
                depth={depth}
                onOpenKeyword={onOpenKeyword}
              />
            ) : null}
            {drops.length > 0 ? (
              <MoverGroup
                title="Bajan"
                movers={drops}
                device={device}
                depth={depth}
                onOpenKeyword={onOpenKeyword}
              />
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

function MoverGroup({
  title,
  movers,
  device,
  depth,
  onOpenKeyword,
}: {
  title: string;
  movers: Mover[];
  device: Device;
  depth: number;
  onOpenKeyword: (row: RankTrackingRow) => void;
}) {
  return (
    <div className="rt-mover-group">
      <h4>{title}</h4>
      <ul>
        {movers.map(({ row, move }) => {
          const result = row[device];
          return (
            <li key={row.trackingKeywordId}>
              <button
                type="button"
                className="rt-mover"
                onClick={() => onOpenKeyword(row)}
                title={`${row.keyword}: historial de posiciones`}
              >
                <span className="rt-mover-move">
                  <MoveBadge move={move} />
                </span>
                <span className="rt-mover-kw">{row.keyword}</span>
                <span className="rt-mover-path">
                  <span>{result.previousPosition ?? `>${depth}`}</span>
                  <ArrowRightIcon aria-hidden />
                  <b>{result.position ?? `>${depth}`}</b>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
