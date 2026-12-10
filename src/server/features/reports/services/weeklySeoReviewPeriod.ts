const madridHour = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Madrid",
  hour: "2-digit",
  hourCycle: "h23",
});
const DAY = 86_400_000;

/** Thursday at 09:00 Madrid time, with hourly recovery through Friday morning.
 * At those hours the UTC and Madrid calendar dates are the same. */
export function weeklySeoReviewPeriod(tick: Date) {
  if (tick.getUTCMinutes() !== 0) return null;
  const weekday = tick.getUTCDay();
  const hour = Number(madridHour.format(tick));
  if ((weekday !== 4 && weekday !== 5) || hour < 9 || hour > 12) return null;

  const thursday = Date.UTC(
    tick.getUTCFullYear(),
    tick.getUTCMonth(),
    tick.getUTCDate() - (weekday - 4),
  );
  const sevenUtc = new Date(thursday + 7 * 3_600_000);
  const scheduledAt =
    Number(madridHour.format(sevenUtc)) === 9
      ? sevenUtc.toISOString()
      : new Date(thursday + 8 * 3_600_000).toISOString();
  return {
    scheduledAt,
    startDate: new Date(thursday - 10 * DAY).toISOString().slice(0, 10),
    endDate: new Date(thursday - 4 * DAY).toISOString().slice(0, 10),
  };
}
