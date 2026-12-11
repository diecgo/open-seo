import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  WarningIcon,
  GridNineIcon,
  PlayIcon,
  MagnifyingGlassMinusIcon,
} from "@phosphor-icons/react";
import { getLocalTracker } from "@/serverFunctions/local-seo";
import {
  getErrorCode,
  getStandardErrorMessage,
} from "@/client/lib/error-messages";
import {
  PageFrame,
  PageHead,
  SectionMessage,
  Spinner,
} from "@/client/components/optic";
import {
  isLocalScanActive,
  localAreaLabel,
  LocalScanStatus,
} from "@/shared/local-seo";
import { LocalAreaDialog } from "./LocalAreaDialog";
import { LocalKeywordMap } from "./LocalKeywordMap";
import { LocalKeywordsDialog } from "./LocalKeywordsDialog";
import { LocalKeywordsTable, latestKeywordScan } from "./LocalKeywordsTable";
import { CheckDialog, CheckMeter } from "./LocalCheck";
import { DetailHead, DetailLoading } from "./LocalDetailHead";
import { useDistanceUnit } from "./useDistanceUnit";
import { LocalWeeklyToggle } from "./LocalWeeklyToggle";
import type { LocalSeoSearch } from "@/types/schemas/local-seo-search";

type TrackerData = Awaited<ReturnType<typeof getLocalTracker>>;

export function LocalTrackerDetail({
  projectId,
  trackerId,
  search,
  onSearchChange,
}: {
  projectId: string;
  trackerId: string;
  search: LocalSeoSearch;
  onSearchChange: (search: LocalSeoSearch) => void;
}) {
  const query = useQuery({
    queryKey: ["localSeo", projectId, "tracker", trackerId],
    queryFn: () => getLocalTracker({ data: { projectId, trackerId } }),
    // A business that isn't in this project won't appear on a retry.
    retry: (failures, error) =>
      getErrorCode(error) !== "VALIDATION_ERROR" && failures < 3,
    refetchInterval: (state) =>
      state.state.data?.checks.some((check) => isLocalScanActive(check.status))
        ? 4000
        : false,
  });
  if (query.data)
    return (
      <TrackerContent
        projectId={projectId}
        data={query.data}
        search={search}
        onSearchChange={onSearchChange}
      />
    );
  if (query.isError) {
    // The only check the server makes on a well-formed link: the business
    // belongs to this project. Deleted, or a link from another project.
    const missing = getErrorCode(query.error) === "VALIDATION_ERROR";
    return (
      <PageFrame head={<PageHead title="SEO local" />}>
        <section className="o-panel o-thick o-cast">
          <SectionMessage
            icon={missing ? MagnifyingGlassMinusIcon : WarningIcon}
            tone={missing ? "neutral" : "bad"}
            title={
              missing
                ? "Este negocio no se sigue en este proyecto"
                : "No se ha podido abrir este negocio"
            }
            actions={
              <>
                {missing ? null : (
                  <button
                    type="button"
                    className="o-btn o-btn-secondary o-sm"
                    disabled={query.isFetching}
                    onClick={() => void query.refetch()}
                  >
                    {query.isFetching ? <Spinner size="xs" /> : null}
                    Reintentar
                  </button>
                )}
                <Link
                  className={
                    missing
                      ? "o-btn o-btn-secondary o-sm"
                      : "o-btn o-btn-quiet o-sm"
                  }
                  to="/p/$projectId/local-seo"
                  params={{ projectId }}
                >
                  Todos los negocios
                </Link>
              </>
            }
          >
            {missing
              ? "Puede que se haya eliminado o que el enlace sea de otro proyecto."
              : getStandardErrorMessage(query.error, "Algo ha fallado.")}
          </SectionMessage>
        </section>
      </PageFrame>
    );
  }
  return <DetailLoading projectId={projectId} />;
}

function TrackerContent({
  projectId,
  data,
  search,
  onSearchChange,
}: {
  projectId: string;
  data: TrackerData;
  search: LocalSeoSearch;
  onSearchChange: (search: LocalSeoSearch) => void;
}) {
  const { tracker, keywords, checks, scans, estimate } = data;
  const unit = useDistanceUnit();
  const [confirming, setConfirming] = useState(false);
  const [managingKeywords, setManagingKeywords] = useState(false);
  const [changingArea, setChangingArea] = useState(false);
  const keyword =
    keywords.find((row) => row.id === search.keyword) ?? keywords[0];
  const latestScan = keyword && latestKeywordScan(scans, keyword.id);
  const selectedScan =
    scans.find(
      (scan) => scan.keywordId === keyword?.id && scan.id === search.scan,
    ) ?? latestScan;
  const active = checks.find((check) => isLocalScanActive(check.status));
  // Latest falls back to each keyword's newest results, so say when the map
  // shows an older check because the newest one returned none.
  const failedCheck =
    checks[0]?.status === LocalScanStatus.Failed &&
    selectedScan?.checkId !== checks[0].id
      ? checks[0]
      : null;
  const historyAvailable =
    checks.filter((check) => !isLocalScanActive(check.status)).length >= 2;
  const history = historyAvailable && search.view === "history";
  const busyTitle = active ? "Espera a que termine la comprobación" : undefined;
  const openCheck =
    keywords.length && !active ? () => setConfirming(true) : null;
  const openKeywords = active ? null : () => setManagingKeywords(true);

  return (
    <PageFrame
      head={
        <DetailHead
          projectId={projectId}
          title={tracker.title}
          description={
            <>
              {tracker.address ?? "Sin dirección pública"}
              <span className="o-ls-sep" aria-hidden>
                ·
              </span>
              <span className="o-ls-nowrap">
                {localAreaLabel(tracker, unit)}
              </span>
              <span className="o-ls-sep" aria-hidden>
                ·
              </span>
              <span className="o-ls-nowrap">Búsquedas en móvil</span>
            </>
          }
          actions={
            <>
              <LocalWeeklyToggle
                projectId={projectId}
                trackerId={tracker.id}
                weeklyChecks={tracker.weeklyChecks}
              />
              <button
                type="button"
                className="o-btn o-btn-secondary"
                disabled={Boolean(active)}
                title={busyTitle}
                aria-label="Cambiar zona"
                onClick={() => setChangingArea(true)}
              >
                <GridNineIcon aria-hidden />
                <span className="o-ls-lbl">Cambiar zona</span>
              </button>
              {active ? (
                <CheckMeter data={data} checkId={active.id} />
              ) : (
                <button
                  type="button"
                  className="o-btn o-btn-primary"
                  disabled={!openCheck}
                  title={
                    keywords.length
                      ? undefined
                      : "Añade palabras clave para comprobar posiciones"
                  }
                  onClick={() => openCheck?.()}
                >
                  <PlayIcon aria-hidden />
                  Comprobar ahora
                </button>
              )}
            </>
          }
        />
      }
    >
      <LocalKeywordMap
        projectId={projectId}
        data={data}
        keyword={keyword}
        selectedScan={selectedScan}
        historical={Boolean(selectedScan && selectedScan.id !== latestScan?.id)}
        failedCheck={failedCheck}
        search={search}
        onSearchChange={onSearchChange}
        onCheck={openCheck}
        onManageKeywords={openKeywords}
      />
      {keywords.length ? (
        <LocalKeywordsTable
          data={data}
          history={history}
          onHistoryChange={
            historyAvailable
              ? (next) =>
                  onSearchChange({
                    keyword: keyword?.id,
                    view: next ? "history" : undefined,
                  })
              : null
          }
          selectedKeywordId={keyword?.id}
          selectedScanId={selectedScan?.id}
          onSelect={(keywordId, scanId) =>
            onSearchChange({
              view: search.view,
              keyword: keywordId,
              scan: scanId,
            })
          }
          onManage={openKeywords}
        />
      ) : null}
      {managingKeywords && (
        <LocalKeywordsDialog
          projectId={projectId}
          trackerId={tracker.id}
          keywords={keywords}
          points={estimate.points}
          onClose={() => setManagingKeywords(false)}
        />
      )}
      {changingArea && (
        <LocalAreaDialog
          projectId={projectId}
          tracker={tracker}
          keywordCount={keywords.length}
          onClose={() => setChangingArea(false)}
        />
      )}
      {confirming && (
        <CheckDialog
          projectId={projectId}
          data={data}
          onClose={() => setConfirming(false)}
          onStarted={() => {
            setConfirming(false);
            onSearchChange({ view: search.view, keyword: keyword?.id });
          }}
        />
      )}
    </PageFrame>
  );
}
