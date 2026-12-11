import { useQuery } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";
import { ArrowUpRightIcon } from "@phosphor-icons/react";
import { Btn, GlassDialog, Seg } from "@/client/components/optic";
import { organizationContextQueryOptions } from "@/client/features/team/organizationQueries";
import { CommandBlock } from "@/client/features/help/SecretHelpPage";
import { Step } from "@/client/features/every-app/Step";
import { Note, Row, Section } from "@/client/features/settings/optic/layout";
import { hasOrgPermission } from "@/lib/org-permissions";
import {
  MovePhase,
  runMove,
  type MoveState,
} from "@/client/features/every-app/runEveryAppMove";
import { parseTransferCode } from "@/shared/every-app-transfer";

enum GatewayPath {
  SetUp = "set-up",
  Existing = "existing",
}

/** Settings → Move to Every App, on self-hosted installs, for owners. */
export function MoveToEveryAppSettings() {
  const { data: organization, isPending } = useQuery(
    organizationContextQueryOptions(),
  );
  const [open, setOpen] = useState(false);
  // Self-hosted installs nearly always run as the owner, so the section holds
  // its place while the role loads instead of pushing the page down after.
  if (
    !isPending &&
    (!organization ||
      !hasOrgPermission(organization.role, { organization: ["delete"] }))
  ) {
    return null;
  }
  return (
    <Section title="Every App">
      <Row
        label="Pasar a Every App"
        description={
          <>
            Inicio de sesión para tu equipo y todas tus apps en un solo sitio.
            Todos los proyectos, el historial y los chats pasan intactos.{" "}
            <a
              className="o-ws-link"
              href="https://everyapp.com/docs/apps/openseo"
              target="_blank"
              rel="noreferrer"
            >
              Acerca de Every App
              <ArrowUpRightIcon aria-hidden />
            </a>
          </>
        }
      >
        <Btn size="sm" disabled={isPending} onClick={() => setOpen(true)}>
          Pasar a Every App
        </Btn>
      </Row>
      {open ? <MoveDialog onClose={() => setOpen(false)} /> : null}
    </Section>
  );
}

function MoveDialog({ onClose }: { onClose: () => void }) {
  const [path, setPath] = useState(GatewayPath.SetUp);
  const [state, setState] = useState<MoveState>({ status: "idle" });
  const stopped = useRef(false);
  const moving = state.status === "moving";

  const close = () => {
    stopped.current = true;
    onClose();
  };

  return (
    <GlassDialog
      title="Pasar a Every App"
      description="Copia tus proyectos y su historial al OpenSEO de tu Gateway. Aquí no se elimina nada."
      // A click outside or Escape mustn't stop a move halfway.
      busy={moving}
      onClose={close}
      size="lg"
    >
      {state.status === "moving" ? (
        <MoveProgress state={state} />
      ) : state.status === "done" ? (
        <MoveDone origin={state.origin} />
      ) : (
        <>
          <div className="o-ws-fields">
            <p>¿Ya tienes un Gateway de Every App?</p>
            <Seg
              label="Gateway"
              block
              value={path}
              onChange={setPath}
              options={[
                { value: GatewayPath.SetUp, label: "Configurar mi Gateway" },
                { value: GatewayPath.Existing, label: "Ya tengo un Gateway" },
              ]}
            />
          </div>
          {path === GatewayPath.SetUp ? (
            <GatewaySetupSteps onReady={() => setPath(GatewayPath.Existing)} />
          ) : (
            <MoveSteps
              failure={state.status === "failed" ? state.message : null}
              onMove={(code) => {
                stopped.current = false;
                void runMove(code, setState, stopped);
              }}
            />
          )}
        </>
      )}
      <div className="o-dialog-actions">
        <Btn
          variant={state.status === "done" ? "primary" : "quiet"}
          onClick={close}
        >
          {state.status === "done" ? "Hecho" : moving ? "Detener" : "Cancelar"}
        </Btn>
      </div>
    </GlassDialog>
  );
}

function GatewaySetupSteps({ onReady }: { onReady: () => void }) {
  return (
    <ol className="o-ws-steps">
      <Step title="Instala Every App">
        <CommandBlock command="npm install -g everyapp@latest" />
      </Step>
      <Step title="Crea tu Gateway">
        <CommandBlock command="everyapp setup" />
        <p>
          Necesita{" "}
          <a
            className="o-ws-link"
            href="https://dash.cloudflare.com/"
            target="_blank"
            rel="noreferrer"
          >
            Cloudflare Workers Paid
          </a>{" "}
          y un dominio en Cloudflare DNS.
        </p>
      </Step>
      <Step title="Vuelve aquí">
        <Btn size="sm" className="o-ws-fit" onClick={onReady}>
          Mi Gateway está listo
        </Btn>
      </Step>
    </ol>
  );
}

function MoveSteps({
  failure,
  onMove,
}: {
  failure: string | null;
  onMove: (code: string) => void;
}) {
  const inputId = useId();
  const [code, setCode] = useState("");
  const codeIsValid = parseTransferCode(code) !== null;

  return (
    <ol className="o-ws-steps">
      <Step title="Instala OpenSEO en tu Gateway">
        <CommandBlock command="everyapp install https://github.com/every-app/open-seo" />
      </Step>
      <Step title="Crea un código de transferencia">
        <p>
          En el OpenSEO de tu Gateway, abre Ajustes y pulsa Importar desde
          OpenSEO autoalojado.
        </p>
      </Step>
      <Step title={<label htmlFor={inputId}>Pega aquí el código</label>}>
        <form
          className="o-ws-inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (codeIsValid) onMove(code);
          }}
        >
          <input
            id={inputId}
            className="o-input"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="https://openseo.yourdomain.com#…"
            autoComplete="off"
            spellCheck={false}
            data-ph-mask
          />
          <Btn type="submit" variant="primary" disabled={!codeIsValid}>
            Pasar mis datos
          </Btn>
        </form>
        {failure ? <Note tone="bad">{failure}</Note> : null}
      </Step>
    </ol>
  );
}

const PHASE_LABELS: Record<MovePhase, string> = {
  [MovePhase.Data]: "Pasando proyectos e historial",
  [MovePhase.Chats]: "Pasando los chats de Sam",
  [MovePhase.Files]: "Pasando archivos de auditorías y exportaciones",
};

function MoveProgress({
  state,
}: {
  state: Extract<MoveState, { status: "moving" }>;
}) {
  const files = state.phase === MovePhase.Files;
  const share = files
    ? null
    : Math.min(state.done / Math.max(state.total, 1), 1) * 100;
  return (
    <div className="o-ws-progress-block">
      <div className="o-ws-progress-head">
        <span>{PHASE_LABELS[state.phase]}</span>
        {files ? (
          <span className="o-ws-faint o-tnum">
            {state.done.toLocaleString("es-ES")} archivos
          </span>
        ) : null}
      </div>
      <div
        className="o-ws-meter"
        role="progressbar"
        aria-label={PHASE_LABELS[state.phase]}
        aria-valuemin={0}
        aria-valuemax={files ? undefined : 100}
        aria-valuenow={share ?? undefined}
        data-indeterminate={files ? "" : undefined}
      >
        <i style={share == null ? undefined : { width: `${share}%` }} />
      </div>
      <p className="o-ws-faint">
        Mantén esta página abierta hasta que termine.
      </p>
    </div>
  );
}

function MoveDone({ origin }: { origin: string }) {
  return (
    <div className="o-ws-fields">
      <Note tone="ok">Tus datos ya están en Every App.</Note>
      <ul className="o-ws-bullets">
        <li>
          Allí cada persona tendrá que volver a conectar Google para Search
          Console y Analytics.
        </li>
        <li>
          Esta instalación sigue ejecutando comprobaciones programadas. Apágala
          cuando estés contento con la migración, o se ejecutarán dos veces.
        </li>
      </ul>
      <a className="o-ws-link" href={origin} target="_blank" rel="noreferrer">
        Abrir OpenSEO en tu Gateway
        <ArrowUpRightIcon aria-hidden />
      </a>
    </div>
  );
}
