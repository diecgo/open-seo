import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import { useQuery } from "@tanstack/react-query";
import {
  organizationContextQueryOptions,
  useCanManageBilling,
} from "@/client/features/team/organizationQueries";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { captureClientError, captureClientEvent } from "@/client/lib/posthog";
import {
  billingAccountQueryOptions,
  prefetchBillingAccount,
} from "@/client/features/billing/billingAccountQuery";
import { createBillingPortalSession } from "@/serverFunctions/billing";
import { BILLING_ROUTE } from "@/shared/billing";
import { CheckCircleIcon } from "@phosphor-icons/react";
import {
  Btn,
  btnClass,
  Panel,
  SectionMessage,
  Spinner,
} from "@/client/components/optic";
import {
  GhostRows,
  LoadError,
  Note,
  Row,
  Section,
  WorkspacePage,
} from "@/client/features/settings/optic/layout";
import { pageHead } from "@/client/lib/pageHead";

const SUPPORT_EMAIL = "support@openseo.so";

// How long the post-portal "checking" screen polls Autumn before telling the
// user the retry is still pending, and how often it polls.
const CHECKING_TIMEOUT_MS = 30_000;
const CHECKING_POLL_MS = 1000;

// Linked from the payment-failed email. Deliberately narrower than /billing:
// one problem, one fix. The Stripe portal both saves the new card as the
// default and lets the customer pay the open invoice, so it is the only action.
export const Route = createFileRoute("/_app/billing_/fix-payment")({
  head: () => pageHead("Facturación"),
  // The loader fills the module-scoped query client, so keep it out of server
  // requests: one worker isolate must not cache another account's billing.
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { returned?: true } => ({
    returned:
      search.returned === true || search.returned === "true" ? true : undefined,
  }),
  beforeLoad: () => {
    if (!isHostedClientAuthMode()) {
      throw notFound();
    }
  },
  // Most visits are full loads from the payment-failed email: start the
  // billing read alongside the session check, not after it.
  loader: () => prefetchBillingAccount(),
  component: FixPaymentPage,
});

function FixPaymentPage() {
  const { returned } = Route.useSearch();
  const [isOpeningPortal, setIsOpeningPortal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkingTimedOut, setCheckingTimedOut] = useState(false);
  const viewCaptured = useRef(false);

  const accountQuery = useQuery({
    ...billingAccountQueryOptions(),
    // Stripe retries the invoice with the new card and Autumn relays the
    // result a few seconds later; poll until the subscription is no longer
    // past due. An interval never cancels a read in flight, unlike refetch().
    refetchInterval: (query) =>
      returned && !checkingTimedOut && query.state.data?.isPastDue
        ? CHECKING_POLL_MS
        : false,
  });
  const account = accountQuery.data;

  const canManageBilling = useCanManageBilling();
  // The hook above reports true while the role loads (a UI choice); the
  // telemetry waits for the real role.
  const roleResolved =
    useQuery(organizationContextQueryOptions()).data !== undefined;

  const isLoaded = account !== undefined;
  const isPastDue = account?.isPastDue ?? false;
  const isChecking = Boolean(returned) && isPastDue && !checkingTimedOut;

  useEffect(() => {
    if (!isChecking) return;
    const timeout = setTimeout(() => {
      setCheckingTimedOut(true);
      // The user did the right thing and we could not confirm it worked.
      // Rare enough that every occurrence is worth a look.
      captureClientError(
        new Error("Subscription still past due after billing portal return"),
        { context: "fix_payment_check_timeout" },
      );
    }, CHECKING_TIMEOUT_MS);
    return () => clearTimeout(timeout);
  }, [isChecking]);

  // Funnel: viewed -> portal_opened -> returned -> payment_fixed. Each fires
  // once per page load; `returned` is a full navigation back from Stripe.
  useEffect(() => {
    if (!isLoaded || !roleResolved || viewCaptured.current) return;
    viewCaptured.current = true;
    captureClientEvent(
      returned ? "billing:fix_payment_returned" : "billing:fix_payment_viewed",
      { past_due: isPastDue, can_manage_billing: canManageBilling },
    );
  }, [isLoaded, roleResolved, returned, isPastDue, canManageBilling]);

  useEffect(() => {
    if (returned && isLoaded && !isPastDue) {
      captureClientEvent("billing:payment_fixed");
    }
  }, [returned, isLoaded, isPastDue]);

  async function openPortal() {
    setError(null);
    setIsOpeningPortal(true);
    captureClientEvent("billing:fix_payment_portal_opened");
    try {
      window.location.assign(
        await createBillingPortalSession({
          data: { returnTo: "/billing/fix-payment?returned=true" },
        }),
      );
    } catch (err) {
      captureClientError(err, { context: "fix_payment_open_portal" });
      setError(
        getStandardErrorMessage(
          err,
          "No hemos podido abrir el portal de facturación. Vuelve a intentarlo.",
        ),
      );
      setIsOpeningPortal(false);
    }
  }

  if (accountQuery.isPending) {
    return (
      <Page title="Soluciona tu pago">
        <Section title="Pago">
          <GhostRows rows={1} label="Cargando tus datos de facturación" />
        </Section>
      </Page>
    );
  }

  // A failed refetch keeps the loaded page; only a failed first read stops.
  if (!isLoaded) {
    return (
      <Page title="Facturación no disponible">
        <LoadError
          error={accountQuery.error}
          fallback="No hemos podido cargar tus datos de facturación. Inténtalo de nuevo."
          onRetry={() => void accountQuery.refetch()}
          retrying={accountQuery.isFetching}
        />
      </Page>
    );
  }

  if (isChecking) {
    return (
      <Page
        title="Comprobando tu pago…"
        description="Stripe está reintentando el cobro con tu tarjeta actualizada. Suele tardar unos segundos."
      >
        <div className="o-ws-checking">
          <Spinner label="Esperando a Stripe" />
        </div>
      </Page>
    );
  }

  // The page keeps its name; the outcome is the message in its panel.
  if (!isPastDue) {
    return (
      <Page title="Soluciona tu pago">
        <Panel>
          <SectionMessage
            size="page"
            tone="ok"
            icon={CheckCircleIcon}
            title={returned ? "Todo listo" : "Tu facturación está al día"}
            actions={
              <Link to={BILLING_ROUTE} className={btnClass("secondary")}>
                Volver a facturación
              </Link>
            }
          >
            {returned
              ? "El pago se ha completado y tu suscripción vuelve a estar activa."
              : "No tienes nada pendiente en tu cuenta."}
          </SectionMessage>
        </Panel>
      </Page>
    );
  }

  if (!canManageBilling) {
    return (
      <Page
        title="Soluciona tu pago"
        description="Un pago de esta organización no se ha completado. Solo el propietario de la organización puede actualizar la tarjeta, así que pídele que visite esta página."
      />
    );
  }

  return (
    <Page
      title={returned ? "Sigue apareciendo como impagado" : "Soluciona tu pago"}
      description={
        returned
          ? "Tu suscripción sigue marcada como vencida. Stripe puede tardar unos minutos en reintentar el cobro. Si has añadido una tarjeta nueva pero la factura sigue abierta en el portal, puedes pagarla allí directamente."
          : "Tu último pago no se ha completado. Suele pasar porque la tarjeta ha caducado o el banco ha rechazado el cobro. Todavía no se ha desactivado nada."
      }
    >
      <Section title="Método de pago">
        <Row
          label="Tarjeta guardada"
          description="Añade una tarjeta válida en el portal de facturación. Será la predeterminada para las próximas renovaciones y podrás pagar la factura abierta en la misma pantalla."
        >
          <Btn
            variant="primary"
            pending={isOpeningPortal}
            onClick={() => void openPortal()}
          >
            {isOpeningPortal
              ? "Abriendo Stripe…"
              : "Abrir portal de facturación"}
          </Btn>
        </Row>
        {error ? (
          <div className="o-ws-row-note">
            <Note tone="bad">{error}</Note>
          </div>
        ) : null}
      </Section>
    </Page>
  );
}

function Page({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <WorkspacePage title={title} description={description}>
      {children}
      <p className="o-ws-page-foot">
        Something look wrong? Email {SUPPORT_EMAIL}.
      </p>
    </WorkspacePage>
  );
}
