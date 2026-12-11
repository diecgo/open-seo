import type { ReactNode } from "react";
import { fmtCompact, fmtInt } from "@/client/components/optic";
import { Spark } from "@/client/features/wrapped/wrappedCharts";
import {
  activityTotal,
  fullWeeks,
  describeChange,
  top10Series,
  weeklyActivity,
  type WrappedDeckData,
} from "@/client/features/wrapped/wrappedSlides";

// The summary slide's bento: up to four tiles, each a number with its change
// and its trend.
export function SummaryTiles({ deck }: { deck: WrappedDeckData }) {
  const { search, rankings } = deck;
  const tiles: ReactNode[] = [];
  if (search) {
    tiles.push(
      <Tile
        key="clicks"
        label="Clics"
        value={fmtCompact(search.clicks)}
        change={describeChange(search.clicks, search.prevClicks)}
        spark={fullWeeks(search.weeklyClicks, deck.period)}
      />,
      <Tile
        key="impressions"
        label="Impresiones"
        value={fmtCompact(search.impressions)}
        change={describeChange(search.impressions, search.prevImpressions)}
        spark={fullWeeks(search.weeklyImpressions, deck.period)}
      />,
    );
  }
  if (rankings) {
    tiles.push(
      <Tile
        key="top10"
        label="En el top 10"
        value={fmtInt(rankings.top10Now)}
        change={describeChange(rankings.top10Now, rankings.top10Before)}
        spark={top10Series(rankings)}
      />,
      <Tile
        key="climbed"
        label="Palabras clave que suben"
        value={fmtInt(rankings.improved)}
      >
        <span className="wr-ratio" aria-hidden>
          <span
            style={{
              flexGrow: rankings.improved,
            }}
          />
          <span
            className="wr-ratio-rest"
            style={{ flexGrow: rankings.compared - rankings.improved }}
          />
        </span>
        <small>de {fmtInt(rankings.compared)} con seguimiento</small>
      </Tile>,
    );
  }
  const { activity } = deck;
  if (tiles.length < 4 && activity && activityTotal(activity) > 0) {
    tiles.push(
      <Tile
        key="activity"
        label="Acciones en OpenSEO"
        value={fmtInt(activityTotal(activity))}
        spark={weeklyActivity(activity, deck.period)}
      />,
    );
  }
  return <>{tiles.slice(0, 4)}</>;
}

function Tile({
  label,
  value,
  change,
  spark,
  children,
}: {
  label: string;
  value: string;
  change?: ReturnType<typeof describeChange>;
  spark?: number[];
  children?: ReactNode;
}) {
  return (
    <div className="wr-tile">
      <span className="wr-tile-label">{label}</span>
      <span className="wr-tile-value">
        {value}
        {change && change.direction !== "flat" ? (
          <span className="wr-tile-change" data-direction={change.direction}>
            {change.direction === "up" ? "+" : "−"}
            {change.amount}
          </span>
        ) : null}
      </span>
      {spark ? <Spark values={spark} /> : null}
      {children}
    </div>
  );
}
