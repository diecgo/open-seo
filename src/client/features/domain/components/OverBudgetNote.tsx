import { WarningIcon } from "@phosphor-icons/react";

/**
 * Saved or linked filters that this scope can't send: the table shows
 * everything instead, and says why.
 */
export function OverBudgetNote({
  conditions,
  maxConditions,
}: {
  conditions: number;
  maxConditions: number;
}) {
  return (
    <p className="o-notice o-dom-budget-note" role="status">
      <WarningIcon aria-hidden />
      <span>
        Tus filtros guardados necesitan {conditions} condiciones y este ámbito
        admite {maxConditions}, así que no se aplican. Abre Filtros para
        reducirlos.
      </span>
    </p>
  );
}
