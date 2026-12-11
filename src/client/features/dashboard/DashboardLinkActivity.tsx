import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { WarningIcon, LinkIcon } from "@phosphor-icons/react";
import { fmtInt } from "@/client/components/optic";
import { getErrorCode } from "@/client/lib/error-messages";
import { GetCreditsButton } from "@/client/features/billing/InsufficientCreditsError";
import { getDashboardLinkActivity } from "@/serverFunctions/dashboard";
import {
  DashPanel,
  ExternalPage,
  Freshness,
  Ghost,
  InfoTip,
  PanelError,
  PanelLink,
} from "./parts";

/**
 * Sites that started linking to the project's website this week, newest
 * sites first; individual new links when no new site turned up.
 */
export function DashboardLinkActivity({
  projectId,
  domain,
}: {
  projectId: string;
  domain: string;
}) {
  const query = useQuery({
    queryKey: ["dashboardLinkActivity", projectId, domain],
    queryFn: () => getDashboardLinkActivity({ data: { projectId } }),
    staleTime: 86400_000,
    retry: false,
  });
  const data = query.data;
  const outOfCredits = getErrorCode(query.error) === "INSUFFICIENT_CREDITS";
  // The backlink index rejected the request: most often a website it doesn't
  // cover, but the same code also comes back for a request it couldn't read,
  // so the message still offers a retry.
  const unknownSite = getErrorCode(query.error) === "VALIDATION_ERROR";

  return (
    <DashPanel
      id="links"
      title="Enlaces entrantes nuevos"
      icon={<LinkIcon className="o-dash-src-ic" aria-hidden />}
      meta={
        <>
          Encontrados la última semana
          <InfoTip label="Sobre los enlaces nuevos">
            <p>Primero mostramos los sitios que te enlazan por primera vez.</p>
            <p>Un enlace puede ser anterior a la fecha en que se encontró.</p>
          </InfoTip>
        </>
      }
      action={
        <PanelLink
          to="/p/$projectId"
          params={{ projectId }}
          search={{ tab: "backlinks" }}
          aria-label="Ver todos los enlaces entrantes nuevos"
        >
          Todos los enlaces entrantes
        </PanelLink>
      }
    >
      {query.isError ? (
        outOfCredits ? (
          <div className="o-msg o-compact o-dash-fill" role="alert">
            <span className="o-ic o-warn">
              <WarningIcon aria-hidden />
            </span>
            <h3>Te has quedado sin créditos</h3>
            <p>
              Los enlaces nuevos se comprueban una vez al día y consumen pocos
              créditos.
            </p>
            <div className="o-actions">
              <GetCreditsButton />
            </div>
          </div>
        ) : unknownSite ? (
          <div className="o-msg o-compact o-dash-fill">
            <span className="o-ic">
              <LinkIcon aria-hidden />
            </span>
            <h3>No hay datos de enlaces entrantes de {domain}</h3>
            <p>
              El índice de enlaces solo cubre sitios web públicos. Revisa la
              dirección en los ajustes del proyecto.
            </p>
            <div className="o-actions">
              <button
                type="button"
                className="o-btn o-btn-secondary o-sm"
                disabled={query.isFetching}
                onClick={() => void query.refetch()}
              >
                Reintentar
              </button>
              <Link
                to="/p/$projectId/settings"
                params={{ projectId }}
                className="o-btn o-btn-quiet o-sm"
              >
                Ajustes del proyecto
              </Link>
            </div>
          </div>
        ) : (
          <PanelError
            title="No se han podido cargar los enlaces nuevos"
            error={query.error}
            icon={WarningIcon}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        )
      ) : !data ? (
        <div className="o-dash-body" aria-hidden>
          <ul className="o-dash-list">
            {[58, 44, 66, 50, 38].map((width, index) => (
              <li key={index}>
                <Ghost width={`${width}%`} />
                <Ghost width={28} className="o-dash-n" />
              </li>
            ))}
          </ul>
        </div>
      ) : data.value.length ? (
        <div className="o-dash-body">
          <div className="o-dash-list-head" aria-hidden>
            <span>Dominio de referencia</span>
            <span>Enlaces entrantes</span>
          </div>
          <ul className="o-dash-list">
            {data.value.slice(0, 5).map((row, index) => (
              <li key={row.domain ?? index}>
                <span className="o-dash-kw">
                  <ExternalPage
                    url={row.domain ? `https://${row.domain}` : null}
                    label={row.domain}
                  />
                </span>
                <span className="o-tnum o-dash-n">
                  {row.backlinks == null ? "–" : fmtInt(row.backlinks)}
                </span>
              </li>
            ))}
          </ul>
          <Freshness {...data} />
        </div>
      ) : data.links.length ? (
        <div className="o-dash-body">
          <div className="o-dash-list-head" aria-hidden>
            <span>Página de referencia</span>
            <span>Texto ancla</span>
          </div>
          <ul className="o-dash-list o-dash-pairs">
            {data.links.slice(0, 5).map((row, index) => (
              <li key={`${row.urlFrom}:${index}`}>
                <span className="o-dash-kw">
                  <ExternalPage url={row.urlFrom} label={row.domainFrom} />
                </span>
                <span className="o-dash-anchor" title={row.anchor ?? undefined}>
                  {row.anchor || "–"}
                </span>
              </li>
            ))}
          </ul>
          <Freshness {...data} />
        </div>
      ) : (
        <div className="o-msg o-compact o-dash-fill">
          <span className="o-ic">
            <LinkIcon aria-hidden />
          </span>
          <h3>No hay enlaces nuevos esta semana</h3>
          <p>Explora los sitios que ya te enlazan.</p>
          <div className="o-actions">
            <Link
              to="/p/$projectId"
              params={{ projectId }}
              search={{ tab: "backlinks" }}
              className="o-btn o-btn-secondary o-sm"
            >
              Ver enlaces entrantes
            </Link>
          </div>
          <Freshness {...data} />
        </div>
      )}
    </DashPanel>
  );
}
