import { WarningIcon, InfoIcon } from "@phosphor-icons/react";
import { SafeExternalLink } from "@/client/components/SafeExternalLink";
import { isEveryAppClientAuthMode } from "@/lib/auth-mode";

const EVERY_APP_GOOGLE_SETUP_URL =
  "https://everyapp.com/docs/providers/google#connect-accounts";

export function GoogleOAuthSetupWarning({
  integrationName,
  docsUrl,
}: {
  integrationName: string;
  docsUrl: string;
}) {
  if (isEveryAppClientAuthMode()) {
    // Google connects through the gateway, which holds the Google client;
    // OpenSEO holds none here (server/features/google/googleAccess.ts).
    return (
      <div className="o-ws-note">
        <InfoIcon aria-hidden />
        <div className="o-ws-note-text">
          <p>
            <b>Primero añade Google a Every App.</b> Un propietario o
            administrador lo hace una vez: crea un cliente OAuth de Google con
            la URI de redirección{" "}
            <code>
              https://&lt;your gateway&gt;/connect/google-workspace/callback
            </code>
            , y pega su ID de cliente y su secreto en Every App, en Manage
            workspace → Providers, o ejecuta{" "}
            <code>
              pnpm everyapp secret set GOOGLE_WORKSPACE_CLIENT_ID
              GOOGLE_WORKSPACE_CLIENT_SECRET
            </code>
            . Después conecta {integrationName} aquí.
          </p>
          <p>
            <SafeExternalLink
              url={EVERY_APP_GOOGLE_SETUP_URL}
              label="Cómo añadir un proveedor"
              className="o-ws-ext"
            />
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="o-ws-note o-ws-note-warn">
      <WarningIcon aria-hidden />
      <div className="o-ws-note-text">
        <p>
          <b>El cliente OAuth de Google no está configurado.</b> Añade el ID de
          cliente y el secreto de Google a este despliegue de OpenSEO antes de
          conectar {integrationName}.
        </p>
        <p>
          <SafeExternalLink
            url={docsUrl}
            label="Abrir guía de configuración"
            className="o-ws-ext"
          />
        </p>
      </div>
    </div>
  );
}
