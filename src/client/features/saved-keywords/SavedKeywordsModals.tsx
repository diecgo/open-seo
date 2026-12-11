import { WarningIcon } from "@phosphor-icons/react";
import { ConfirmAction, fmtInt } from "@/client/components/optic";

/** Confirms deleting the selected keywords; a failure shows inside it. */
export function DeleteSavedKeywordsModal({
  selectedCount,
  isPending,
  error,
  onClose,
  onConfirm,
}: {
  selectedCount: number;
  isPending: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const noun = selectedCount === 1 ? "palabra clave" : "palabras clave";
  return (
    <ConfirmAction
      title={`¿Eliminar ${fmtInt(selectedCount)} ${noun}?`}
      confirmLabel={`Eliminar ${fmtInt(selectedCount)} ${noun}`}
      pending={isPending}
      onClose={onClose}
      onConfirm={onConfirm}
      extra={
        error ? (
          <div className="o-error-strip" role="alert">
            <WarningIcon aria-hidden />
            <span>{error}</span>
          </div>
        ) : null
      }
    >
      {selectedCount === 1 ? "Sale" : "Salen"} de las palabras guardadas de este
      proyecto, junto con sus etiquetas. Puedes volver a{" "}
      {selectedCount === 1 ? "guardarla" : "guardarlas"} desde la página
      Palabras clave.
    </ConfirmAction>
  );
}
