import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  getErrorCode,
  getStandardErrorMessage,
} from "@/client/lib/error-messages";
import { signOutAndRedirect, useSession } from "@/lib/auth-client";
import {
  getAccountDeletionStatus,
  requestAccountDeletion,
} from "@/serverFunctions/account-deletion";
import { formatDeletionDate } from "@/shared/account-deletion";
import { Btn, ConfirmAction, GlassDialog } from "@/client/components/optic";
import { Note, Row, Section } from "./optic/layout";

type Status = Awaited<ReturnType<typeof getAccountDeletionStatus>>;

function blockerText(blocker: Status["blockers"][number]) {
  const others =
    blocker.otherMemberCount === 1
      ? "1 miembro más"
      : `${blocker.otherMemberCount} miembros más`;
  return `Eres propietario de “${blocker.organizationName}”, que tiene ${others}. Si eliminas tu cuenta, se quedarían sin propietario. Quítalos en los ajustes de la organización o escribe a support@openseo.so para pasarle el espacio de trabajo a uno de ellos.`;
}

function billingText(charge: Status["billingToStop"][number]) {
  const stops = [
    charge.renewingPlan ? "cancelaremos su plan de pago" : null,
    charge.autoReload ? "desactivaremos la recarga automática" : null,
  ]
    .filter(Boolean)
    .join(" and ");
  return `“${charge.organizationName}”: ${stops}.`;
}

function deletionErrorMessage(error: unknown) {
  switch (getErrorCode(error)) {
    case "FORBIDDEN":
      return "Por seguridad, cierra sesión, vuelve a iniciarla y reinténtalo.";
    case "VALIDATION_ERROR":
      return "Aún no se puede eliminar tu cuenta. Vuelve a pulsar Eliminar cuenta para ver por qué.";
    case "CONFLICT":
      return "Tu cuenta ya está programada para eliminarse.";
    default:
      return getStandardErrorMessage(error);
  }
}

export function DeleteAccountSettings() {
  const [open, setOpen] = useState(false);
  const statusQuery = useQuery({
    queryKey: ["accountDeletionStatus"],
    queryFn: () => getAccountDeletionStatus(),
    // The fresh sign-in window runs out while the page sits open.
    staleTime: 0,
  });
  const status = statusQuery.data;

  return (
    <Section title="Eliminar cuenta">
      <Row
        label="Delete your account"
        description={`Permanently delete your account, and every workspace where you are the only member, with all its projects and data. You are signed out right away and the deletion happens ${status ? `${status.deletionDelayDays} days` : "two weeks"} later.`}
      >
        <Btn
          variant="danger"
          size="sm"
          disabled={!status}
          onClick={() => setOpen(true)}
        >
          Eliminar cuenta
        </Btn>
      </Row>

      {open && status ? (
        status.blockers.length > 0 ? (
          <BlockedDialog status={status} onClose={() => setOpen(false)} />
        ) : !status.signedInRecently ? (
          <ConfirmAction
            tone="default"
            title="Vuelve a iniciar sesión para continuar"
            confirmLabel="Cerrar sesión"
            onClose={() => setOpen(false)}
            onConfirm={() => signOutAndRedirect()}
          >
            Por seguridad, cierra sesión y vuelve a iniciarla antes de eliminar
            account.
          </ConfirmAction>
        ) : (
          <DeleteAccountDialog status={status} onClose={() => setOpen(false)} />
        )
      ) : null}
    </Section>
  );
}

function BlockedDialog({
  status,
  onClose,
}: {
  status: Status;
  onClose: () => void;
}) {
  return (
    <GlassDialog
      title="Aún no puedes eliminar tu cuenta"
      onClose={onClose}
      description={
        <ul>
          {status.blockers.map((blocker) => (
            <li key={blocker.organizationName}>{blockerText(blocker)}</li>
          ))}
        </ul>
      }
    >
      <div className="o-dialog-actions">
        <Btn onClick={onClose}>Cerrar</Btn>
      </div>
    </GlassDialog>
  );
}

function DeleteAccountDialog({
  status,
  onClose,
}: {
  status: Status;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const email = session?.user.email ?? "";

  const mutation = useMutation({
    mutationFn: (confirmEmail: string) =>
      requestAccountDeletion({ data: { confirmEmail } }),
    onSuccess: ({ deleteAfter }) => {
      toast.success(
        `Tu cuenta se eliminará el ${formatDeletionDate(deleteAfter)}.`,
      );
      signOutAndRedirect();
    },
    onError: (error) => {
      toast.error(deletionErrorMessage(error));
      // A blocker or an expired sign-in found by the server: reopening the
      // dialog shows the explanation.
      void queryClient.invalidateQueries({
        queryKey: ["accountDeletionStatus"],
      });
      onClose();
    },
  });

  return (
    <ConfirmAction
      title="¿Eliminar tu cuenta?"
      confirmLabel="Eliminar cuenta"
      pending={mutation.isPending}
      typeToConfirm={email}
      typeLabel="Type your email to confirm"
      onClose={onClose}
      onConfirm={(typed) => mutation.mutate(typed)}
      extra={
        status.billingToStop.length > 0 ? (
          <Note tone="warn">
            <p>
              <b>Deleting your account stops billing.</b>
            </p>
            <ul className="o-ws-bullets">
              {status.billingToStop.map((charge) => (
                <li key={charge.organizationName}>{billingText(charge)}</li>
              ))}
            </ul>
            <p>
              A canceled plan doesn&apos;t renew, and you keep its credits until
              la fecha de eliminación.
            </p>
          </Note>
        ) : null
      }
    >
      You&apos;ll be signed out now, and any paid plan and auto-reload on the
      workspaces deleted with your account are canceled. This can&apos;t be
      undone after the deletion date.
    </ConfirmAction>
  );
}
