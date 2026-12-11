const numberFormat = new Intl.NumberFormat("es-ES");
const oneDecimal = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
const ctrFormat = new Intl.NumberFormat("es-ES", {
  style: "percent",
  ...oneDecimal,
});
const positionFormat = new Intl.NumberFormat("es-ES", oneDecimal);

export function formatCount(value: number): string {
  return numberFormat.format(Math.round(value));
}

export function formatCtr(value: number): string {
  return ctrFormat.format(value);
}

export function formatPosition(value: number): string {
  return positionFormat.format(value);
}
