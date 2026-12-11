import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Step } from "@/client/features/every-app/Step";
import { Btn, CopyButton, GlassDialog } from "@/client/components/optic";
import { Note, Row } from "@/client/features/settings/optic/layout";
import { organizationContextQueryOptions } from "@/client/features/team/organizationQueries";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { hasOrgPermission } from "@/lib/org-permissions";
import { createEveryAppTransferCode } from "@/serverFunctions/everyAppTransfer";
import { version } from "../../../../package.json";

/**
 * The Import from self-hosted OpenSEO row in Settings → Every App, for owners
 * and admins: the transfer code a self-hosted OpenSEO pastes into its Move to
 * Every App dialog.
 */
export function ImportFromSelfHosted() {
  const { data: organization } = useQuery(organizationContextQueryOptions());
  const [open, setOpen] = useState(false);
  if (
    !organization ||
    !hasOrgPermission(organization.role, { organization: ["update"] })
  ) {
    return null;
  }
  return (
    <Row
      label="Importar desde OpenSEO autoalojado"
      description="Bring over the projects, history and chats from an OpenSEO you host yourself."
    >
      <Btn size="sm" onClick={() => setOpen(true)}>
        Import
      </Btn>
      {open ? <ImportDialog onClose={() => setOpen(false)} /> : null}
    </Row>
  );
}

function ImportDialog({ onClose }: { onClose: () => void }) {
  const createCode = useMutation({
    mutationFn: () => createEveryAppTransferCode(),
  });
  const code = createCode.data?.code;
  // The server makes no code while another move is still sending.
  const moveRunning = createCode.data === null;
  return (
    <GlassDialog
      title="Importar desde OpenSEO autoalojado"
      description="Copia aquí sus proyectos y su historial."
      onClose={onClose}
    >
      <ol className="o-ws-steps">
        <Step title={`Actualiza tu OpenSEO autoalojado a la v${version}`} />
        <Step title="Crea un código de transferencia" done={Boolean(code)}>
          {code ? (
            <>
              <div className="o-ws-cmd">
                <pre data-ph-mask>
                  <code>{code}</code>
                </pre>
                <CopyButton
                  value={code}
                  successMessage="Código de transferencia copiado"
                  label="Copiar código de transferencia"
                  variant="quiet"
                  iconOnly
                />
              </div>
              <p>Funciona una sola vez, durante 24 horas.</p>
            </>
          ) : (
            <Btn
              size="sm"
              className="o-ws-fit"
              pending={createCode.isPending}
              onClick={() => createCode.mutate()}
            >
              Crear código
            </Btn>
          )}
          {moveRunning ? (
            <Note tone="bad">
              Ya hay una migración en curso. Vuelve a intentarlo cuando termine.
            </Note>
          ) : null}
          {createCode.isError ? (
            <Note tone="bad">{getStandardErrorMessage(createCode.error)}</Note>
          ) : null}
        </Step>
        <Step title="Pégalo en tu OpenSEO autoalojado">
          <p>Ajustes → Pasar a Every App → Ya tengo un Gateway</p>
        </Step>
      </ol>
      <div className="o-dialog-actions">
        <Btn variant={code ? "primary" : "quiet"} onClick={onClose}>
          {code ? "Hecho" : "Cancelar"}
        </Btn>
      </div>
    </GlassDialog>
  );
}
