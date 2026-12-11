import { lazy, Suspense, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { revalidateLogic } from "@tanstack/react-form";
import {
  WarningIcon,
  ArrowLeftIcon,
  MagnifyingGlassMinusIcon,
  StorefrontIcon,
} from "@phosphor-icons/react";
import { useAppForm } from "@/client/components/form/useAppForm";
import { cleanKeywords } from "@/client/components/KeywordFields";
import { GlassDialog, Spinner } from "@/client/components/optic";
import { usePrewarmSerpLocations } from "@/client/components/usePrewarmSerpLocations";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import {
  MAX_LOCAL_KEYWORD_LENGTH,
  MAX_LOCAL_KEYWORDS,
} from "@/types/schemas/local-seo";
import {
  createLocalTracker,
  lookupLocalBusiness,
} from "@/serverFunctions/local-seo";
import { useProjectMarket } from "@/client/features/projects/useProjectMarket";
import { getIsoCountryCode } from "@/shared/keyword-locations";
import {
  AreaPicker,
  CenterField,
  CityField,
  FieldBlock,
  KeywordList,
} from "./LocalFields";
import { LocalListingChoices, type Listing } from "./LocalListingChoices";
import { plural } from "./LocalParts";
import { LOCAL_AREAS, type LocalArea } from "./localAreas";

const ListingMap = lazy(() => import("./LocalListingMap"));

export function LocalTrackerDialog({
  projectId,
  onClose,
  onCreated,
}: {
  projectId: string;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [listing, setListing] = useState<Listing | null>(null);
  return listing ? (
    <TrackerSettings
      projectId={projectId}
      listing={listing}
      onClose={onClose}
      onCreated={onCreated}
    />
  ) : (
    <ListingLookup
      projectId={projectId}
      onClose={onClose}
      onSelect={setListing}
    />
  );
}

function ListingLookup({
  projectId,
  onClose,
  onSelect,
}: {
  projectId: string;
  onClose: () => void;
  onSelect: (listing: Listing) => void;
}) {
  const market = useProjectMarket(projectId);
  const countryCode = market ? getIsoCountryCode(market.locationCode) : "us";
  usePrewarmSerpLocations(countryCode, Boolean(market));
  const [selected, setSelected] = useState(0);
  const lookup = useMutation({
    mutationFn: (data: { query: string; locationName: string }) =>
      lookupLocalBusiness({ data: { projectId, ...data } }),
    // The error shows inside the dialog.
    meta: { errorToast: false },
    // A single match needs no picking, so setup opens straight away.
    onSuccess: (found) => {
      setSelected(0);
      if (found.length === 1) onSelect(found[0]);
    },
  });
  const form = useAppForm({
    defaultValues: { query: "", locationName: "" },
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: z.object({
        query: z
          .string()
          .trim()
          .min(2, "Escribe el nombre del negocio.")
          .max(200),
        locationName: z
          .string()
          .min(1, "Elige la ciudad donde está el negocio."),
      }),
    },
    onSubmit: async ({ value }) => {
      await lookup.mutateAsync(value).catch(() => undefined);
    },
  });
  const listings = lookup.data && lookup.data.length > 1 ? lookup.data : null;

  if (listings)
    return (
      <GlassDialog
        className="o-area-local-seo"
        size="wide"
        title="¿Cuál es tu ficha?"
        description={`${listings.length} fichas de Google Maps coinciden.`}
        onClose={onClose}
        actions={
          <>
            <button
              type="button"
              className="o-btn o-btn-quiet"
              onClick={() => lookup.reset()}
            >
              <ArrowLeftIcon aria-hidden />
              Buscar de nuevo
            </button>
            <button
              type="button"
              className="o-btn o-btn-primary"
              onClick={() => onSelect(listings[selected])}
            >
              Usar esta ficha
            </button>
          </>
        }
      >
        <div className="o-ls-pick">
          <LocalListingChoices
            listings={listings}
            selected={selected}
            onSelectedChange={setSelected}
          />
          <div className="o-ls-well o-ls-well-pick">
            <Suspense fallback={null}>
              <ListingMap
                projectId={projectId}
                listings={listings}
                selected={selected}
                onSelectedChange={setSelected}
              />
            </Suspense>
          </div>
        </div>
      </GlassDialog>
    );

  return (
    <GlassDialog
      className="o-area-local-seo"
      title="Añadir un negocio"
      onClose={onClose}
      note={
        lookup.isPending
          ? "Buscando en Google Maps. Suele tardar unos segundos."
          : undefined
      }
      actions={
        <>
          <button type="button" className="o-btn o-btn-quiet" onClick={onClose}>
            Cancelar
          </button>
          <button
            type="submit"
            form="local-business-lookup"
            className="o-btn o-btn-primary"
            disabled={lookup.isPending}
          >
            {lookup.isPending ? <Spinner size="xs" /> : null}
            Buscar ficha
          </button>
        </>
      }
    >
      <form.AppForm>
        <form.Form id="local-business-lookup" className="o-ls-form">
          <form.Field name="query">
            {(field) => {
              const error = field.state.meta.errors[0]?.message;
              return (
                <FieldBlock
                  label="Nombre del negocio"
                  htmlFor="local-business-name"
                  error={error}
                >
                  <div
                    className="o-field"
                    data-invalid={error ? "" : undefined}
                  >
                    <StorefrontIcon aria-hidden />
                    <input
                      id="local-business-name"
                      autoFocus
                      autoComplete="off"
                      placeholder="p. ej. Pizzería Joe"
                      value={field.state.value}
                      aria-invalid={Boolean(error)}
                      onBlur={field.handleBlur}
                      onChange={(event) =>
                        field.handleChange(event.target.value)
                      }
                    />
                  </div>
                </FieldBlock>
              );
            }}
          </form.Field>
          <form.Field name="locationName">
            {(field) => (
              <CityField
                value={field.state.value || undefined}
                onChange={(next) => field.handleChange(next ?? "")}
                countryCode={countryCode}
                error={field.state.meta.errors[0]?.message}
              />
            )}
          </form.Field>
        </form.Form>
      </form.AppForm>
      {lookup.isError ? (
        <p className="o-error-strip o-ls-strip" role="alert">
          <WarningIcon aria-hidden />
          <span>
            <b>No se ha podido buscar este negocio.</b>{" "}
            {getStandardErrorMessage(
              lookup.error,
              "Vuelve a intentarlo en un momento.",
            )}
          </span>
        </p>
      ) : null}
      {lookup.isSuccess && lookup.data.length === 0 ? (
        <p className="o-notice o-ls-strip">
          <MagnifyingGlassMinusIcon aria-hidden />
          <span>
            No se ha encontrado ninguna ficha de Google Maps. Comprueba que el
            nombre coincide con la ficha y que la ciudad es correcta.
          </span>
        </p>
      ) : null}
    </GlassDialog>
  );
}

function TrackerSettings({
  projectId,
  listing,
  onClose,
  onCreated,
}: {
  projectId: string;
  listing: Listing;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const { business, suggestedKeywords } = listing;
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: (input: Parameters<typeof createLocalTracker>[0]["data"]) =>
      createLocalTracker({ data: input }),
    // The error shows inside the dialog.
    meta: { errorToast: false },
    onSuccess: (tracker) => {
      void queryClient.invalidateQueries({ queryKey: ["localSeo", projectId] });
      onCreated(tracker.id);
    },
  });
  const form = useAppForm({
    defaultValues: {
      keywords: suggestedKeywords.length ? suggestedKeywords : [""],
      area: "town" as LocalArea,
      center: { latitude: business.latitude, longitude: business.longitude },
    },
    onSubmit: async ({ value }) => {
      const area = LOCAL_AREAS[value.area];
      await create
        .mutateAsync({
          projectId,
          // The tracker's coordinates are the grid's center.
          business: { ...business, ...value.center },
          keywords: cleanKeywords(value.keywords),
          gridSize: area.gridSize,
          spacingKm: area.spacingKm,
        })
        .catch(() => undefined);
    },
  });
  return (
    <GlassDialog
      className="o-area-local-seo"
      size="wide"
      title="Configurar seguimiento"
      description={
        <>
          <b className="o-ls-biz-name">{business.title}</b>
          {business.address ? ` · ${business.address}` : null}
        </>
      }
      onClose={onClose}
      busy={create.isPending}
      note={
        <form.Subscribe
          selector={(state) => ({
            keywords: cleanKeywords(state.values.keywords).length,
            points: LOCAL_AREAS[state.values.area].gridSize ** 2,
          })}
        >
          {({ keywords, points }) =>
            keywords
              ? `Cada comprobación hace ${plural(keywords, "palabra clave", "palabras clave")} × ${points} puntos = ${plural(keywords * points, "búsqueda")}.`
              : "Añade palabras clave ahora o más tarde. No se comprueba nada hasta que lances una comprobación."
          }
        </form.Subscribe>
      }
      actions={
        <>
          <button
            type="button"
            className="o-btn o-btn-quiet"
            disabled={create.isPending}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="local-tracker-settings"
            className="o-btn o-btn-primary"
            disabled={create.isPending}
          >
            {create.isPending ? <Spinner size="xs" /> : null}
            Guardar negocio
          </button>
        </>
      }
    >
      <form.AppForm>
        <form.Form id="local-tracker-settings" className="o-ls-setup">
          <div className="o-ls-setup-col">
            <form.Field name="keywords">
              {(field) => (
                <KeywordList
                  label="Palabras clave que seguir"
                  placeholder="p. ej. pizza a domicilio"
                  description="Las búsquedas que usan los clientes para encontrar este negocio."
                  max={MAX_LOCAL_KEYWORDS}
                  maxLength={MAX_LOCAL_KEYWORD_LENGTH}
                  value={field.state.value}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
          </div>
          <div className="o-ls-setup-col">
            <form.Field name="area">
              {(field) => (
                <AreaPicker
                  value={field.state.value}
                  onChange={field.handleChange}
                />
              )}
            </form.Field>
            <form.Subscribe selector={(state) => state.values.area}>
              {(area) => (
                <form.Field name="center">
                  {(field) => (
                    <CenterField
                      projectId={projectId}
                      center={field.state.value}
                      grid={LOCAL_AREAS[area]}
                      onChange={field.handleChange}
                      note={
                        business.address
                          ? undefined
                          : "Esta ficha no tiene dirección pública, así que la ubicación que usa Google puede ser otra."
                      }
                    />
                  )}
                </form.Field>
              )}
            </form.Subscribe>
          </div>
        </form.Form>
      </form.AppForm>
      {create.isError ? (
        <p className="o-error-strip o-ls-strip" role="alert">
          <WarningIcon aria-hidden />
          <span>
            {getStandardErrorMessage(
              create.error,
              "No se ha podido guardar este negocio.",
            )}
          </span>
        </p>
      ) : null}
    </GlassDialog>
  );
}
