import type { getSeoWrapped } from "@/serverFunctions/wrapped";
import { WRAPPED_LINK } from "@/client/features/wrapped/wrappedLinks";
import { WrappedPeriodMode, WrappedWin } from "@/shared/seo-wrapped";

export type WrappedDeckData = NonNullable<
  Awaited<ReturnType<typeof getSeoWrapped>>
>;

export enum WrappedSlideKind {
  Intro = "intro",
  Clicks = "clicks",
  Impressions = "impressions",
  Query = "query",
  Page = "page",
  Rankings = "rankings",
  Activity = "activity",
  Summary = "summary",
}

/** The slides this deck has data for, in order. Empty when it has none. */
export function buildSlides(deck: WrappedDeckData): WrappedSlideKind[] {
  const { search, rankings, activity } = deck;
  const slides: WrappedSlideKind[] = [];
  if (search && (search.clicks > 0 || search.prevClicks > 0))
    slides.push(WrappedSlideKind.Clicks);
  if (search && search.impressions > 0)
    slides.push(WrappedSlideKind.Impressions);
  if (search?.topQuery) slides.push(WrappedSlideKind.Query);
  if (search?.topPage) slides.push(WrappedSlideKind.Page);
  if (rankings) slides.push(WrappedSlideKind.Rankings);
  if (activity && activityTotal(activity) > 0)
    slides.push(WrappedSlideKind.Activity);
  if (slides.length === 0) return [];
  const summary = search || rankings ? [WrappedSlideKind.Summary] : [];
  return [WrappedSlideKind.Intro, ...slides, ...summary];
}

type WrappedActivity = NonNullable<WrappedDeckData["activity"]>;

/** Every action counted on the activity slide. */
export function activityTotal(activity: WrappedActivity) {
  return (
    activity.audits +
    activity.rankChecks +
    activity.aiChecks +
    activity.reports +
    activity.savedKeywords
  );
}

/** A weekly series without its last block when that block is shorter than
 *  a week, so a chart doesn't end on a false drop. */
export function fullWeeks(values: number[], period: WrappedDeckData["period"]) {
  return period.days % 7 === 0 ? values : values.slice(0, -1);
}

/** Actions per 7-day block of the period, for the summary's sparkline. */
export function weeklyActivity(
  activity: WrappedActivity,
  period: WrappedDeckData["period"],
) {
  const start = Date.parse(`${period.startDate}T00:00:00Z`);
  const weeks = Array.from({ length: Math.ceil(period.days / 7) }, () => 0);
  for (const [date, count] of Object.entries(activity.days)) {
    const week = Math.floor(
      (Date.parse(`${date}T00:00:00Z`) - start) / (7 * 86_400_000),
    );
    if (week >= 0 && week < weeks.length) weeks[week] += count;
  }
  return fullWeeks(weeks, period);
}

/** Tracked keywords in the top 10 per week, from the first week with a
 *  check. */
export function top10Series(
  rankings: NonNullable<WrappedDeckData["rankings"]>,
) {
  return rankings.weeklyTop10.filter(
    (value): value is number => value !== null,
  );
}

/** The intro's terrain: clicks per week across both periods when Search
 *  Console is connected, else the top-10 count, else the work done. A deck
 *  with none of them has no slides. */
export function introSeries(deck: WrappedDeckData): {
  values: number[];
  split?: number;
} {
  if (deck.search) {
    const before = fullWeeks(deck.search.prevWeeklyClicks, deck.period);
    return {
      values: [...before, ...fullWeeks(deck.search.weeklyClicks, deck.period)],
      split: before.length,
    };
  }
  if (deck.rankings) return { values: top10Series(deck.rankings) };
  return {
    values: deck.activity ? weeklyActivity(deck.activity, deck.period) : [],
  };
}

const countFormat = new Intl.NumberFormat("es-ES");

/** Which way a number moved and by how much: "82%", or "10,400×" from ten
 *  times up, where a percentage stops reading as a number. Null when there
 *  was nothing before. */
export function describeChange(current: number, previous: number) {
  if (previous <= 0) return null;
  const ratio = current / previous;
  const percent = Math.round((ratio - 1) * 100);
  return {
    direction: percent > 0 ? "up" : percent < 0 ? "down" : "flat",
    amount:
      ratio >= 10
        ? `${countFormat.format(Math.round(ratio))}×`
        : `${countFormat.format(Math.abs(percent))}\u00A0%`,
  } as const;
}

const dayFormat = new Intl.DateTimeFormat("es-ES", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const shortDayFormat = new Intl.DateTimeFormat("es-ES", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function formatDay(date: string, short = false) {
  return (short ? shortDayFormat : dayFormat).format(
    new Date(`${date}T00:00:00Z`),
  );
}

export function periodLabel(period: WrappedDeckData["period"]) {
  return period.mode === WrappedPeriodMode.SinceInstall
    ? `Desde el ${formatDay(period.installedOn)}`
    : `${formatDay(period.startDate, true)} – ${formatDay(period.endDate)}`;
}

/** The period's name beside the baseline's "Before". */
export function periodName(period: WrappedDeckData["period"]) {
  return period.mode === WrappedPeriodMode.SinceInstall
    ? "Desde que empezaste"
    : `Últimos ${period.days} días`;
}

/** "the 120 days before", for "up 42% on the 120 days before". */
export function baselineLabel(period: WrappedDeckData["period"]) {
  return period.mode === WrappedPeriodMode.SinceInstall
    ? `los ${period.days} días antes de empezar`
    : `los ${period.days} días anteriores`;
}

/** The deck's one-line headline: its biggest win, or a neutral line. */
export function headline(deck: WrappedDeckData): string {
  const { search, rankings, wins } = deck;
  if (search && wins.includes(WrappedWin.Clicks)) {
    const change = describeChange(search.clicks, search.prevClicks);
    return change === null
      ? "Tus primeros clics desde Google"
      : `Clics: +${change.amount}`;
  }
  if (search && wins.includes(WrappedWin.Impressions)) {
    const change = describeChange(search.impressions, search.prevImpressions);
    return change === null
      ? "Google empezó a mostrarte"
      : `Impresiones: +${change.amount}`;
  }
  if (rankings && wins.includes(WrappedWin.Top10)) {
    const gained = rankings.top10Now - rankings.top10Before;
    return `${gained} ${gained === 1 ? "palabra clave más" : "palabras clave más"} en el top 10`;
  }
  if (rankings && wins.includes(WrappedWin.Climbers))
    return `${rankings.improved} ${rankings.improved === 1 ? "palabra clave ha subido" : "palabras clave han subido"}`;
  return "Así están las cosas";
}

// Slides and posts name a page without its query string, which can carry
// private parameters (tokens, emails) into a public post.

/** A page URL for a slide: its path, or its host for the home page, which a
 *  bare "/" would not name. */
export function pagePath(url: string) {
  const { host, pathname } = new URL(url);
  return pathname === "/" ? host : pathname;
}

/** A page as a post names it: "openseo.so/pricing", or "openseo.so’s home
 *  page", which the bare host would confuse with the whole site. */
function pageName(url: string) {
  const { host, pathname } = new URL(url);
  return pathname === "/"
    ? `la página de inicio de ${host}`
    : `${host}${pathname}`;
}

const shareSuffix = `Consigue tu SEO Wrapped: https://app.openseo.so${WRAPPED_LINK}`;

/** ", up 82%" when a number grew; posts only celebrate. */
function upBy(current: number, previous: number) {
  const change = describeChange(current, previous);
  return change?.direction === "up" ? `, un ${change.amount} más` : "";
}

/** The post for the intro and summary: the deck's biggest win, said the way
 *  a person would. */
function winCaption(deck: WrappedDeckData, site: string) {
  const { search, rankings, wins } = deck;
  if (search && wins.includes(WrappedWin.Clicks)) {
    const change = describeChange(search.clicks, search.prevClicks);
    return change === null
      ? `${site} ha conseguido este año sus primeros clics desde Google.`
      : `Los clics de ${site} han subido un ${change.amount} este año.`;
  }
  if (search && wins.includes(WrappedWin.Impressions)) {
    const change = describeChange(search.impressions, search.prevImpressions);
    return change === null
      ? `Google ha empezado a mostrar ${site} este año.`
      : `Las impresiones de ${site} han subido un ${change.amount} este año.`;
  }
  if (rankings && wins.includes(WrappedWin.Top10)) {
    const gained = rankings.top10Now - rankings.top10Before;
    return `${site} ha metido este año ${gained} ${gained === 1 ? "palabra clave más" : "palabras clave más"} en el top 10 de Google.`;
  }
  if (rankings && wins.includes(WrappedWin.Climbers))
    return `${rankings.improved} palabras clave de ${site} han subido en Google este año.`;
  return `Este es el año SEO de ${site}.`;
}

/** The post text that goes with a slide when it is shared. */
export function shareCaption(kind: WrappedSlideKind, deck: WrappedDeckData) {
  const { search, rankings, activity } = deck;
  const site = deck.project.domain ?? deck.project.name;
  const count = countFormat;
  const line = (() => {
    switch (kind) {
      case WrappedSlideKind.Clicks:
        return search
          ? `${site} ha conseguido ${count.format(search.clicks)} clics desde Google este año${upBy(search.clicks, search.prevClicks)}.`
          : null;
      case WrappedSlideKind.Impressions:
        return search
          ? `${site} ha aparecido ${count.format(search.impressions)} veces en Google este año${upBy(search.impressions, search.prevImpressions)}.`
          : null;
      case WrappedSlideKind.Query:
        return search?.topQuery
          ? `«${search.topQuery.key}» ha sido la búsqueda revelación de ${site} este año, con ${count.format(search.topQuery.clicks)} clics.`
          : null;
      case WrappedSlideKind.Page:
        return search?.topPage
          ? `${pageName(search.topPage.key)} ha ganado ${count.format(search.topPage.clicks - search.topPage.prevClicks)} clics más este año.`
          : null;
      case WrappedSlideKind.Rankings:
        return rankings
          ? `${site} ha pasado de ${rankings.top10Before} a ${rankings.top10Now} palabras clave en el top 10 de Google este año.`
          : null;
      case WrappedSlideKind.Activity:
        return activity
          ? `${count.format(activityTotal(activity))} acciones de SEO en ${site} este año.`
          : null;
      case WrappedSlideKind.Intro:
      case WrappedSlideKind.Summary:
        return null;
    }
  })();
  return `${line ?? winCaption(deck, site)} ${shareSuffix}`;
}
