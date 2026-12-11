import type { ReactNode } from "react";
import { CopyButton } from "@/client/components/optic";
import {
  Section,
  WorkspacePage,
} from "@/client/features/settings/optic/layout";
import { isEveryAppClientAuthMode } from "@/lib/auth-mode";

export const helpLinkClassName = "o-ws-link";

/** A terminal command with a copy button on its centre line. */
export function CommandBlock({ command }: { command: string }) {
  return (
    <div className="o-ws-cmd">
      <pre>
        <code>{command}</code>
      </pre>
      <CopyButton
        value={command}
        successMessage="Comando copiado"
        label="Copiar comando"
        variant="quiet"
        iconOnly
      />
    </div>
  );
}

/**
 * Instructions for setting one secret: the self-hosting steps, or on Every
 * App the steps for the gateway, which holds the key for every app.
 */
export function SecretHelpPage({
  title,
  intro,
  everyAppIntro,
  secretName,
  steps,
  everyAppSteps,
  dashboardPasteStep,
  terminalPromptHint,
}: {
  title: string;
  intro: ReactNode;
  /** The intro on Every App, where the gateway holds the key. */
  everyAppIntro: ReactNode;
  secretName: string;
  /** The `<li>` items of the "Pasos" card. */
  steps: ReactNode;
  /** The `<li>` items of the "Pasos" card on Every App. */
  everyAppSteps: ReactNode;
  dashboardPasteStep: ReactNode;
  terminalPromptHint: ReactNode;
}) {
  const everyApp = isEveryAppClientAuthMode();
  return (
    <WorkspacePage title={title} description={everyApp ? everyAppIntro : intro}>
      <Section
        title="Consigue la clave"
        description={
          everyApp
            ? "¿No eres propietario ni administrador? Envía esta página a uno."
            : undefined
        }
      >
        <ol className="o-ws-steps o-ws-help-steps">
          {everyApp ? everyAppSteps : steps}
        </ol>
      </Section>

      {everyApp ? null : (
        <Section title="Añádela en Cloudflare Workers">
          <ol className="o-ws-steps o-ws-help-steps">
            <li>
              En Cloudflare, ve a <code>Compute</code> →{" "}
              <code>Workers &amp; Pages</code> y abre tu Worker de OpenSEO.
            </li>
            <li>
              Abre <code>Settings</code>.
            </li>
            <li>
              Ve a <code>Variables &amp; Secrets</code> y añade un secreto nuevo
              llamado <code>{secretName}</code>.
            </li>
            <li>{dashboardPasteStep}</li>
          </ol>
          <div className="o-ws-help-alt">
            <p>O configura el mismo secreto desde el terminal:</p>
            <CommandBlock command={`npx wrangler secret put ${secretName}`} />
            <p className="o-ws-faint">{terminalPromptHint}</p>
          </div>
        </Section>
      )}
    </WorkspacePage>
  );
}
