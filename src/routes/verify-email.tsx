import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Spinner } from "@/client/components/optic";
import {
  AuthPageCard,
  AuthPageShell,
  authRedirectSearchSchema,
} from "@/client/features/auth/AuthPage";
import { captureClientEvent } from "@/client/lib/posthog";
import { authClient, useSession } from "@/lib/auth-client";
import {
  isEmailVerificationBypassed,
  isHostedClientAuthMode,
} from "@/lib/auth-mode";
import { getSignInSearch, normalizeAuthRedirect } from "@/lib/auth-redirect";
import { z } from "zod";
import { wordmarkPreloadLinks } from "@/client/components/Wordmark";
import { pageHead } from "@/client/lib/pageHead";

const verificationIssueSchema = z
  .enum(["invalid_token", "token_expired", "user_not_found", "unknown"])
  .catch("unknown");

const verifyEmailSearchSchema = authRedirectSearchSchema.extend({
  error: z.string().optional(),
  email: z.string().optional(),
});

export const Route = createFileRoute("/verify-email")({
  head: () => ({
    ...pageHead("Verifica tu email"),
    links: wordmarkPreloadLinks,
  }),
  validateSearch: verifyEmailSearchSchema,
  component: VerifyEmailPage,
});

function getVerificationErrorMessage(error: string | undefined) {
  switch ((error ?? "").toLowerCase()) {
    case "invalid_token":
      return "Este enlace ya no es válido. Pide otro email para continuar.";
    case "token_expired":
      return "Este enlace ha caducado. Pide otro email para continuar.";
    case "user_not_found":
      return "Ya no encontramos esta cuenta. Prueba a crearla de nuevo.";
    default:
      return error
        ? "No hemos podido confirmar este email. Pide otro y vuelve a intentarlo."
        : null;
  }
}

function getVerifyEmailPageCopy({
  isHostedMode,
  errorMessage,
  isPending,
  isRedirecting,
  email,
}: {
  isHostedMode: boolean;
  errorMessage: string | null;
  isPending: boolean;
  isRedirecting: boolean;
  email: string | undefined;
}) {
  if (!isHostedMode) {
    return {
      title: "Verifica tu email",
      helperText: "Ahora mismo no se puede confirmar el email.",
    };
  }

  // The reason sits where every auth page explains itself, like an expired
  // reset link; the card below offers the way out.
  if (errorMessage) {
    return {
      title: "No hemos podido confirmar tu email",
      helperText: errorMessage,
    };
  }

  if (isRedirecting) {
    return {
      title: "Email confirmado",
      helperText: "Todo listo. Te llevamos a tu cuenta.",
    };
  }

  if (isPending) {
    return {
      title: "Verifica tu email",
      helperText: "Comprobando la confirmación de tu email.",
    };
  }

  // Default: the user just signed up (or reloaded this page) and still needs to
  // click the verification link. There is never a sign-in CTA here — an
  // unverified hosted user would be bounced straight back by the verification
  // gate.
  return {
    title: "Verifica tu email",
    helperText: email
      ? `Haz clic en el enlace que hemos enviado a ${email} para verificar tu email.`
      : "Busca en tu bandeja de entrada el enlace para verificar tu email.",
  };
}

function VerifyEmailPage() {
  const search = Route.useSearch();
  const redirectTo = normalizeAuthRedirect(search.redirect);
  const isHostedMode = isHostedClientAuthMode();
  const { data: session, isPending } = useSession();
  const bypassEmailVerification = isEmailVerificationBypassed();
  const errorMessage = getVerificationErrorMessage(search.error);
  const verificationIssueType = search.error
    ? verificationIssueSchema.parse(search.error)
    : null;
  const email = search.email ?? session?.user?.email;
  const isVerified = !!session?.user?.emailVerified;
  const [isResending, setIsResending] = useState(false);
  // Verified (or bypass) users are sent on to the app by the effect below; until
  // that lands we show the redirecting state instead of the resend prompt.
  const isRedirecting =
    isVerified || (bypassEmailVerification && Boolean(session?.user?.id));
  const isWaiting = !errorMessage && (isPending || isRedirecting);
  // A broken or expired link gets a new email the same way as the first one;
  // only an account that no longer exists can't.
  const canResend =
    Boolean(email) && verificationIssueType !== "user_not_found";
  const pageCopy = getVerifyEmailPageCopy({
    isHostedMode,
    errorMessage,
    isPending,
    isRedirecting,
    email,
  });

  useEffect(() => {
    if (
      isPending ||
      (!isVerified && !(bypassEmailVerification && session?.user?.id))
    ) {
      return;
    }

    if (isVerified) {
      captureClientEvent("auth:verification_success", {
        redirect_to: redirectTo,
      });
    }

    // Full page reload instead of client-side navigation: the auth→app
    // transition needs a clean server-side load so that all server function
    // handlers are freshly registered (client-side nav during Vite HMR can
    // hit the server before updated handlers are ready, causing
    // "action is not a function" errors).
    window.location.replace(redirectTo);
  }, [
    bypassEmailVerification,
    isPending,
    isVerified,
    redirectTo,
    session?.user?.id,
  ]);

  useEffect(() => {
    if (!verificationIssueType) {
      return;
    }

    captureClientEvent("auth:verification_issue", {
      issue_type: verificationIssueType,
    });
  }, [verificationIssueType]);

  async function handleResend() {
    if (!email) return;
    setIsResending(true);
    try {
      const callbackURL = new URL("/verify-email", window.location.origin);
      if (redirectTo !== "/")
        callbackURL.searchParams.set("redirect", redirectTo);
      const result = await authClient.sendVerificationEmail({
        email,
        callbackURL: callbackURL.toString(),
      });
      if (result.error) {
        toast.error(
          result.error.message || "No hemos podido enviar otro email.",
        );
        return;
      }
      captureClientEvent("auth:verification_resend");
      toast.success("Te hemos enviado un email nuevo.");
    } catch {
      toast.error(
        "Ahora mismo no podemos enviar otro email. Vuelve a intentarlo.",
      );
    } finally {
      setIsResending(false);
    }
  }

  return (
    <AuthPageShell>
      <AuthPageCard
        title={pageCopy.title}
        helperText={pageCopy.helperText}
        footer={
          <p>
            <Link
              to="/sign-in"
              search={getSignInSearch(redirectTo)}
              className="o-auth-link o-auth-link-quiet"
            >
              Volver a iniciar sesión
            </Link>
          </p>
        }
      >
        {!isHostedMode ? null : isWaiting ? (
          <div className="flex justify-center py-4">
            <Spinner label="Cargando" />
          </div>
        ) : canResend ? (
          <Btn
            size="lg"
            className="w-full"
            pending={isResending}
            onClick={() => void handleResend()}
          >
            {isResending ? "Enviando email..." : "Reenviar email"}
          </Btn>
        ) : null}
      </AuthPageCard>
    </AuthPageShell>
  );
}
