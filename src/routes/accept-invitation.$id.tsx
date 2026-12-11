import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { Btn, btnClass, Spinner } from "@/client/components/optic";
import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { AuthPageCard, AuthPageShell } from "@/client/features/auth/AuthPage";
import { Note } from "@/client/features/settings/optic/layout";
import { clearLastProjectId } from "@/client/lib/active-project";
import { captureClientEvent } from "@/client/lib/posthog";
import { authClient, signOutAndRedirect, useSession } from "@/lib/auth-client";
import { usesBetterAuthClient } from "@/lib/auth-mode";
import { wordmarkPreloadLinks } from "@/client/components/Wordmark";
import { pageHead } from "@/client/lib/pageHead";

export const Route = createFileRoute("/accept-invitation/$id")({
  head: () => ({
    ...pageHead("Accept invitation"),
    links: wordmarkPreloadLinks,
  }),
  beforeLoad: () => {
    if (!usesBetterAuthClient()) {
      throw notFound();
    }
  },
  component: AcceptInvitationPage,
});

function AcceptInvitationPage() {
  const { id } = Route.useParams();
  const { data: session, isPending: isSessionPending } = useSession();

  return (
    <AuthPageShell>
      {isSessionPending ? (
        <Spinner label="Cargando" />
      ) : session?.user ? (
        <InvitationCard invitationId={id} userEmail={session.user.email} />
      ) : (
        <SignedOutInvitationCard invitationId={id} />
      )}
    </AuthPageShell>
  );
}

// getInvitation requires a session matching the invited email, so a
// logged-out visitor gets a generic shell — no invitation details are
// exposed pre-auth by design.
function SignedOutInvitationCard({ invitationId }: { invitationId: string }) {
  const redirect = `/accept-invitation/${invitationId}`;

  return (
    <AuthPageCard title="Te han invitado">
      <p className="o-auth-text">
        Te han invitado a unirte a una organización en OpenSEO. Para aceptar,
        inicia sesión con el email que recibió la invitación o crea una cuenta
        con él.
      </p>
      <div className="flex flex-col gap-2">
        <Link
          to="/sign-up"
          search={{ redirect }}
          className={cn(btnClass("secondary", "lg"), "w-full")}
        >
          Crear cuenta
        </Link>
        <Link
          to="/sign-in"
          search={{ redirect }}
          className={cn(btnClass("quiet", "lg"), "w-full")}
        >
          Inicia sesión
        </Link>
      </div>
    </AuthPageCard>
  );
}

function InvitationCard({
  invitationId,
  userEmail,
}: {
  invitationId: string;
  userEmail: string;
}) {
  const [pendingAction, setPendingAction] = useState<
    "accept" | "decline" | null
  >(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [declined, setDeclined] = useState(false);

  const invitationQuery = useQuery({
    queryKey: ["invitation", invitationId],
    queryFn: async () => {
      const result = await authClient.organization.getInvitation({
        query: { id: invitationId },
      });
      if (result.error) {
        throw new Error(
          result.error.message || "No se ha encontrado la invitación",
        );
      }
      return result.data;
    },
    retry: false,
  });

  async function handleAccept() {
    setActionError(null);
    setPendingAction("accept");
    try {
      const accepted = await authClient.organization.acceptInvitation({
        invitationId,
      });
      if (accepted.error) {
        setActionError(
          accepted.error.message || "No hemos podido aceptar la invitación.",
        );
        setPendingAction(null);
        return;
      }

      // Accepting updates the session row but not the session cookie cache;
      // setActive refreshes the cookie so the app opens in the joined org
      // immediately instead of after the cache expires. The invitation is
      // already accepted here, so a failed refresh must not report otherwise.
      await authClient.organization
        .setActive({
          organizationId: accepted.data.invitation.organizationId,
        })
        .catch(() => undefined);
      captureClientEvent("team:invitation_accept");
      // Full navigation: every cached query in this tab, and the remembered
      // project, belong to the old workspace.
      clearLastProjectId();
      window.location.assign("/");
    } catch {
      setActionError(
        "No hemos podido aceptar la invitación. Vuelve a intentarlo.",
      );
      setPendingAction(null);
    }
  }

  async function handleDecline() {
    setActionError(null);
    setPendingAction("decline");
    try {
      const result = await authClient.organization.rejectInvitation({
        invitationId,
      });
      if (result.error) {
        setActionError(
          result.error.message || "No hemos podido rechazar la invitación.",
        );
        setPendingAction(null);
        return;
      }
      captureClientEvent("team:invitation_decline");
      setDeclined(true);
    } catch {
      setActionError(
        "No hemos podido rechazar la invitación. Vuelve a intentarlo.",
      );
      setPendingAction(null);
    }
  }

  if (invitationQuery.isPending) {
    return (
      <AuthPageCard title="Comprobando la invitación...">
        <div className="flex justify-center py-4">
          <Spinner label="Cargando" />
        </div>
      </AuthPageCard>
    );
  }

  if (invitationQuery.isError) {
    return (
      <AuthPageCard title="Invitación no disponible">
        <p className="o-auth-text">
          Puede que esta invitación haya caducado, se haya cancelado o sea de
          otro email. Has iniciado sesión como <b data-ph-mask>{userEmail}</b>.
        </p>
        <p className="o-auth-text">
          Si la invitación se envió a otra dirección, cierra sesión y vuelve a
          entrar con ese email. Si no, pide a tu compañero que te envíe otra.
        </p>
        <div className="flex flex-col gap-2">
          <Btn
            size="lg"
            className="w-full"
            onClick={() => {
              // Signs out, then lands on sign-in with a redirect back to this
              // invitation (staying signed in would bounce straight back here).
              signOutAndRedirect();
            }}
          >
            Usar otra cuenta
          </Btn>
          <Link to="/" className={cn(btnClass("quiet", "lg"), "w-full")}>
            Ir al panel
          </Link>
        </div>
      </AuthPageCard>
    );
  }

  if (declined) {
    return (
      <AuthPageCard title="Invitación rechazada">
        <p className="o-auth-text">
          Has rechazado la invitación para unirte a{" "}
          <b>{invitationQuery.data.organizationName}</b>.
        </p>
        <Link to="/" className={cn(btnClass("quiet", "lg"), "w-full")}>
          Ir al panel
        </Link>
      </AuthPageCard>
    );
  }

  return (
    <AuthPageCard title="Unirte a la organización">
      <p className="o-auth-text">
        <b data-ph-mask>{invitationQuery.data.inviterEmail}</b> te ha invitado a
        unirte a <b>{invitationQuery.data.organizationName}</b> en OpenSEO.
      </p>
      {actionError ? <Note tone="bad">{actionError}</Note> : null}
      <div className="flex flex-col gap-2">
        <Btn
          size="lg"
          className="w-full"
          pending={pendingAction === "accept"}
          disabled={pendingAction !== null}
          onClick={() => void handleAccept()}
        >
          {pendingAction === "accept" ? "Uniéndote..." : "Aceptar invitación"}
        </Btn>
        <Btn
          variant="quiet"
          size="lg"
          className="w-full"
          pending={pendingAction === "decline"}
          disabled={pendingAction !== null}
          onClick={() => void handleDecline()}
        >
          {pendingAction === "decline" ? "Rechazando..." : "Rechazar"}
        </Btn>
      </div>
    </AuthPageCard>
  );
}
