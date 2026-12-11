import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AppBanner } from "@/client/layout/AppBanner";
import { billingAccountQueryOptions } from "@/client/features/billing/billingAccountQuery";
import { BASE_PLAN_OFFER } from "@/client/features/billing/plan-offers";
import { useCreditBalance } from "@/client/features/billing/useCreditBalance";
import { captureClientEvent } from "@/client/lib/posthog";
import { useCanManageBilling } from "@/client/features/team/organizationQueries";
import { BILLING_ROUTE, SUBSCRIBE_ROUTE } from "@/shared/billing";

// The banner's height when this browser last showed the app, so the slot can
// hold its place while the billing account loads instead of pushing the page
// down when it lands.
const HEIGHT_KEY = "openseo:plan-banner-height";

/** The stored height (0 when the banner was hidden), or null if never shown. */
function readHeight() {
  try {
    const stored = localStorage.getItem(HEIGHT_KEY);
    return stored === null ? null : Number(stored) || 0;
  } catch {
    return null;
  }
}

function writeHeight(height: number) {
  try {
    if (readHeight() !== height)
      localStorage.setItem(HEIGHT_KEY, String(height));
  } catch {
    // Storage blocked: the banner just lands without a reserved place.
  }
}

// Longest the page waits for the banner on a browser that has never shown it.
const HOLD_MS = 2000;

/**
 * Whether to keep the page invisible (still loading underneath) until the
 * billing account lands, on a browser that has never shown the banner: its
 * height is unknown, so painting the page first would push it down when the
 * banner arrives. After HOLD_MS the page shows anyway.
 */
export function usePlanBannerHold(enabled: boolean) {
  const accountQuery = useQuery({ ...billingAccountQueryOptions(), enabled });
  const [unknown] = useState(() => readHeight() === null);
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setExpired(true), HOLD_MS);
    return () => clearTimeout(timer);
  }, []);
  return enabled && unknown && !expired && accountQuery.isPending;
}

/** The plan and credits banner, holding its last height while it loads. */
export function FreePlanBanner() {
  const { accountQuery } = useCreditBalance();
  const loaded = Boolean(accountQuery.data);
  const ref = useRef<HTMLDivElement>(null);
  const [reserved, setReserved] = useState(0);

  // Before paint, so the reserved space is there in the first frame.
  useLayoutEffect(() => {
    if (!loaded) setReserved(readHeight() ?? 0);
  }, [loaded]);
  useLayoutEffect(() => {
    if (loaded) writeHeight(ref.current?.offsetHeight ?? 0);
  });

  if (!loaded) {
    // Only while it loads: a failed request shows no banner, as before.
    return reserved && accountQuery.isPending ? (
      <div className="shrink-0" style={{ height: reserved }} aria-hidden />
    ) : null;
  }
  return (
    <div ref={ref} className="shrink-0">
      <PlanBanner />
    </div>
  );
}

function PlanBanner() {
  const {
    accountQuery,
    isFreePlan,
    isOutOfCredits,
    isLowCredits,
    refillDate,
    autoReload,
    autoReloadState,
    isPausedByBudget,
  } = useCreditBalance();
  const canManageBilling = useCanManageBilling();
  const showsOutOfCredits = Boolean(accountQuery.data) && isOutOfCredits;

  useEffect(() => {
    if (showsOutOfCredits)
      captureClientEvent("billing:out_of_credits_shown", { surface: "banner" });
  }, [showsOutOfCredits]);

  if (!accountQuery.data) {
    return null;
  }

  // Credits may be in the balance, but the budget holds them back; buying
  // more would not help, only raising it does.
  if (isPausedByBudget && autoReload) {
    const until = refillDate ? ` hasta el ${refillDate}` : "";
    return (
      <AppBanner variant="warning">
        {canManageBilling ? (
          <>
            Has llegado a tu presupuesto mensual de recarga automática de $
            {autoReload.monthlyLimitUsd}, así que los créditos están en pausa
            {until}.{" "}
            <Link to={BILLING_ROUTE} className="o-ws-link">
              Sube tu presupuesto
            </Link>{" "}
            para seguir.
          </>
        ) : (
          <>
            Tu organización ha llegado a su presupuesto mensual de recarga
            automática, así que los créditos están en pausa{until}. Pide al
            propietario que lo suba.
          </>
        )}
      </AppBanner>
    );
  }

  // Out of credits with auto-reload on and working means Autumn is charging
  // the card right now; a "buy more" notice would have them pay twice.
  if (!isFreePlan && isOutOfCredits && autoReloadState === "on" && autoReload) {
    return (
      <AppBanner variant="info">
        You&rsquo;re out of credits. Auto-reload is adding $
        {autoReload.amountUsd} now.
      </AppBanner>
    );
  }

  // Only the owner can change the plan or buy credits, so a link would lead
  // everyone else to a page where they can't act.
  if (!canManageBilling && (isOutOfCredits || isLowCredits)) {
    return (
      <AppBanner variant={isOutOfCredits ? "destructive" : "warning"}>
        {isOutOfCredits
          ? autoReloadState === "card_failed"
            ? "Tu organización se ha quedado sin créditos y su tarjeta ha sido rechazada."
            : "Tu organización ha gastado sus créditos."
          : "A tu organización le quedan pocos créditos."}{" "}
        Pide al propietario de tu organización que{" "}
        {autoReloadState === "card_failed" ? "la actualice" : "añada más"}.
      </AppBanner>
    );
  }

  const creditsActionLink = isFreePlan ? (
    <Link to={SUBSCRIBE_ROUTE} search={{ upgrade: true }} className="o-ws-link">
      Mejora tu plan
    </Link>
  ) : (
    <Link to={BILLING_ROUTE} className="o-ws-link">
      Compra más créditos
    </Link>
  );

  if (isOutOfCredits) {
    return (
      <AppBanner variant="destructive">
        {isFreePlan ? (
          <>
            Has gastado tus créditos gratuitos. {creditsActionLink} para tener $
            {BASE_PLAN_OFFER.monthlyCreditsUsd} en créditos cada mes.
          </>
        ) : autoReloadState === "card_failed" ? (
          <>
            Te has quedado sin créditos y la recarga automática no ha podido
            cobrar en tu tarjeta.{" "}
            <Link to={BILLING_ROUTE} className="o-ws-link">
              Actualiza tu tarjeta
            </Link>{" "}
            para seguir.
          </>
        ) : autoReloadState === "failed" ? (
          <>
            Te has quedado sin créditos y la recarga automática no ha podido
            comprar más. {creditsActionLink} para seguir.
          </>
        ) : (
          <>
            Has gastado los créditos de este mes. {creditsActionLink} para
            seguir
            {refillDate ? ` o espera a que se recarguen el ${refillDate}` : ""}.
          </>
        )}
      </AppBanner>
    );
  }

  if (isLowCredits) {
    return (
      <AppBanner variant="warning">
        Te quedan pocos créditos. {creditsActionLink} para seguir usando
        OpenSEO.
      </AppBanner>
    );
  }

  if (isFreePlan) {
    return (
      <AppBanner variant="info">
        ¡Esperamos que estés disfrutando de OpenSEO!{" "}
        <Link
          to={SUBSCRIBE_ROUTE}
          search={{ upgrade: true }}
          className="o-ws-link"
        >
          Mejora tu plan cuando quieras
        </Link>{" "}
        o{" "}
        <Link to="/support" className="o-ws-link">
          escríbenos si tienes dudas
        </Link>
        .
      </AppBanner>
    );
  }

  return null;
}
