import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId } from "react";
import { Link } from "@tanstack/react-router";
import {
  CaretRightIcon,
  CheckCircleIcon,
  XCircleIcon,
  DownloadSimpleIcon,
  ArrowClockwiseIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { z } from "zod";
import { revalidateLogic } from "@tanstack/react-form";
import { useAppForm } from "@/client/components/form/useAppForm";
import { SafeExternalLink } from "@/client/components/SafeExternalLink";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/client/components/ui/collapsible";
import {
  checkIndexNowKeyFiles,
  getIndexNowSetup,
  setUpIndexNow,
  submitIndexNowUrls,
} from "@/serverFunctions/indexnow";
import { Step } from "@/client/features/every-app/Step";
import { getFieldError } from "@/client/lib/forms";
import { Btn, btnClass, CopyButton } from "@/client/components/optic";
import { LoadError, Row, Section } from "./optic/layout";

const urlsSchema = z.object({
  urls: z
    .string()
    .refine(
      (value) => splitUrls(value).length > 0,
      "Introduce al menos una URL.",
    ),
});

function splitUrls(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

const AGENT_PROMPT = "Envía a IndexNow las páginas que acabo de publicar.";

type KeyFileHost = Awaited<
  ReturnType<typeof checkIndexNowKeyFiles>
>["hosts"][number];

const KEY_FILE_LABELS: Record<KeyFileHost["status"], string> = {
  found: "Encontrado",
  missing: "No encontrada",
  wrong_content: "Solo debe contener la clave",
  redirects: "Redirige. El archivo tiene que cargarse en esta misma dirección",
  moved: "Redirige a otra dirección",
  unreachable: "No se ha podido acceder a esta dirección",
  unknown: "Ahora mismo no se puede comprobar",
};

// A host that forwards to another one or doesn't load has no pages to
// submit, so it doesn't need the file.
const isUnused = (host: KeyFileHost) =>
  host.status === "moved" || host.status === "unreachable";

const pluralUrls = (count: number) => `${count} URL`;

function downloadKeyFile(key: string) {
  const url = URL.createObjectURL(new Blob([key], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${key}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * IndexNow tells Bing and the other participating engines which pages
 * changed. The site proves ownership by hosting the project's key file.
 */
export function IndexNowSettings({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const urlsId = useId();
  const setupQueryKey = ["indexnow-setup", projectId];
  const setupQuery = useQuery({
    queryKey: setupQueryKey,
    queryFn: () => getIndexNowSetup({ data: { projectId } }),
    // Website edits elsewhere don't invalidate this, so refetch on each visit.
    staleTime: 0,
  });

  const setUpMutation = useMutation({
    mutationFn: () => setUpIndexNow({ data: { projectId } }),
    onSuccess: (setup) => queryClient.setQueryData(setupQueryKey, setup),
  });

  const keyFilesQueryKey = ["indexnow-key-files", projectId];
  const hasKey = Boolean(setupQuery.data?.domain && setupQuery.data.key);
  const keyFilesQuery = useQuery({
    queryKey: keyFilesQueryKey,
    queryFn: () => checkIndexNowKeyFiles({ data: { projectId } }),
    enabled: hasKey,
  });

  const submitMutation = useMutation({
    mutationFn: (urls: string[]) =>
      submitIndexNowUrls({ data: { projectId, urls } }),
  });

  const form = useAppForm({
    defaultValues: { urls: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: urlsSchema },
    onSubmit: async ({ value, formApi }) => {
      const result = await submitMutation.mutateAsync(splitUrls(value.urls));
      const failed = result.hosts.filter((host) => host.status === "failed");
      const sent = result.hosts
        .filter((host) => host.status === "submitted")
        .reduce((count, host) => count + host.urlCount, 0);

      for (const host of failed) {
        toast.error("No se ha podido enviar a IndexNow", {
          description: host.message,
          duration: 10_000,
        });
      }
      if (sent > 0) toast.success(`${pluralUrls(sent)} enviadas`);
      if (result.skipped.length > 0) {
        toast.warning(
          `${pluralUrls(result.skipped.length)} omitidas por no estar en ${setupQuery.data?.domain}`,
        );
      }
      if (failed.length > 0) {
        void queryClient.invalidateQueries({ queryKey: keyFilesQueryKey });
      }
      if (failed.length === 0 && sent > 0) formApi.reset();
    },
  });

  const description =
    "Avisa a Bing de las páginas nuevas y actualizadas en cuanto las publiques, en vez de esperar a que rastree tu web. Bing también alimenta los resultados de DuckDuckGo y Yahoo. Google no usa IndexNow.";

  if (setupQuery.isError) {
    return (
      <Section id="indexnow" title="IndexNow" description={description}>
        <LoadError
          error={setupQuery.error}
          fallback="No se ha podido cargar IndexNow."
          onRetry={() => void setupQuery.refetch()}
          retrying={setupQuery.isFetching}
        />
      </Section>
    );
  }
  // The section and a ghost of the "Configurar IndexNow" row hold its place while
  // it loads, so Crawler access below doesn't jump when it lands. That row is
  // the common case: a project that hasn't set up IndexNow yet.
  if (!setupQuery.data)
    return (
      <Section id="indexnow" title="IndexNow" description={description}>
        <div role="status" aria-label="Cargando IndexNow">
          <Row
            label={
              <span className="o-ws-ghost-line">
                <span className="o-ghost" style={{ width: 110 }} />
              </span>
            }
            description={
              <span className="o-ws-ghost-line">
                <span className="o-ghost" style={{ width: 240 }} />
              </span>
            }
          >
            <span
              className="o-ghost"
              style={{ width: 124, height: 28, borderRadius: 6 }}
            />
          </Row>
        </div>
      </Section>
    );
  const { domain, key } = setupQuery.data;

  return (
    <Section id="indexnow" title="IndexNow" description={description}>
      {!domain ? (
        <Row label="Primero añade tu web">
          <Link
            to="/p/$projectId/settings"
            params={{ projectId }}
            className={btnClass("secondary", "sm")}
          >
            Ajustes generales
          </Link>
        </Row>
      ) : !key ? (
        <Row
          label="Configurar IndexNow"
          description={`Crea una clave que demuestra que ${domain} es tuyo.`}
        >
          <Btn
            size="sm"
            pending={setUpMutation.isPending}
            onClick={() => setUpMutation.mutate()}
          >
            Configurar IndexNow
          </Btn>
        </Row>
      ) : (
        <ol className="o-ws-steps o-ws-indexnow">
          <KeyFileStep
            domain={domain}
            indexNowKey={key}
            hosts={keyFilesQuery.data?.hosts}
            isChecking={keyFilesQuery.isFetching}
            onCheck={() => void keyFilesQuery.refetch()}
          />
          <Step title="Envía las páginas cuando las publiques o actualices">
            <p>Pega solo las páginas que han cambiado, no toda la web.</p>
            <form.AppForm>
              <form.Form className="o-ws-indexnow-form">
                <form.Field name="urls">
                  {(field) => {
                    const error = getFieldError(field.state.meta.errors);
                    return (
                      <div className="o-ws-stack">
                        <label htmlFor={urlsId} className="o-ws-faint">
                          URL, una por línea
                        </label>
                        <textarea
                          id={urlsId}
                          data-slot="textarea"
                          className="o-ws-mono"
                          name={field.name}
                          rows={4}
                          value={field.state.value}
                          onChange={(event) =>
                            field.handleChange(event.target.value)
                          }
                          onBlur={field.handleBlur}
                          placeholder={`https://${domain}/new-page`}
                          aria-invalid={error ? true : undefined}
                          aria-describedby={
                            error ? `${urlsId}-error` : undefined
                          }
                        />
                        {error ? (
                          <p
                            id={`${urlsId}-error`}
                            className="o-ws-hint o-ws-error"
                            role="alert"
                          >
                            {error}
                          </p>
                        ) : null}
                      </div>
                    );
                  }}
                </form.Field>
                <form.Subscribe selector={(state) => state.isSubmitting}>
                  {(isSubmitting) => (
                    <Btn
                      type="submit"
                      variant="primary"
                      size="sm"
                      className="o-ws-fit"
                      pending={isSubmitting}
                    >
                      Enviar a IndexNow
                    </Btn>
                  )}
                </form.Subscribe>
              </form.Form>
            </form.AppForm>
            <div className="o-ws-agent-tip">
              <div>
                <p>
                  O pídeselo a tu agente:{" "}
                  <span className="o-ws-quote">«{AGENT_PROMPT}»</span>
                </p>
                <p className="o-ws-faint">
                  Si puede editar el código de tu web, también puede añadir el
                  archivo de clave.
                </p>
              </div>
              <CopyButton
                value={AGENT_PROMPT}
                successMessage="Prompt copiado"
                label="Copiar prompt"
                variant="quiet"
                iconOnly
              />
            </div>
          </Step>
        </ol>
      )}
    </Section>
  );
}

function KeyFileStep({
  domain,
  indexNowKey,
  hosts,
  isChecking,
  onCheck,
}: {
  domain: string;
  indexNowKey: string;
  hosts: KeyFileHost[] | undefined;
  isChecking: boolean;
  onCheck: () => void;
}) {
  const used = hosts?.filter((host) => !isUnused(host)) ?? [];
  // Until the check answers, list both addresses without a status.
  const shown: { host: string; status?: KeyFileHost["status"] }[] = !hosts
    ? [{ host: domain }, { host: `www.${domain}` }]
    : used.length > 0
      ? used
      : hosts;
  const verified =
    used.length > 0 && used.every((host) => host.status === "found");

  return (
    <Step
      done={verified}
      title={
        verified
          ? "Tu archivo de clave está configurado"
          : "Añade este archivo de clave a tu web"
      }
    >
      {verified ? null : (
        <>
          <Btn
            size="sm"
            className="o-ws-fit"
            icon={<DownloadSimpleIcon aria-hidden />}
            onClick={() => downloadKeyFile(indexNowKey)}
          >
            Descargar archivo de clave
          </Btn>
          <p>Ponlo en la raíz de tu web para que se abra en:</p>
        </>
      )}
      <ul className="o-ws-keyfiles">
        {shown.map((host) => (
          <li key={host.host}>
            <SafeExternalLink
              url={`https://${host.host}/${indexNowKey}.txt`}
              label={`https://${host.host}/${indexNowKey}.txt`}
              className="o-ws-ext o-ws-mono"
            />
            {host.status ? <KeyFileStatus status={host.status} /> : null}
          </li>
        ))}
      </ul>
      <Btn
        size="sm"
        variant="quiet"
        className="o-ws-fit o-ws-tight"
        icon={<ArrowClockwiseIcon aria-hidden />}
        pending={isChecking}
        onClick={onCheck}
      >
        Volver a comprobar
      </Btn>
      {verified ? null : (
        <Collapsible>
          <CollapsibleTrigger className="o-ws-disclose">
            <CaretRightIcon aria-hidden />
            ¿Cómo añado un archivo a mi web?
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="o-ws-bullets o-ws-disclosed">
              <li>
                Web hecha con código: pon el archivo en la carpeta que tu web
                sirve tal cual, que suele llamarse <code>public</code> o{" "}
                <code>static</code>.
              </li>
              <li>
                WordPress: súbelo con el gestor de archivos de tu hosting o por
                SFTP a la carpeta que contiene <code>wp-config.php</code>. Los
                plugins de SEO como Rank Math también pueden enviar a IndexNow
                por ti.
              </li>
              <li>
                En Cloudflare: activa Crawler Hints en los ajustes de caché de
                Cloudflare y enviará por ti las páginas modificadas a IndexNow.
              </li>
              <li>
                Los creadores de webs como Webflow, Shopify, Squarespace y Wix
                no suelen dejarte añadir archivos en la raíz. Comprueba si el
                tuyo ya es compatible con IndexNow.
              </li>
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}
    </Step>
  );
}

function KeyFileStatus({ status }: { status: KeyFileHost["status"] }) {
  const problem =
    status === "missing" ||
    status === "wrong_content" ||
    status === "redirects";
  const Icon =
    status === "found" ? CheckCircleIcon : problem ? XCircleIcon : undefined;
  return (
    <span
      className="o-ws-keystatus"
      data-tone={status === "found" ? "ok" : problem ? "bad" : undefined}
    >
      {Icon ? <Icon aria-hidden /> : null}
      {KEY_FILE_LABELS[status]}
    </span>
  );
}
