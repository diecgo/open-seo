import { useEffect, type ReactNode } from "react";
import { ShieldWarningIcon } from "@phosphor-icons/react";
import {
  getErrorCode,
  getStandardErrorMessage,
} from "@/client/lib/error-messages";
import { Btn, btnClass } from "@/client/components/optic";
import { StatusCard } from "@/client/components/StatusCard";
import { Note } from "@/client/features/settings/optic/layout";
import { getClientAuthMode, usesBetterAuthClient } from "@/lib/auth-mode";
import { getSignInHref, getSignInHrefForLocation } from "@/lib/auth-redirect";

const CLOUDFLARE_SETUP_GUIDE_URL =
  "https://github.com/every-app/open-seo/blob/main/docs/SELF_HOSTING_CLOUDFLARE.md#2-configure-authentication-and-secrets";

type CardProps = {
  message: string;
  onRetry: () => void;
};

/**
 * The card for an auth failure, else `fallback`. The route error boundary and
 * the landing redirect both render errors through this, so each auth error
 * code shows the same card everywhere.
 */
export function AuthErrorCard({
  error,
  onRetry,
  fallback,
}: {
  error: unknown;
  onRetry: () => void;
  fallback: ReactNode;
}) {
  const errorCode = getErrorCode(error);
  if (errorCode !== "AUTH_CONFIG_MISSING" && errorCode !== "UNAUTHENTICATED") {
    return fallback;
  }

  const message = getStandardErrorMessage(
    error,
    "Algo ha fallado. Vuelve a intentarlo.",
  );
  return (
    <div className="flex h-full min-w-0 flex-1 items-center justify-center p-4">
      {errorCode === "AUTH_CONFIG_MISSING" ? (
        <AuthConfigErrorCard message={message} onRetry={onRetry} />
      ) : (
        <UnauthenticatedErrorCard message={message} onRetry={onRetry} />
      )}
    </div>
  );
}

function AuthConfigErrorCard({ message, onRetry }: CardProps) {
  // The hint names the settings of the mode the server actually runs; the
  // alert above already carries the server's exact message.
  const clientAuthMode = getClientAuthMode();

  return (
    <StatusCard
      wide
      title={
        <>
          <ShieldWarningIcon aria-hidden />
          Falta configurar la autenticación
        </>
      }
      actionsAlign="end"
      actions={
        <>
          <Btn variant="quiet" onClick={onRetry}>
            Reintentar
          </Btn>
          <a
            href={CLOUDFLARE_SETUP_GUIDE_URL}
            target="_blank"
            rel="noreferrer"
            className={btnClass("primary")}
          >
            Abrir la guía de configuración
          </a>
        </>
      }
    >
      <Note tone="bad">{message}</Note>

      {clientAuthMode === "hosted" ? (
        <p>
          El modo alojado necesita <code>BETTER_AUTH_SECRET</code> (32+
          caracteres), <code>BETTER_AUTH_URL</code> y credenciales de Google
          OAuth en el despliegue.
        </p>
      ) : null}
      {clientAuthMode === "everyapp" ? (
        <p>
          OpenSEO funciona detrás de un gateway de Every App, que es el que
          Instálalo con <code>pnpm everyapp install</code> para que reciba las
          claves de identidad del gateway, y ábrelo a través del gateway.
        </p>
      ) : null}
      {clientAuthMode === "cloudflare_access" ? (
        <p>
          El modo Cloudflare Access necesita <code>TEAM_DOMAIN</code> (una URL
          https completa) y <code>POLICY_AUD</code> configurados en el
          despliegue, con una aplicación de Access que proteja este dominio.
        </p>
      ) : null}
    </StatusCard>
  );
}

function UnauthenticatedErrorCard({ message, onRetry }: CardProps) {
  // A sign-in page exists wherever Better Auth accounts do.
  const hasSignIn = usesBetterAuthClient();
  const signInHref =
    typeof window === "undefined"
      ? getSignInHref("/")
      : getSignInHrefForLocation(window.location);

  useEffect(() => {
    if (typeof window === "undefined" || !hasSignIn) {
      return;
    }

    window.location.replace(signInHref);
  }, [hasSignIn, signInHref]);

  if (hasSignIn) {
    return null;
  }

  return (
    <StatusCard
      title="Necesitas autenticarte"
      actionsAlign="end"
      actions={
        <Btn variant="primary" onClick={onRetry}>
          Reintentar
        </Btn>
      }
    >
      <p>{message}</p>
      <p>
        Esta instalación usa autenticación externa. Renueva tu sesión de acceso
        y vuelve a intentarlo.
      </p>
    </StatusCard>
  );
}
