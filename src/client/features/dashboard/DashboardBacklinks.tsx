import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { WarningIcon } from "@phosphor-icons/react";
import { Favicon, fmtInt, Seg } from "@/client/components/optic";
import { getErrorCode } from "@/client/lib/error-messages";
import { GetCreditsButton } from "@/client/features/billing/InsufficientCreditsError";
import { getDashboardBacklinks } from "@/serverFunctions/dashboard";
import {
  ExternalPage,
  formatSeenDay,
  Freshness,
  PanelError,
  pathOf,
} from "./parts";
import { SiteTable, type TableColumn, type TableFilter } from "./SiteTable";

const KINDS = [
  { value: "new", label: "Nuevos esta semana" },
  { value: "lost", label: "Enlaces perdidos" },
  { value: "all", label: "Enlaces activos" },
] as const;
type Kind = (typeof KINDS)[number]["value"];

const DESCRIPTIONS: Record<Kind, string> = {
  new: "Enlaces a tu sitio web encontrados en la última semana. Un enlace puede ser anterior a la fecha en que se encontró.",
  lost: "Enlaces que se encontraron antes pero ya no están. La última comprobación indica cuándo revisamos el enlace por última vez, no cuándo desapareció.",
  all: "Enlaces encontrados recientemente que siguen apuntando a tu sitio web.",
};

type Backlink = Awaited<
  ReturnType<typeof getDashboardBacklinks>
>["value"][number];

const RANK_STOPS = [0, 50, 100, 200, 300, 400, 500, 600, 800, 1000];
const SPAM_STOPS = [0, 10, 20, 30, 40, 50, 60, 80, 100];

/** Links to the website: new this week, lost, and still active. */
export function DashboardBacklinks({
  projectId,
  domain,
}: {
  projectId: string;
  domain: string;
}) {
  const [kind, setKind] = useState<Kind>("new");
  const query = useQuery({
    queryKey: ["dashboardBacklinks", projectId, domain, kind],
    queryFn: () => getDashboardBacklinks({ data: { projectId, kind } }),
    staleTime: 86400_000,
    retry: false,
  });
  const outOfCredits = getErrorCode(query.error) === "INSUFFICIENT_CREDITS";
  const dateLabel =
    kind === "lost" ? "Última comprobación" : "Primera detección";
  const dateOf = (row: Backlink) =>
    (kind === "lost" ? row.lastSeen : row.firstSeen) ?? null;

  const columns: TableColumn<Backlink>[] = [
    {
      id: "urlFrom",
      header: "Página de referencia",
      width: "minmax(160px, 1.2fr)",
      cell: (row) => (
        <span className="o-kw">
          <Favicon domain={row.domainFrom ?? row.urlFrom ?? ""} />
          <ExternalPage url={row.urlFrom} label={row.domainFrom} />
        </span>
      ),
      sortValue: (row) => row.domainFrom ?? row.urlFrom ?? "",
    },
    {
      id: "anchor",
      header: "Texto ancla",
      width: "minmax(120px, 1fr)",
      hideBelow: 640,
      cell: (row) =>
        row.anchor ? (
          <span className="o-dash-anchor" title={row.anchor}>
            {row.anchor}
          </span>
        ) : (
          <span className="o-nil">–</span>
        ),
    },
    {
      id: "urlTo",
      header: "Página de destino",
      width: "minmax(140px, 1fr)",
      hideBelow: 820,
      cell: (row) => <ExternalPage url={row.urlTo} label={pathOf(row.urlTo)} />,
    },
    {
      id: "follow",
      header: "Tipo de enlace",
      width: "96px",
      hideBelow: 960,
      cell: (row) =>
        row.isDofollow == null ? (
          <span className="o-nil">–</span>
        ) : row.isDofollow ? (
          "Follow"
        ) : (
          <span className="o-dash-quiet-cell">Nofollow</span>
        ),
    },
    {
      id: "domainFromRank",
      header: "Rango del dominio",
      width: "112px",
      align: "end",
      hideBelow: 520,
      help: "Fuerza del sitio que enlaza, de 0 a 1.000.",
      cell: (row) => fmtInt(row.domainFromRank),
      sortValue: (row) => row.domainFromRank,
    },
    {
      id: "spamScore",
      header: "Puntuación de spam",
      width: "104px",
      align: "end",
      hideBelow: 760,
      help: "Probabilidad de que el enlace sea spam, de 0 a 100.",
      cell: (row) => fmtInt(row.spamScore),
      sortValue: (row) => row.spamScore,
    },
    {
      id: "date",
      header: dateLabel,
      width: "116px",
      align: "end",
      cell: (row) => {
        const date = dateOf(row);
        return date ? (
          <span title={date.slice(0, 10)}>{formatSeenDay(date)}</span>
        ) : (
          <span className="o-nil">–</span>
        );
      },
      sortValue: (row) => dateOf(row) ?? "",
    },
  ];
  const filters: TableFilter<Backlink>[] = [
    {
      id: "urlFrom",
      label: "Página de referencia",
      kind: "text",
      get: (row) => `${row.domainFrom ?? ""} ${row.urlFrom ?? ""}`,
      placeholder: "blog, noticias",
    },
    {
      id: "anchor",
      label: "Texto ancla",
      kind: "text",
      get: (row) => row.anchor ?? "",
      placeholder: "nombre de marca",
    },
    {
      id: "urlTo",
      label: "Página de destino",
      kind: "text",
      get: (row) => row.urlTo ?? "",
      placeholder: "/pricing",
    },
    {
      id: "domainFromRank",
      label: "Rango del dominio",
      kind: "range",
      get: (row) => row.domainFromRank,
      stops: RANK_STOPS,
      format: (n) => fmtInt(n),
      presets: [
        { label: "100+", min: "100", max: "" },
        { label: "300+", min: "300", max: "" },
      ],
    },
    {
      id: "spamScore",
      label: "Puntuación de spam",
      kind: "range",
      get: (row) => row.spamScore,
      stops: SPAM_STOPS,
      format: (n) => String(n),
      presets: [
        { label: "Menos de 30", min: "", max: "29" },
        { label: "30+", min: "30", max: "" },
      ],
    },
    {
      id: "follow",
      label: "Tipo de enlace",
      kind: "choice",
      get: (row) =>
        row.isDofollow == null ? "" : row.isDofollow ? "follow" : "nofollow",
      options: [
        { value: "follow", label: "Follow" },
        { value: "nofollow", label: "Nofollow" },
      ],
    },
  ];

  return (
    <SiteTable
      label="Enlaces entrantes"
      noun={{ one: "enlace", many: "enlaces" }}
      resetKey={kind}
      views={
        <Seg
          size="sm"
          label="Lista de enlaces entrantes"
          value={kind}
          onChange={setKind}
          options={[...KINDS]}
        />
      }
      description={
        <>
          {DESCRIPTIONS[kind]}
          {query.data ? <Freshness {...query.data} /> : null}
        </>
      }
      rows={query.data?.value ?? []}
      columns={columns}
      getRowId={(row) =>
        `${row.urlFrom ?? ""}\u0000${row.urlTo ?? ""}\u0000${row.anchor ?? ""}`
      }
      filters={filters}
      initialSort={{ field: "date", dir: "desc" }}
      isLoading={query.isPending}
      error={
        query.isError ? (
          outOfCredits ? (
            <div className="o-msg o-msg-divider" role="alert">
              <span className="o-ic o-warn">
                <WarningIcon aria-hidden />
              </span>
              <h3>Te has quedado sin créditos</h3>
              <p>
                Las listas de enlaces entrantes se actualizan una vez al día y
                consumen créditos.
              </p>
              <div className="o-actions">
                <GetCreditsButton />
              </div>
            </div>
          ) : (
            <PanelError
              title="No se han podido cargar los enlaces entrantes"
              error={query.error}
              icon={WarningIcon}
              retrying={query.isFetching}
              onRetry={() => void query.refetch()}
            />
          )
        ) : null
      }
      empty={{
        title:
          kind === "new"
            ? "No hay enlaces entrantes nuevos esta semana"
            : kind === "lost"
              ? "No se han encontrado enlaces entrantes perdidos"
              : "Aún no se han encontrado enlaces entrantes activos",
      }}
    />
  );
}
