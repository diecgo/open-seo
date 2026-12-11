import type { ComponentProps } from "react";
import { CopyButton } from "@/client/components/optic";

/** Copies a prompt for an AI coding agent, built from the audit's issues. */
export function CopyPromptButton({
  build,
  ...props
}: { build: () => Promise<string> } & Pick<
  ComponentProps<typeof CopyButton>,
  "variant" | "className" | "title" | "ariaLabel"
>) {
  return (
    <CopyButton
      value={build}
      label="Copiar prompt"
      successMessage="Prompt copiado"
      loadFailed="No se han podido cargar los problemas para el prompt. Vuelve a intentarlo."
      {...props}
    />
  );
}
