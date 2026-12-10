import { sort } from "remeda";
type OpportunityRow = {
  page: string;
  query: string;
  clicks: number;
  impressions: number;
  position: number;
};

export function groupPageOpportunities(rows: OpportunityRow[]) {
  const pages = new Map<string, OpportunityRow[]>();
  for (const row of rows) {
    const matches = pages.get(row.page);
    if (matches) matches.push(row);
    else pages.set(row.page, [row]);
  }

  const grouped = Array.from(pages, ([page, matches]) => {
    // Al alcance orders queries by impressions. Preserve that order per URL.
    const impressions = matches.reduce(
      (total, row) => total + row.impressions,
      0,
    );
    return {
      page,
      query: matches[0].query,
      queries: matches.map((row) => row.query),
      impressions,
      clicks: matches.reduce((total, row) => total + row.clicks, 0),
      position: impressions
        ? matches.reduce(
            (total, row) => total + row.position * row.impressions,
            0,
          ) / impressions
        : 0,
    };
  });
  return sort(grouped, (a, b) => b.impressions - a.impressions);
}
