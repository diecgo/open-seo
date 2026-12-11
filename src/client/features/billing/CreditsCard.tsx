import { WarningCircleIcon, WarningIcon } from "@phosphor-icons/react";
import { Panel } from "@/client/components/optic";
import { BASE_PLAN_OFFER } from "@/client/features/billing/plan-offers";
import { useCreditBalance } from "@/client/features/billing/useCreditBalance";

/** What is left to spend: the total first, then the monthly credits against
 *  the plan's allowance and the top-up credits. */
export function CreditsCard() {
  const {
    accountQuery,
    isFreePlan,
    monthlyRemaining,
    topUpRemaining,
    totalRemaining,
    isOutOfCredits,
    isLowCredits,
    refillDate,
  } = useCreditBalance();
  const monthlyCreditsUsd = accountQuery.data?.monthlyCreditsUsd ?? 0;

  return (
    <Panel className="o-ws-sum" labelledBy="billing-credits-title">
      <h2 className="o-ws-sum-label" id="billing-credits-title">
        Credits
      </h2>
      <p className="o-ws-sum-value">
        <span className="o-tnum">${totalRemaining.toFixed(2)}</span>
        <small>remaining</small>
      </p>
      {isOutOfCredits ? (
        <p className="o-ws-sum-alert" data-tone="bad">
          <WarningCircleIcon aria-hidden />
          {isFreePlan
            ? "Has gastado tus créditos gratuitos. Mejora tu plan para continuar."
            : `You’ve used this month’s credits. Buy more below to keep going${
                refillDate
                  ? `o espera a que se recarguen el ${refillDate}`
                  : ""
              }.`}
        </p>
      ) : isLowCredits ? (
        <p className="o-ws-sum-alert" data-tone="warn">
          <WarningIcon aria-hidden />
          <span>
            You&rsquo;re running low on credits.{" "}
            {isFreePlan
              ? `Mejora tu plan para tener $${BASE_PLAN_OFFER.monthlyCreditsUsd} al mes.`
              : "Compra más créditos abajo."}
          </span>
        </p>
      ) : isFreePlan ? (
        <p className="o-ws-sum-line">Your free credits don&rsquo;t refill.</p>
      ) : null}

      {isFreePlan ? null : (
        <dl className="o-ws-balances">
          <div>
            <dt>Mensuales</dt>
            <dd className="o-tnum">
              ${monthlyRemaining.toFixed(2)}
              {monthlyCreditsUsd > 0 ? (
                <span> of ${monthlyCreditsUsd.toFixed(2)}</span>
              ) : null}
            </dd>
          </div>
          {monthlyCreditsUsd > 0 ? (
            <div
              className="o-ws-meter"
              role="meter"
              aria-label="Créditos mensuales restantes"
              aria-valuemin={0}
              aria-valuemax={100}
              // Credits carried over from an upgrade can top the allowance.
              aria-valuenow={Math.round(
                Math.min(monthlyRemaining / monthlyCreditsUsd, 1) * 100,
              )}
            >
              <i
                style={{
                  width: `${Math.min(monthlyRemaining / monthlyCreditsUsd, 1) * 100}%`,
                }}
              />
            </div>
          ) : null}
          {refillDate ? (
            <p className="o-ws-sum-note">Refills {refillDate}</p>
          ) : null}
          <div>
            <dt>Recargas</dt>
            <dd className="o-tnum">${topUpRemaining.toFixed(2)}</dd>
          </div>
        </dl>
      )}
    </Panel>
  );
}
