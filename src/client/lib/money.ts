import { Currency, CURRENCY_NAMES, CURRENCY_SYMBOLS } from "@/shared/currency";

/** The currency the user reads CPC in, and how many units of it one US
 *  dollar buys. CPC data is always stored in US dollars. */
export type Money = { currency: Currency; perUsd: number };

function moneySymbol(money: Money) {
  return CURRENCY_SYMBOLS[money.currency];
}

/** A US dollar amount in the user's currency, to the cent, so filters match
 *  the amounts the tables show. */
export function fromUsd(usd: number, money: Money) {
  return Math.round(usd * money.perUsd * 100) / 100;
}

/** Tables show CPC rounded to the cent, so a bound the server compares
 *  against stored CPC widens by half a cent: "≥ £5" keeps a keyword shown as
 *  £5.00 that is really £4.998. */
const HALF_CENT = 0.005;

/** A CPC filter's lower bound in the user's currency, in US dollars. */
export function minCpcInUsd(amount: number, money: Money) {
  return Math.max(0, amount - HALF_CENT) / money.perUsd;
}

/** A CPC filter's upper bound in the user's currency, in US dollars. */
export function maxCpcInUsd(amount: number, money: Money) {
  return (amount + HALF_CENT) / money.perUsd;
}

/** A price written the Spanish way, symbol after: "0,08 $", "1,84 €". */
function withSymbol(amount: string, symbol: string) {
  return `${amount.replace(".", ",")}\u00A0${symbol}`;
}

/** A US dollar cost, e.g. a check's price in credits: "0,08 $". */
export function fmtUsd(usd: number, digits = 2) {
  return withSymbol(usd.toFixed(digits), "$");
}

/** A US dollar amount written in the user's currency, e.g. "1,84 €". */
export function formatUsd(usd: number | null | undefined, money: Money) {
  return usd == null
    ? "–"
    : withSymbol(fromUsd(usd, money).toFixed(2), moneySymbol(money));
}

/** An amount already in the user's currency, e.g. a filter bound: "5 €". */
export function formatAmount(amount: number, money: Money) {
  return withSymbol(String(amount), moneySymbol(money));
}

/** The CPC range filter's unit, labels and presets. Its bounds are amounts
 *  in the user's currency. */
export function cpcRangeFormat(money: Money) {
  const format = (amount: number) => formatAmount(amount, money);
  return {
    unit: moneySymbol(money),
    format,
    presets: [
      { label: `Menos de ${format(1)}`, min: "", max: "0.99" },
      { label: `${format(1)}–${format(5)}`, min: "1", max: "5" },
      { label: `${format(5)}+`, min: "5", max: "" },
    ],
  };
}

/** Column help for CPC, naming the currency it is shown in. */
export function cpcHelp(money: Money) {
  const name = CURRENCY_NAMES[money.currency];
  return money.currency === Currency.Usd
    ? `Coste por clic en ${name}`
    : `Coste por clic en ${name}, convertido desde dólares estadounidenses al último tipo del BCE`;
}
