import { useIsMutating, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowClockwiseIcon,
  ShieldWarningIcon,
  ShieldCheckIcon,
} from "@phosphor-icons/react";
import {
  CrawlerAccessForm,
  CrawlerAccessSetupHint,
  useCrawlerAccessNeedsSetup,
  crawlerCredentialsQueryKey,
  saveCrawlerCredentialMutationKey,
} from "@/client/features/crawler-access/CrawlerAccessForm";
import { Spinner } from "@/client/components/optic";
import type { AuditResultsData } from "@/client/features/audit/results/types";
import { useRerunAudit } from "@/client/features/audit/results/useRerunAudit";
import { extractHostname } from "@/client/features/audit/shared";
import { Notice } from "@/client/features/audit/display";
import { listCrawlerCredentials } from "@/serverFunctions/crawlerAccess";
import {
  SHOPIFY_CRAWLER_ACCESS_DOC_URL,
  isCrawlerAccessExpired,
} from "@/shared/crawler-access";

/**
 * Shown instead of the generic bot-protection notice when a Shopify
 * storefront blocked the crawl without rate limiting it (429s get
 * ShopifyRateLimitAlert). Shopify's own fix is a crawler-access signature the
 * merchant creates in admin, so the report asks for it first.
 *
 * The setup steps only show while the domain has no usable signature. Once
 * one is saved they collapse to a single line with the re-run button. Where
 * CRAWLER_ACCESS_SECRET is optional (Every App and self-hosts), the notice
 * says to set it first when it isn't: a signature created too early only runs
 * down its expiry.
 */
export function ShopifyCrawlWarning({
  projectId,
  audit,
}: {
  projectId: string;
  audit: AuditResultsData["audit"];
}) {
  const host = extractHostname(audit.startUrl);
  const usedCredentialId = audit.config.crawlerCredentialId;

  const credentialsQuery = useQuery({
    queryKey: crawlerCredentialsQueryKey,
    queryFn: () => listCrawlerCredentials(),
  });
  const canStoreCrawlerAccess = !useCrawlerAccessNeedsSetup(projectId);
  // A recorded credential id names the signature this crawl used, whatever
  // else is stored for the host on another project. If that one has expired
  // since (possibly mid-crawl), expiry is the explanation. Without a recorded
  // id, an expired row for the host is why the crawl went out unsigned.
  const expiredCredential = credentialsQuery.data?.find(
    (credential) =>
      (usedCredentialId
        ? credential.id === usedCredentialId
        : credential.host === host) &&
      isCrawlerAccessExpired(credential.expiresAt),
  );
  // Several projects can hold a live signature for this host; the one this
  // crawl used decides whether the crawl was signed.
  const liveCredentials = (credentialsQuery.data ?? []).filter(
    (credential) =>
      credential.host === host && !isCrawlerAccessExpired(credential.expiresAt),
  );
  const liveCredential =
    liveCredentials.find((credential) => credential.id === usedCredentialId) ??
    liveCredentials[0];
  // A re-run started mid-save would resolve the old signature, or none.
  const isSaving =
    useIsMutating({ mutationKey: saveCrawlerCredentialMutationKey }) > 0;

  const rerunMutation = useRerunAudit({
    projectId,
    audit,
    renderJavaScript: audit.config.renderJavaScript === true,
  });

  const rerunButton = (
    <button
      type="button"
      className="o-btn o-btn-secondary o-sm"
      disabled={rerunMutation.isPending || isSaving}
      onClick={() => rerunMutation.mutate()}
    >
      {rerunMutation.isPending ? (
        <Spinner size="xs" />
      ) : (
        <ArrowClockwiseIcon aria-hidden />
      )}
      Volver a lanzar
    </button>
  );

  // Until the list loads we can't tell which state applies; don't flash the
  // setup steps at someone who already has a signature.
  if (credentialsQuery.isPending) return null;

  if (liveCredential) {
    const signedAndStillLimited = liveCredential.id === usedCredentialId;
    return signedAndStillLimited ? (
      <Notice
        icon={<ShieldWarningIcon />}
        title="Shopify ha limitado este rastreo pese a tu firma"
        actions={rerunButton}
      >
        Para comprobar que se creó para <code>{host}</code>, vuelve a pegarla en{" "}
        <Link
          className="o-link"
          to="/p/$projectId/settings/integrations"
          params={{ projectId }}
        >
          Ajustes del proyecto
        </Link>
        . Si es así, Shopify sigue limitando esta tienda: vuelve a lanzar la
        auditoría más tarde o con menos páginas.
      </Notice>
    ) : (
      <Notice
        tone="ok"
        icon={<ShieldCheckIcon />}
        title={
          <>
            El acceso del rastreador está guardado para <code>{host}</code>
          </>
        }
        actions={rerunButton}
      >
        Vuelve a lanzar la auditoría para rastrear con él.
      </Notice>
    );
  }

  const setupHint = canStoreCrawlerAccess ? null : (
    <p>
      No se puede guardar una firma aquí hasta que se configure el acceso del
      rastreador. <CrawlerAccessSetupHint />
    </p>
  );

  return (
    <Notice
      icon={<ShieldWarningIcon />}
      title={
        expiredCredential?.expiresAt
          ? "Tu firma de Shopify para esta tienda ha caducado"
          : "Shopify ha limitado este rastreo"
      }
      actions={
        <>
          {rerunButton}
          <a
            className="o-btn o-btn-quiet o-sm"
            href={SHOPIFY_CRAWLER_ACCESS_DOC_URL}
            target="_blank"
            rel="noreferrer"
          >
            Guía de acceso de rastreadores de Shopify
          </a>
        </>
      }
    >
      {expiredCredential?.expiresAt ? (
        <p>
          Caducó el{" "}
          {new Date(expiredCredential.expiresAt).toLocaleDateString("es-ES")},
          así que las solicitudes posteriores se enviaron sin firma y Shopify
          las limitó.
          {canStoreCrawlerAccess
            ? " Las firmas no se pueden renovar: crea una nueva en el admin de Shopify y pégala abajo para sustituir los valores guardados."
            : null}
        </p>
      ) : (
        <p>
          Shopify limita la frecuencia de los rastreadores que no ha autorizado,
          así que faltan partes de este informe.
          {canStoreCrawlerAccess
            ? " Si esta tienda es tuya, autorizar a OpenSEO lleva más o menos un minuto."
            : null}
        </p>
      )}
      {setupHint}
      {canStoreCrawlerAccess ? (
        <>
          <ol className="o-steps-list">
            <li>
              En el admin de Shopify, ve a Online Store → Preferences → Crawler
              access y haz clic en Create signature.
            </li>
            <li>
              Elige el dominio <code>{host}</code> y una caducidad (hasta 3
              meses).
            </li>
            <li>Pega los dos valores abajo.</li>
          </ol>
          <div className="o-crawler-form">
            {/* Keyed by host: the report stays mounted when the audit changes. */}
            <CrawlerAccessForm
              key={host}
              projectId={projectId}
              initialHost={host}
              lockHost
            />
          </div>
        </>
      ) : null}
    </Notice>
  );
}
