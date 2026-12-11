import type { ReactNode } from "react";
import {
  FileCodeIcon,
  ShieldWarningIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { fmtInt } from "@/client/components/optic";
import type { AuditResultsData } from "@/client/features/audit/results/types";
import { ShopifyCrawlWarning } from "@/client/features/audit/results/ShopifyCrawlWarning";
import { ShopifyRateLimitAlert } from "@/client/features/audit/results/ShopifyRateLimitAlert";
import { BotProtectionAdvice } from "@/client/features/audit/shared";
import { Notice } from "@/client/features/audit/display";
import { SUPPORT_EMAIL } from "@/client/lib/support";
import { AuditStatus } from "@/shared/audit-status";

/* ═══════════════ Notices ═══════════════ */

export function Notices({
  projectId,
  data,
  stoppedEarly,
}: {
  projectId: string;
  data: AuditResultsData;
  stoppedEarly: boolean;
}) {
  const { audit, issueGroups } = data;
  const blockedCount = data.fetchClassCounts.blocked;
  const rateLimitedCount = data.fetchClassCounts.rate_limited;
  const unreadCount = data.fetchClassCounts.error;
  const rendered = audit.config.renderJavaScript === true;
  const crawlStopped = issueGroups.some(
    (group) => group.issueType === "crawl-rate-limited",
  );
  const hasShells = issueGroups.some(
    (group) => group.issueType === "javascript-rendering-suspected",
  );
  // Shopify stores get their own notices instead of the generic advice.
  const isShopify = audit.config.sitePlatform === "shopify";
  const shopifyRateLimited = isShopify && rateLimitedCount > 0;
  const shopifyBlocked = isShopify && !shopifyRateLimited && blockedCount > 0;
  const shopifyNotice = shopifyRateLimited || shopifyBlocked;

  const rows: ReactNode[] = [];
  if (stoppedEarly) {
    rows.push(
      <Notice
        key="stopped"
        tone="bad"
        icon={<WarningIcon />}
        title={`Esta auditoría se detuvo antes de tiempo, tras ${fmtInt(data.pageCount)} ${data.pageCount === 1 ? "página" : "páginas"}`}
      >
        Los resultados incluyen todo lo que rastreó antes de detenerse. Vuelve a
        lanzarla o escribe a{" "}
        <a className="o-link" href={`mailto:${SUPPORT_EMAIL}`}>
          {SUPPORT_EMAIL}
        </a>{" "}
        si sigue pasando.
      </Notice>,
    );
  }
  if (shopifyRateLimited) {
    rows.push(
      <ShopifyRateLimitAlert
        key="shopify-429"
        projectId={projectId}
        audit={audit}
        rateLimitedCount={rateLimitedCount}
      />,
    );
  }
  if (shopifyBlocked) {
    rows.push(
      <ShopifyCrawlWarning key="shopify" projectId={projectId} audit={audit} />,
    );
  }
  if (!shopifyNotice && blockedCount > 0) {
    rows.push(
      <Notice
        key="blocked"
        icon={<ShieldWarningIcon />}
        title={
          audit.status === AuditStatus.Refused && rateLimitedCount === 0
            ? "La protección antibots de este sitio ha bloqueado nuestro rastreador"
            : `La protección antibots ha bloqueado nuestro rastreador en ${fmtInt(blockedCount)} ${blockedCount === 1 ? "página" : "páginas"}`
        }
      >
        <BotProtectionAdvice projectId={projectId} rendered={rendered} />
      </Notice>,
    );
  }
  if (!shopifyNotice && (rateLimitedCount > 0 || crawlStopped)) {
    rows.push(
      <Notice
        key="rate"
        icon={<ShieldWarningIcon />}
        title={
          crawlStopped
            ? "El rastreo se detuvo antes de tiempo por el límite de frecuencia del sitio"
            : `El sitio nos ha limitado por frecuencia en ${fmtInt(rateLimitedCount)} ${rateLimitedCount === 1 ? "página" : "páginas"}`
        }
      >
        {crawlStopped
          ? "El sitio siguió rechazando páginas, así que algunas URLs se quedaron sin visitar y este informe está incompleto. "
          : "No se han podido auditar las páginas que devolvieron 429 Too Many Requests. "}
        Vuelve a lanzarla cuando se restablezca el límite o pide al propietario
        del sitio que permita el{" "}
        <a
          className="o-link"
          href="https://openseo.so/docs/crawler"
          target="_blank"
          rel="noreferrer"
        >
          rastreador web OpenSEO-Audit
        </a>
        .
      </Notice>,
    );
  }
  if (hasShells) {
    rows.push(
      <Notice
        key="shells"
        icon={<FileCodeIcon />}
        title="Puede que algunas páginas necesiten JavaScript para mostrar su contenido"
      >
        {rendered
          ? "Seguían cargando después del renderizado, así que no hemos podido comprobarlas."
          : "Activa Renderizar JavaScript y vuelve a lanzar la auditoría para comprobarlas."}
      </Notice>,
    );
  }
  if (rendered && unreadCount > 0) {
    rows.push(
      <Notice
        key="unread"
        icon={<FileCodeIcon />}
        title={`No hemos podido leer ${fmtInt(unreadCount)} ${unreadCount === 1 ? "página" : "páginas"}`}
      >
        Para verlas, abre Páginas y filtra Resultado del rastreo por Fallida.
      </Notice>,
    );
  }
  if (rows.length === 0) return null;
  return (
    <section
      className="o-panel o-thick o-cast o-notices"
      aria-label="Notas sobre este informe"
    >
      {rows}
    </section>
  );
}
