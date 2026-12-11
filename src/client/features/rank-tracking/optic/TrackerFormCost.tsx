import { fmtUsd } from "@/client/lib/money";
import { CountryFlag } from "@/client/components/CountryFlag";
import { Checkbox } from "@/client/components/optic";
import { parseDbTimestamp } from "@/client/lib/db-timestamp";
import {
  isSupportedLocationCode,
  LOCATION_OPTIONS,
  SERP_LANGUAGE_OPTIONS,
} from "@/shared/keyword-locations";
import {
  estimateRankCheckCredits,
  RANK_CHECK_DURATION_COPY,
} from "@/shared/rank-tracking";
import type { ProjectMarket } from "@/client/features/projects/types";
import type { RankTrackingConfig } from "@/types/schemas/rank-tracking";
import { localScheduleTimeFrom, randomScheduleDate } from "../scheduleTime";
import { marketLabel, plural } from "./positions";
import { FieldRow, type FormValues } from "./TrackerFormFields";

function formatUsd(amount: number) {
  return fmtUsd(amount, amount < 0.01 ? 4 : 2);
}

export function buildTrackerFormDefaults({
  existingConfig,
  sourceConfig,
  initialMarket,
}: {
  existingConfig?: RankTrackingConfig | null;
  sourceConfig: RankTrackingConfig | null;
  initialMarket: ProjectMarket;
}): FormValues {
  const isAddLocation = !existingConfig && !!sourceConfig;
  const sourceLocationCode =
    sourceConfig && isSupportedLocationCode(sourceConfig.locationCode)
      ? sourceConfig.locationCode
      : 2840;
  return {
    domain: existingConfig?.domain ?? sourceConfig?.domain ?? "",
    locationCode:
      existingConfig?.locationCode ??
      (isAddLocation ? sourceLocationCode : initialMarket.locationCode),
    languageCode:
      existingConfig?.languageCode ??
      sourceConfig?.languageCode ??
      initialMarket.languageCode,
    targetingMode: isAddLocation
      ? "local"
      : existingConfig?.locationName
        ? "local"
        : "national",
    locationName: existingConfig?.locationName ?? undefined,
    devices: existingConfig?.devices ?? sourceConfig?.devices ?? "mobile",
    schedule:
      existingConfig?.scheduleInterval ??
      sourceConfig?.scheduleInterval ??
      "weekly",
    // Shown and edited in the browser's timezone; the server converts it to UTC.
    scheduleTime: localScheduleTimeFrom(
      existingConfig?.nextCheckAt
        ? parseDbTimestamp(existingConfig.nextCheckAt)
        : randomScheduleDate(),
    ),
    serpDepth: existingConfig?.serpDepth ?? sourceConfig?.serpDepth ?? 40,
  };
}

export function LockedMarketRow({
  config,
  onAddLocation,
}: {
  config: RankTrackingConfig;
  onAddLocation?: () => void;
}) {
  const country =
    LOCATION_OPTIONS.find((option) => option.code === config.locationCode)
      ?.label ?? String(config.locationCode);
  const language =
    SERP_LANGUAGE_OPTIONS.find((option) => option.code === config.languageCode)
      ?.label ?? config.languageCode;
  const searchArea = config.locationName ? marketLabel(config) : "Todo el país";

  return (
    <FieldRow
      label="Ubicación e idioma"
      hint={
        onAddLocation ? (
          <>
            <button type="button" className="rt-link" onClick={onAddLocation}>
              Añade una nueva ubicación
            </button>{" "}
            para seguir otro lugar.
          </>
        ) : undefined
      }
    >
      <dl className="rt-cost rt-locked-market">
        <div>
          <dt>País</dt>
          <dd className="rt-locked-country">
            <CountryFlag
              locationCode={config.locationCode}
              className="o-flag"
            />
            {country}
          </dd>
        </div>
        <div>
          <dt>Idioma</dt>
          <dd>{language}</dd>
        </div>
        <div>
          <dt>Desde dónde buscar</dt>
          <dd title={config.locationName ?? undefined}>{searchArea}</dd>
        </div>
      </dl>
    </FieldRow>
  );
}

export function CopyKeywordsRow({
  sourceConfig,
  keywordCount,
  checked,
  onChange,
}: {
  sourceConfig: RankTrackingConfig;
  keywordCount: number;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const label = `Copiar ${plural(keywordCount, "palabra clave", "palabras clave")} de ${marketLabel(sourceConfig)}`;
  return (
    <div className="rt-check-row" onClick={() => onChange(!checked)}>
      <Checkbox label={label} checked={checked} onChange={onChange} />
      <span>
        <b>{label}</b>
        <small>
          Mantén las mismas palabras clave y las fijadas, con volúmenes de
          búsqueda locales para esta ubicación.
        </small>
      </span>
    </div>
  );
}

export function CostEstimate({
  devices,
  serpDepth,
  schedule,
  keywordCount,
}: Pick<FormValues, "devices" | "serpDepth" | "schedule"> & {
  keywordCount?: number;
}) {
  const { costUsd: perKeyword } = estimateRankCheckCredits(
    ["plain keyword"],
    devices,
    serpDepth,
  );
  const checksPerMonth =
    schedule === "daily" ? 30 : schedule === "weekly" ? 4 : 1;
  const copiedCost =
    keywordCount && keywordCount > 0
      ? estimateRankCheckCredits(
          Array<string>(keywordCount).fill("plain keyword"),
          devices,
          serpDepth,
        ).costUsd
      : null;
  return (
    <dl className="rt-cost rt-cost-form">
      {copiedCost !== null && keywordCount ? (
        <div>
          <dt>
            {plural(keywordCount, "palabra clave", "palabras clave")}, por
            comprobación
          </dt>
          <dd>hasta {formatUsd(copiedCost)}</dd>
        </div>
      ) : (
        <div>
          <dt>Por palabra clave y comprobación</dt>
          <dd>hasta {fmtUsd(perKeyword, 4)}</dd>
        </div>
      )}
      {schedule !== "manual" ? (
        <div>
          <dt>
            {copiedCost !== null && keywordCount
              ? `${plural(keywordCount, "palabra clave", "palabras clave")}, al mes`
              : "50 palabras clave, al mes"}
          </dt>
          <dd>
            hasta {formatUsd((copiedCost ?? perKeyword * 50) * checksPerMonth)}
          </dd>
        </div>
      ) : null}
      <p>{RANK_CHECK_DURATION_COPY}</p>
    </dl>
  );
}
