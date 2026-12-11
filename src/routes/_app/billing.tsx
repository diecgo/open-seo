import {
  Link,
  createFileRoute,
  notFound,
  useNavigate,
} from "@tanstack/react-router";
import { z } from "zod";
import { useState } from "react";
import { Btn, btnClass, Panel } from "@/client/components/optic";
import {
  LoadError,
  Note,
  Section,
  WorkspacePage,
} from "@/client/features/settings/optic/layout";
import { queryClient } from "@/client/tanstack-db";
import { isHostedClientAuthMode } from "@/lib/auth-mode";
import {
  useCanManageBilling,
  useIsLimitedToPickedProjects,
} from "@/client/features/team/organizationQueries";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import { prefetchBillingAccount } from "@/client/features/billing/billingAccountQuery";
import { AutoReloadSettings } from "@/client/features/billing/AutoReloadSettings";
import { BillingRow } from "@/client/features/billing/BillingRow";
import { ChangePlanButton } from "@/client/features/billing/PlanChange";
import { BillingTabs } from "@/client/features/billing/BillingTabs";
import { CreditsCard } from "@/client/features/billing/CreditsCard";
import { parseTopUpAmount } from "@/client/features/billing/HostedBillingContentUtils";
import { billingUsageQueryOptions } from "@/client/features/billing/useBillingUsage";
import { useCreditBalance } from "@/client/features/billing/useCreditBalance";
import {
  createBillingPortalSession,
  createTopUpCheckout,
} from "@/serverFunctions/billing";
import {
  BILLING_ROUTE,
  BILLING_TABS,
  SUBSCRIBE_ROUTE,
  TOP_UP_MAX_USD,
  TOP_UP_MIN_USD,
} from "@/shared/billing";
import { pageHead } from "@/client/lib/pageHead";

export const Route = createFileRoute("/_app/billing")({
  head: () => pageHead("Facturación"),
  validateSearch: z.object({
    tab: z
      .enum(BILLING_TABS.map((item) => item.value))
      .optional()
      .catch(undefined),
  }),
  // The loader fills the module-scoped query client, so keep it out of server
  // requests: one worker isolate must not cache another account's billing.
  ssr: false,
  beforeLoad: () => {
    if (!isHostedClientAuthMode()) {
      throw notFound();
    }
  },
  // Start both reads on link intent and on a full load alongside the session
  // check, without holding up navigation.
  loader: () => {
    prefetchBillingAccount();
    void queryClient.prefetchQuery(billingUsageQueryOptions());
  },
  component: BillingPage,
});

type BillingAction = "plan" | "topUp";

function BillingPage() {
  const { tab } = Route.useSearch();
  const navigate = useNavigate();
  const [topUpAmount, setTopUpAmount] = useState("20");
  const [buyingCredits, setBuyingCredits] = useState(false);
  const [pendingAction, setPendingAction] = useState<BillingAction | null>(
    null,
  );
  const [error, setError] = useState<{
    action: BillingAction;
    message: string;
  } | null>(null);

  const { accountQuery, isFreePlan, autoReloadState } = useCreditBalance();
  const account = accountQuery.data;
  // The budget counts bought credits too, so a purchase now would sit
  // unspent until it is raised; the notice below the button says so.
  const budgetSpent = autoReloadState === "budget_spent";

  // Subscription changes are owner-only; other members see balances but are
  // pointed at the owner instead of checkout (the server enforces this too).
  const canManageBilling = useCanManageBilling();
  const isLimitedToPickedProjects = useIsLimitedToPickedProjects();

  const { isValid: isValidTopUp, parsed: parsedTopUpAmount } =
    parseTopUpAmount(topUpAmount);
  const showTopUpError = topUpAmount.trim() !== "" && !isValidTopUp;

  // Each action ends by sending the browser to Stripe, so the button stays
  // pending unless it fails.
  async function runAction(
    action: BillingAction,
    callback: () => Promise<void>,
    fallbackMessage: string,
  ) {
    setError(null);
    setPendingAction(action);
    try {
      await callback();
    } catch (err) {
      setError({
        action,
        message: getStandardErrorMessage(err, fallbackMessage),
      });
      setPendingAction(null);
    }
  }

  async function startTopUpCheckout() {
    window.location.assign(
      await createTopUpCheckout({ data: { amountUsd: parsedTopUpAmount } }),
    );
  }

  async function openPortal() {
    window.location.assign(
      await createBillingPortalSession({ data: { returnTo: BILLING_ROUTE } }),
    );
  }

  function actionError(action: BillingAction) {
    return error?.action === action ? (
      <Note tone="bad">{error.message}</Note>
    ) : null;
  }

  return (
    <WorkspacePage
      title="Facturación"
      description="Los pagos se gestionan con Stripe."
    >
      {accountQuery.isPending ? (
        <BillingSummarySkeleton withCredits={canManageBilling} />
      ) : !account ? (
        <LoadError
          error={accountQuery.error}
          fallback="No hemos podido cargar tus datos de facturación. Inténtalo de nuevo."
          onRetry={() => void accountQuery.refetch()}
          retrying={accountQuery.isFetching}
        />
      ) : (
        <>
          {accountQuery.isError ? (
            <LoadError
              error={accountQuery.error}
              fallback="No se han podido actualizar los datos de facturación."
              onRetry={() => void accountQuery.refetch()}
              retrying={accountQuery.isFetching}
            />
          ) : null}

          {/* The two numbers that matter first: the plan and what is left. */}
          <div className="o-ws-pair">
            <Panel className="o-ws-sum" labelledBy="billing-plan-title">
              <h2 className="o-ws-sum-label" id="billing-plan-title">
                Plan
              </h2>
              <p className="o-ws-sum-value o-ws-sum-plan">
                {account.paidPlanId ? account.paidPlanName : "Plan gratuito"}
              </p>
              {account.paidPlanId ? (
                <p className="o-ws-sum-line">
                  ${account.monthlyCreditsUsd.toFixed(2)} of credits each month
                </p>
              ) : canManageBilling ? (
                <p className="o-ws-sum-line">
                  Mejora tu plan para acceder a todas las funciones y tener más
                  créditos cada mes.
                </p>
              ) : null}
              {!canManageBilling ? (
                <p className="o-ws-sum-line">
                  Solo el propietario de la organización puede cambiar el plan o
                  comprar créditos. Pídeselo si necesitas más.
                </p>
              ) : (
                <div className="o-ws-sum-actions">
                  {isFreePlan ? (
                    <Link
                      to={SUBSCRIBE_ROUTE}
                      search={{ upgrade: true }}
                      className={btnClass("primary")}
                    >
                      Mejorar plan
                    </Link>
                  ) : (
                    <>
                      <ChangePlanButton planId={account.paidPlanId} />
                      <Btn
                        pending={pendingAction === "plan"}
                        disabled={pendingAction !== null}
                        onClick={() =>
                          void runAction(
                            "plan",
                            openPortal,
                            "No hemos podido abrir el portal de facturación. Vuelve a intentarlo.",
                          )
                        }
                      >
                        {pendingAction === "plan"
                          ? "Redirigiendo a Stripe…"
                          : "Gestionar suscripción"}
                      </Btn>
                    </>
                  )}
                </div>
              )}
              {actionError("plan")}
            </Panel>
            <CreditsCard />
          </div>

          {/* Buying is owner-only and needs a paid plan; free plans see what
              one adds, so the base plan's credits aren't read as a cap. */}
          {canManageBilling ? (
            <Section title="Consigue más créditos">
              <BillingRow
                label="Créditos de recarga"
                summary={
                  isFreePlan
                    ? "¿Necesitas más que tus créditos mensuales? Con un plan de pago, compra todos los que necesites. No caducan nunca."
                    : "No caducan nunca y se usan después de tus créditos mensuales."
                }
                action={
                  isFreePlan || buyingCredits ? null : (
                    <Btn size="sm" onClick={() => setBuyingCredits(true)}>
                      Comprar créditos
                    </Btn>
                  )
                }
              >
                {!isFreePlan && buyingCredits ? (
                  <>
                    <div className="o-ws-buy">
                      <label
                        className="o-ws-money"
                        data-invalid={showTopUpError ? "" : undefined}
                      >
                        <span aria-hidden>$</span>
                        <input
                          type="number"
                          min={TOP_UP_MIN_USD}
                          max={TOP_UP_MAX_USD}
                          step={1}
                          inputMode="numeric"
                          aria-label="Importe de la recarga en USD"
                          aria-invalid={showTopUpError}
                          autoFocus
                          value={topUpAmount}
                          onChange={(e) => setTopUpAmount(e.target.value)}
                        />
                      </label>
                      <Btn
                        variant="primary"
                        pending={pendingAction === "topUp"}
                        disabled={
                          !isValidTopUp || pendingAction !== null || budgetSpent
                        }
                        onClick={() =>
                          void runAction(
                            "topUp",
                            startTopUpCheckout,
                            "No hemos podido iniciar el pago. Inténtalo de nuevo.",
                          )
                        }
                      >
                        {pendingAction === "topUp"
                          ? "Redirigiendo a Stripe…"
                          : `Comprar $${parsedTopUpAmount} en créditos`}
                      </Btn>
                      <Btn
                        variant="quiet"
                        disabled={pendingAction !== null}
                        onClick={() => {
                          setBuyingCredits(false);
                          // A failed top-up's error belongs to that attempt.
                          setError((e) => (e?.action === "topUp" ? null : e));
                        }}
                      >
                        Cancelar
                      </Btn>
                    </div>
                    {showTopUpError ? (
                      <p className="o-ws-hint o-ws-error">
                        Introduce entre ${TOP_UP_MIN_USD} y ${TOP_UP_MAX_USD}.
                      </p>
                    ) : budgetSpent ? (
                      <p className="o-ws-hint">
                        Has llegado al presupuesto mensual de recarga
                        automática. Súbelo abajo para comprar más.
                      </p>
                    ) : null}
                    {actionError("topUp")}
                  </>
                ) : null}
              </BillingRow>

              {/* The sync turns auto-reload off when a plan ends; until that
                lands, an owner who left the plan still sees it, so they can
                turn it off. */}
              {!isFreePlan || account.autoReload?.enabled ? (
                <AutoReloadSettings />
              ) : (
                <BillingRow
                  label="Recarga automática"
                  summary="Con un plan de pago, compra más automáticamente cuando te quedes sin créditos, hasta el presupuesto mensual que fijes."
                />
              )}
            </Section>
          ) : null}
        </>
      )}

      {/* Usage names every project in the organization. */}
      {!isLimitedToPickedProjects ? (
        <BillingTabs
          tab={tab ?? "usage"}
          onTabChange={(next) =>
            void navigate({
              to: BILLING_ROUTE,
              // Like other tabbed pages, Back leaves the page.
              replace: true,
              search: { tab: next === "usage" ? undefined : next },
            })
          }
          invoiceEmailsEnabled={
            canManageBilling && account ? account.invoiceEmailsEnabled : null
          }
        />
      ) : null}
    </WorkspacePage>
  );
}

/**
 * The Plan and Credits panels, and for owners the credits section, while the
 * billing account loads: the same sections and row labels, so Usage below
 * doesn't move when the account lands.
 */
function BillingSummarySkeleton({ withCredits }: { withCredits: boolean }) {
  return (
    <>
      <BillingPairSkeleton />
      {withCredits ? (
        <Section title="Consigue más créditos">
          {[
            { label: "Créditos de recarga", lines: [72, 40] },
            { label: "Recarga automática", lines: [80] },
          ].map((row) => (
            <BillingRow
              key={row.label}
              label={row.label}
              summary={row.lines.map((width) => (
                <span key={width} className="o-ws-ghost-line">
                  <span className="o-ghost" style={{ width: `${width}%` }} />
                </span>
              ))}
            />
          ))}
        </Section>
      ) : null}
    </>
  );
}

function BillingPairSkeleton() {
  return (
    <div aria-busy className="o-ws-pair">
      {[0, 1].map((index) => (
        <Panel key={index} className="o-ws-sum">
          <span className="o-ghost" style={{ width: 56 }} />
          <span
            className="o-ghost"
            style={{ width: 160, height: 20, marginTop: 16 }}
          />
          <span className="o-ghost" style={{ width: 220, marginTop: 16 }} />
        </Panel>
      ))}
    </div>
  );
}
