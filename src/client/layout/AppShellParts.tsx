import { Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  WarningIcon,
  ArrowSquareOutIcon,
  InfoIcon,
} from "@phosphor-icons/react";
import { AppBanner } from "@/client/layout/AppBanner";
import { dataforseoHelpLinkOptions } from "@/client/navigation/items";
import { isEveryAppClientAuthMode } from "@/lib/auth-mode";
import { Btn, btnClass, GlassDialog } from "@/client/components/optic";

function SeoApiStatusBanners({
  shouldShowSeoApiWarning,
  seoApiKeyStatusError,
}: {
  shouldShowSeoApiWarning: boolean;
  seoApiKeyStatusError: boolean;
}) {
  const icon = <WarningIcon className="size-4 shrink-0" />;
  const helpLink = (
    <Link {...dataforseoHelpLinkOptions} className="o-ws-link">
      página de ayuda
    </Link>
  );
  return (
    <>
      {shouldShowSeoApiWarning ? (
        <AppBanner variant="warning" icon={icon}>
          {isEveryAppClientAuthMode() ? (
            <>
              DataForSEO aún no está configurado en tu gateway de Every App. Un
              propietario o administrador lo configura con{" "}
              <code>pnpm everyapp secret set DATAFORSEO_API_KEY</code>, o con{" "}
              <code>TREG_API_TOKEN</code> para usar treg. Los pasos están en la{" "}
              {helpLink}.
            </>
          ) : (
            <>
              Falta configurar: añade tu clave API de DataForSEO para usar las
              See the quick steps on the {helpLink}.
            </>
          )}
        </AppBanner>
      ) : null}

      {seoApiKeyStatusError ? (
        <AppBanner variant="info" icon={icon}>
          No hemos podido verificar tu configuración de DataForSEO. Si algo no
          working, check the setup steps on the {helpLink}.
        </AppBanner>
      ) : null}
    </>
  );
}

const DOCKER_MOVE_URL =
  "https://github.com/every-app/open-seo/blob/main/docs/SELF_HOSTING_DOCKER.md#move-from-the-old-docker-image";
const DOCKER_MOVE_DISMISSED_KEY = "openseo:docker-move-dismissed";

// The old single-container Docker image builds the app at startup with this
// flag set (deploy/docker/Dockerfile), so only its users see the notice.
function LegacyDockerBanner() {
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(DOCKER_MOVE_DISMISSED_KEY) === "1",
  );
  if (import.meta.env.VITE_OPENSEO_LEGACY_DOCKER !== "true" || dismissed) {
    return null;
  }
  return (
    <AppBanner variant="info" icon={<InfoIcon className="size-4 shrink-0" />}>
      La nueva instalación de OpenSEO con Docker arranca en segundos y admite
      cuentas. Esta imagen sigue recibiendo actualizaciones y al migrar
      conservas tus datos.{" "}
      <a
        href={DOCKER_MOVE_URL}
        target="_blank"
        rel="noreferrer"
        className="o-ws-link"
      >
        Cómo migrar
      </a>{" "}
      ·{" "}
      <button
        type="button"
        className="o-ws-link"
        onClick={() => {
          localStorage.setItem(DOCKER_MOVE_DISMISSED_KEY, "1");
          setDismissed(true);
        }}
      >
        Descartar
      </button>
    </AppBanner>
  );
}

function MissingSeoSetupModal({ onClose }: { onClose: () => void }) {
  const everyApp = isEveryAppClientAuthMode();
  return (
    <GlassDialog
      closeButton
      className="[--o-dialog-title-h:32px]"
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-warning/20 text-warning">
            <WarningIcon className="size-4" aria-hidden />
          </span>
          {everyApp
            ? "DataForSEO aún no está configurado"
            : "Un paso rápido de configuración"}
        </span>
      }
      description={
        everyApp ? (
          <>
            Un propietario o administrador lo configura en tu gateway de Every
            App con <code>pnpm everyapp secret set DATAFORSEO_API_KEY</code>, o
            con <code>TREG_API_TOKEN</code> para usar treg.
          </>
        ) : (
          "Añade tu clave API de DataForSEO para empezar a usar OpenSEO."
        )
      }
      actions={
        <>
          <Btn variant="quiet" onClick={onClose}>
            Descartar
          </Btn>
          <Link
            {...dataforseoHelpLinkOptions}
            onClick={onClose}
            className={btnClass("primary")}
          >
            Abrir guía de configuración
            <ArrowSquareOutIcon aria-hidden />
          </Link>
        </>
      }
    />
  );
}

export { LegacyDockerBanner, MissingSeoSetupModal, SeoApiStatusBanners };
