import * as React from "react";
import { projectsQueryOptions } from "@/client/features/projects/projectQueries";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  FolderOpenIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  MagnifyingGlassMinusIcon,
  XIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import {
  deleteArchivedProject,
  getArchivedProjects,
  restoreProject,
} from "@/serverFunctions/projects";
import {
  Btn,
  ConfirmAction,
  DataGrid,
  type GridColumn,
  SectionMessage,
} from "@/client/components/optic";
import { getLastProjectId } from "@/client/lib/active-project";
import { CreateProjectModal } from "@/client/features/projects/CreateProjectModal";
import { DomainIcon } from "@/client/features/projects/optic/DomainIcon";
import type { ProjectSummary } from "@/client/features/projects/types";
import {
  GhostRows,
  LoadError,
  Section,
  WorkspacePage,
} from "@/client/features/settings/optic/layout";
import { useOrgPermission } from "@/client/features/team/organizationQueries";
import {
  getLanguageOptions,
  LOCATION_OPTIONS,
} from "@/shared/keyword-locations";
import { pageHead } from "@/client/lib/pageHead";

export const Route = createFileRoute("/_app/projects")({
  head: () => pageHead("Proyectos"),
  component: ProjectsPage,
});

// Past this many projects, the list gets a filter.
const FILTER_THRESHOLD = 8;

function marketLabel(
  project: Pick<ProjectSummary, "locationCode" | "languageCode">,
) {
  const country =
    LOCATION_OPTIONS.find((option) => option.code === project.locationCode)
      ?.label ?? "Mercado desconocido";
  const language = getLanguageOptions(project.locationCode).find(
    (option) => option.code === project.languageCode,
  )?.label;
  return language ? `${country} · ${language}` : country;
}

function ProjectsPage() {
  const [creating, setCreating] = React.useState(false);
  // Read after mount to keep SSR/first render stable.
  const [currentProjectId, setCurrentProjectId] = React.useState<string | null>(
    null,
  );
  React.useEffect(() => {
    setCurrentProjectId(getLastProjectId());
  }, []);
  const projectsQuery = useQuery(projectsQueryOptions());
  const canCreateProject = useOrgPermission({ project: ["create"] });

  return (
    <WorkspacePage
      wide
      title="Proyectos"
      description="Cada proyecto tiene su propio Search Console, seguimiento de posiciones y auditorías."
      actions={
        canCreateProject ? (
          <Btn
            variant="primary"
            icon={<PlusIcon aria-hidden />}
            onClick={() => setCreating(true)}
          >
            Nuevo proyecto
          </Btn>
        ) : null
      }
    >
      <ActiveProjects
        query={projectsQuery}
        currentProjectId={currentProjectId}
      />
      <ArchivedProjects />
      {creating ? (
        <CreateProjectModal onClose={() => setCreating(false)} />
      ) : null}
    </WorkspacePage>
  );
}

const COLUMNS: GridColumn<ProjectSummary & { current: boolean }>[] = [
  {
    id: "name",
    header: "Proyecto",
    // The name column stops growing, so wide screens keep the site close.
    width: "minmax(150px, 380px)",
    cell: (project) => (
      <span className="o-ws-proj">
        <Link
          to="/p/$projectId/settings"
          params={{ projectId: project.id }}
          className="o-ws-proj-link"
          tabIndex={-1}
          onClick={(event) => event.stopPropagation()}
        >
          {project.name}
        </Link>
        {project.current ? (
          <span className="o-ws-tag o-ws-tag-accent">Actual</span>
        ) : null}
      </span>
    ),
  },
  {
    id: "domain",
    header: "Web",
    width: "minmax(120px, 1fr)",
    cell: (project) =>
      project.domain ? (
        <span className="o-ws-domain">
          <DomainIcon domain={project.domain} name={project.name} />
          <span>{project.domain}</span>
        </span>
      ) : (
        <span className="o-ws-faint">Sin web</span>
      ),
  },
  {
    id: "market",
    header: "Mercado",
    width: "minmax(180px, 0.8fr)",
    hideBelow: 640,
    cell: (project) => (
      <span className="o-ws-muted">{marketLabel(project)}</span>
    ),
  },
];

function ActiveProjects({
  query,
  currentProjectId,
}: {
  query: UseQueryResult<ProjectSummary[]>;
  currentProjectId: string | null;
}) {
  const navigate = useNavigate();
  const [filter, setFilter] = React.useState("");
  const filterRef = React.useRef<HTMLInputElement>(null);
  const projects = query.data ?? [];
  const needle = filter.trim().toLowerCase();
  const rows = projects
    .filter((project) =>
      [project.name, project.domain ?? ""].some((text) =>
        text.toLowerCase().includes(needle),
      ),
    )
    .map((project) => ({
      ...project,
      current: project.id === currentProjectId,
    }));
  const showFilter = projects.length > FILTER_THRESHOLD;
  // One market for every project says nothing per row.
  const columns =
    new Set(projects.map(marketLabel)).size > 1
      ? COLUMNS
      : COLUMNS.filter((column) => column.id !== "market");

  return (
    <Section
      title="Activos"
      count={query.data ? projects.length : undefined}
      flush
      className="o-ws-projects"
      actions={
        showFilter ? (
          <label className="o-field o-ws-filter">
            <MagnifyingGlassIcon aria-hidden />
            <input
              ref={filterRef}
              type="search"
              aria-label="Filtrar proyectos"
              placeholder="Filtrar por nombre o web"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setFilter("");
              }}
            />
            {filter ? (
              <button
                type="button"
                className="o-ws-clear"
                aria-label="Borrar filtro"
                onClick={() => {
                  setFilter("");
                  filterRef.current?.focus();
                }}
              >
                <XIcon aria-hidden />
              </button>
            ) : null}
          </label>
        ) : null
      }
    >
      {query.isPending ? (
        <GhostRows rows={6} label="Cargando proyectos" />
      ) : query.data === undefined ? (
        <LoadError
          error={query.error}
          fallback="No hemos podido cargar tus proyectos."
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <>
          {query.isError ? (
            <LoadError
              error={query.error}
              fallback="No hemos podido actualizar tus proyectos."
              onRetry={() => void query.refetch()}
              retrying={query.isFetching}
            />
          ) : null}
          {rows.length === 0 ? (
            needle ? (
              <SectionMessage
                compact
                icon={MagnifyingGlassMinusIcon}
                title={`Ningún proyecto coincide con «${filter.trim()}»`}
                actions={
                  <Btn size="sm" onClick={() => setFilter("")}>
                    Borrar filtro
                  </Btn>
                }
              />
            ) : (
              <SectionMessage
                compact
                icon={FolderOpenIcon}
                title="No hay proyectos activos"
              >
                Crea uno para empezar a seguir un sitio.
              </SectionMessage>
            )
          ) : (
            <DataGrid
              label="Proyectos"
              columns={columns}
              rows={rows}
              getRowId={(project) => project.id}
              currentRowId={currentProjectId}
              onRowOpen={(project) =>
                void navigate({
                  to: "/p/$projectId/settings",
                  params: { projectId: project.id },
                })
              }
            />
          )}
        </>
      )}
    </Section>
  );
}

type ArchivedProject = Awaited<ReturnType<typeof getArchivedProjects>>[number];

const ARCHIVED_COLUMNS: GridColumn<ArchivedProject>[] = [
  {
    id: "name",
    header: "Proyecto",
    width: "minmax(150px, 380px)",
    cell: (project) => <span className="o-ws-muted">{project.name}</span>,
  },
  {
    id: "domain",
    header: "Web",
    width: "minmax(120px, 1fr)",
    hideBelow: 520,
    cell: (project) =>
      project.domain ? (
        <span className="o-ws-muted">{project.domain}</span>
      ) : (
        <span className="o-ws-faint">Sin web</span>
      ),
  },
];

function ArchivedProjects() {
  const queryClient = useQueryClient();
  const archivedQuery = useQuery({
    queryKey: ["projects", "archived"],
    queryFn: () => getArchivedProjects(),
  });
  const archived = archivedQuery.data ?? [];

  const restoreMutation = useMutation({
    mutationFn: (projectId: string) =>
      restoreProject({ data: { archivedProjectId: projectId } }),
    onSuccess: async () => {
      // Prefix match invalidates both the active and archived lists.
      await queryClient.invalidateQueries({
        queryKey: projectsQueryOptions().queryKey,
      });
      toast.success("Proyecto restaurado");
    },
  });

  const [deleting, setDeleting] = React.useState<{
    id: string;
    name: string;
  } | null>(null);
  const deleteMutation = useMutation({
    mutationFn: (projectId: string) =>
      deleteArchivedProject({ data: { archivedProjectId: projectId } }),
    onSuccess: async () => {
      setDeleting(null);
      await queryClient.invalidateQueries({
        queryKey: ["projects", "archived"],
      });
      toast.success("Proyecto eliminado");
    },
  });

  if (archived.length === 0) return null;

  return (
    <Section
      title="Archivados"
      count={archived.length}
      description="Los proyectos archivados conservan sus datos y dejan de hacer comprobaciones programadas."
      flush
      className="o-ws-archived"
    >
      <DataGrid
        label="Proyectos archivados"
        columns={ARCHIVED_COLUMNS}
        rows={archived}
        getRowId={(project) => project.id}
        actionsWidth="200px"
        actionsVisible
        rowActions={(project) => (
          <>
            <Btn
              size="sm"
              pending={
                restoreMutation.isPending &&
                restoreMutation.variables === project.id
              }
              disabled={restoreMutation.isPending}
              onClick={() => restoreMutation.mutate(project.id)}
            >
              Restaurar
            </Btn>
            <Btn
              size="sm"
              variant="quiet"
              className="o-ws-quiet-danger"
              onClick={() => setDeleting(project)}
            >
              Eliminar
            </Btn>
          </>
        )}
      />
      {deleting ? (
        <ConfirmAction
          title={`¿Eliminar «${deleting.name}» para siempre?`}
          confirmLabel="Eliminar para siempre"
          pending={deleteMutation.isPending}
          onClose={() => setDeleting(null)}
          onConfirm={() => deleteMutation.mutate(deleting.id)}
        >
          Se eliminará el proyecto y todos sus datos: auditorías, seguimiento de
          posiciones, palabras guardadas, informes, visibilidad en IA y chats.
          No se puede deshacer.
        </ConfirmAction>
      ) : null}
    </Section>
  );
}
