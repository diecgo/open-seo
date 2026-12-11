import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  WarningIcon,
  CaretRightIcon,
  MapPinIcon,
  PlusIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import {
  ConfirmAction,
  PageFrame,
  PageHead,
  Panel,
  SectionMessage,
  Spinner,
  StartSteps,
} from "@/client/components/optic";
import {
  deleteLocalTracker,
  listLocalTrackers,
} from "@/serverFunctions/local-seo";
import { localAreaLabel } from "@/shared/local-seo";
import { LOCAL_AREAS, localAreaOf } from "./localAreas";
import { GridGlyph } from "./LocalParts";
import { useDistanceUnit } from "./useDistanceUnit";

type Tracker = Awaited<ReturnType<typeof listLocalTrackers>>[number];

const DESCRIPTION =
  "Descubre dónde aparece cada negocio en Google Maps, punto a punto, en la zona que lo rodea.";

/** The tracked businesses, or how to start when there are none. */
export function LocalTrackerList({
  projectId,
  onAdd,
}: {
  projectId: string;
  onAdd: () => void;
}) {
  const query = useQuery({
    queryKey: ["localSeo", projectId, "trackers"],
    queryFn: () => listLocalTrackers({ data: { projectId } }),
  });
  const [deleteTarget, setDeleteTarget] = useState<Tracker | null>(null);
  const firstVisit = query.isSuccess && query.data.length === 0;

  return (
    <PageFrame
      head={
        <PageHead
          title="SEO local"
          description={DESCRIPTION}
          actions={
            firstVisit ? null : (
              <button
                type="button"
                className="o-btn o-btn-primary"
                onClick={onAdd}
              >
                <PlusIcon aria-hidden />
                Añadir negocio
              </button>
            )
          }
        />
      }
    >
      {firstVisit ? (
        <StartPanel onAdd={onAdd} />
      ) : (
        <section
          className="o-panel o-thick o-cast"
          aria-labelledby="ls-list-title"
        >
          <header className="o-res-head">
            <h2 className="o-panel-title" id="ls-list-title">
              Negocios seguidos
              {query.data ? (
                <span className="o-count">{query.data.length}</span>
              ) : null}
            </h2>
          </header>
          {query.isPending ? (
            <ListGhost />
          ) : query.isError ? (
            <SectionMessage
              icon={WarningIcon}
              tone="bad"
              title="No se han podido cargar tus negocios"
              divider
              actions={
                <button
                  type="button"
                  className="o-btn o-btn-secondary o-sm"
                  disabled={query.isFetching}
                  onClick={() => void query.refetch()}
                >
                  {query.isFetching ? <Spinner size="xs" /> : null}
                  Reintentar
                </button>
              }
            >
              {getStandardErrorMessage(query.error, "Algo ha fallado.")}
            </SectionMessage>
          ) : (
            <ul className="o-ls-list">
              {query.data.map((tracker) => (
                <TrackerRow
                  key={tracker.id}
                  projectId={projectId}
                  tracker={tracker}
                  onDelete={() => setDeleteTarget(tracker)}
                />
              ))}
            </ul>
          )}
        </section>
      )}
      {deleteTarget ? (
        <DeleteDialog
          projectId={projectId}
          tracker={deleteTarget}
          onClose={() => setDeleteTarget(null)}
        />
      ) : null}
    </PageFrame>
  );
}

function TrackerRow({
  projectId,
  tracker,
  onDelete,
}: {
  projectId: string;
  tracker: Tracker;
  onDelete: () => void;
}) {
  const unit = useDistanceUnit();
  const area = localAreaOf(tracker);
  return (
    <li className="o-ls-biz">
      <Link
        to="/p/$projectId/local-seo/$trackerId"
        params={{ projectId, trackerId: tracker.id }}
        search={{}}
        className="o-ls-biz-link"
        aria-label={`Abrir ${tracker.title}`}
      >
        <span className="o-ls-biz-art">
          <GridGlyph size={tracker.gridSize} />
        </span>
        <span className="o-ls-biz-main">
          <b title={tracker.title}>{tracker.title}</b>
          <small>{tracker.address ?? "Sin dirección pública"}</small>
        </span>
        <span className="o-ls-biz-area">
          {area ? <b>{LOCAL_AREAS[area].name}</b> : null}
          <small>{localAreaLabel(tracker, unit)}</small>
        </span>
        {/* Room for the delete button, which can't sit inside the link. */}
        <span aria-hidden />
        <CaretRightIcon className="o-ls-chev" aria-hidden />
      </Link>
      <button
        type="button"
        className="o-btn o-btn-quiet o-sm o-icon-btn o-ls-biz-del"
        aria-label={`Eliminar ${tracker.title}`}
        title="Eliminar negocio"
        onClick={onDelete}
      >
        <TrashIcon aria-hidden />
      </button>
    </li>
  );
}

function ListGhost() {
  return (
    <ul className="o-ls-list" aria-busy aria-label="Cargando negocios">
      {[180, 240, 150].map((width) => (
        <li key={width} className="o-ls-biz o-ls-biz-ghost">
          <span className="o-ls-biz-link">
            <span className="o-ls-biz-art">
              <span className="o-ghost" style={{ width: 20, height: 20 }} />
            </span>
            <span className="o-ls-biz-main">
              <span className="o-ghost" style={{ width, height: 10 }} />
              <span
                className="o-ghost"
                style={{ width: width + 60, height: 8, marginTop: 8 }}
              />
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** First visit: the action, then what local tracking does in three steps. */
function StartPanel({ onAdd }: { onAdd: () => void }) {
  return (
    <Panel labelledBy="ls-start-title">
      <SectionMessage
        size="page"
        icon={MapPinIcon}
        title="Sigue tu posición en Google Maps"
        titleId="ls-start-title"
        actions={
          <button type="button" className="o-btn o-btn-primary" onClick={onAdd}>
            <PlusIcon aria-hidden />
            Añadir negocio
          </button>
        }
      />
      <StartSteps
        steps={[
          {
            title: "Busca la ficha",
            body: "Busca el nombre del negocio y su ciudad.",
          },
          {
            title: "Elige palabras clave y una zona",
            body: "Desde un barrio hasta toda un área metropolitana.",
          },
          {
            title: "Comprobar ahora",
            body: "Cada comprobación hace una búsqueda por palabra clave en cada punto.",
          },
        ]}
      />
    </Panel>
  );
}

function DeleteDialog({
  projectId,
  tracker,
  onClose,
}: {
  projectId: string;
  tracker: Tracker;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const remove = useMutation({
    mutationFn: () =>
      deleteLocalTracker({ data: { projectId, trackerId: tracker.id } }),
    onSuccess: async ({ deleted }) => {
      if (!deleted) {
        toast.error(
          "Espera a que termine la comprobación actual y luego elimina este negocio.",
        );
        return;
      }
      // Drop the detail entry too, or a later visit to that URL renders the
      // deleted business from cache before the refetch fails.
      queryClient.removeQueries({
        queryKey: ["localSeo", projectId, "tracker", tracker.id],
      });
      await queryClient.invalidateQueries({
        queryKey: ["localSeo", projectId, "trackers"],
      });
      onClose();
      toast.success("Negocio eliminado");
    },
  });
  return (
    <ConfirmAction
      title={`¿Eliminar ${tracker.title}?`}
      confirmLabel="Eliminar negocio"
      pending={remove.isPending}
      onClose={onClose}
      onConfirm={() => remove.mutate()}
    >
      También se eliminan sus palabras clave y su historial de posiciones. No se
      puede deshacer.
    </ConfirmAction>
  );
}
