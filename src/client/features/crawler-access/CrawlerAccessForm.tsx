import { useId } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { revalidateLogic } from "@tanstack/react-form";
import { useAppForm } from "@/client/components/form/useAppForm";
import { useFieldContext } from "@/client/components/form/formContext";
import { Spinner } from "@/client/components/optic";
import { getFieldError } from "@/client/lib/forms";
import { useAuditCapabilities } from "@/client/features/audit/shared";
import { isEveryAppClientAuthMode } from "@/lib/auth-mode";
import { saveCrawlerCredential } from "@/serverFunctions/crawlerAccess";
import {
  isCrawlerAccessExpired,
  parseSignatureExpiry,
} from "@/shared/crawler-access";

export const crawlerCredentialsQueryKey = ["crawler-credentials"];
export const saveCrawlerCredentialMutationKey = ["save-crawler-credential"];

/**
 * CRAWLER_ACCESS_SECRET is optional on Every App and on self-hosts, so the form
 * and the Shopify crawl warning say how to set it instead of failing on save.
 */
export function CrawlerAccessSetupHint() {
  if (isEveryAppClientAuthMode()) {
    return (
      <>
        Un administrador configura <code>CRAWLER_ACCESS_SECRET</code> con{" "}
        <code>
          pnpm everyapp secret set CRAWLER_ACCESS_SECRET --app openseo
        </code>
        .
      </>
    );
  }
  return (
    <>
      Un administrador configura <code>CRAWLER_ACCESS_SECRET</code> con al menos
      32 caracteres aleatorios en el entorno del despliegue y vuelve a
      desplegar.
    </>
  );
}

/** Whether to show the setup hint, once the server has said. */
export function useCrawlerAccessNeedsSetup(projectId: string) {
  return useAuditCapabilities(projectId).data?.canStoreCrawlerAccess === false;
}

const signatureSchema = z.object({
  host: z.string().trim().min(1, "Introduce un dominio."),
  signatureInput: z
    .string()
    .trim()
    .min(1, "Introduce Signature-Input.")
    .refine(
      (value) => !isCrawlerAccessExpired(parseSignatureExpiry(value)),
      "Esta firma ya ha caducado. Crea una nueva en el admin de Shopify.",
    ),
  signature: z.string().trim().min(1, "Introduce Signature."),
});

/**
 * The two values a merchant copies out of Shopify admin. `Signature-Agent` is
 * a constant we add ourselves, so it is not asked for here.
 */
export function CrawlerAccessForm({
  projectId,
  initialHost,
  lockHost = false,
  onSaved,
}: {
  /** The project (website) the signature is stored on. */
  projectId: string;
  initialHost: string;
  lockHost?: boolean;
  onSaved?: () => void;
}) {
  const queryClient = useQueryClient();

  const saveMutation = useMutation({
    mutationKey: saveCrawlerCredentialMutationKey,
    mutationFn: (values: z.infer<typeof signatureSchema>) =>
      saveCrawlerCredential({
        data: { projectId, ...values },
      }),
    onSuccess: async (result) => {
      if ("problem" in result) return;
      await queryClient.invalidateQueries({
        queryKey: crawlerCredentialsQueryKey,
      });
      toast.success(
        `Acceso del rastreador guardado para ${result.credential.host}`,
      );
      onSaved?.();
    },
  });

  const form = useAppForm({
    defaultValues: { host: initialHost, signatureInput: "", signature: "" },
    validationLogic: revalidateLogic(),
    validators: { onDynamic: signatureSchema },
    onSubmit: async ({ value, formApi }) => {
      const result = await saveMutation.mutateAsync(value);
      if ("problem" in result) {
        const { problem } = result;
        formApi.setErrorMap({
          onSubmit: {
            fields: {
              signatureInput:
                problem.reason === "wrong_domain"
                  ? `Esta firma se creó para ${problem.signedHost}, no para ${problem.host}. En el admin de Shopify, crea una firma para ${problem.host}.`
                  : `Shopify no acepta esta firma para ${problem.host}. Comprueba que la creaste para ${problem.host} y que copiaste los dos valores completos.`,
            },
          },
        });
        return;
      }
      formApi.reset({ ...value, signatureInput: "", signature: "" });
    },
  });

  if (useCrawlerAccessNeedsSetup(projectId)) {
    return (
      <p className="text-sm text-(--o-ink-2)">
        Crawler access isn't set up yet. <CrawlerAccessSetupHint />
      </p>
    );
  }

  return (
    <form.AppForm>
      <form.Form className="flex max-w-[520px] flex-col gap-4">
        {!lockHost ? (
          <form.AppField name="host">
            {() => (
              <SignatureField label="Dominio" placeholder="store.example.com" />
            )}
          </form.AppField>
        ) : null}
        <form.AppField name="signatureInput">
          {() => (
            <SignatureField
              label="Signature-Input"
              secret
              placeholder="sig1=(...);expires=..."
            />
          )}
        </form.AppField>
        <form.AppField name="signature">
          {() => (
            <SignatureField
              label="Signature"
              secret
              placeholder="sig1=:...:"
              hint="Shopify también muestra un valor Signature-Agent. No hace falta que lo pegues: OpenSEO lo envía en cada petición."
            />
          )}
        </form.AppField>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <div>
              <button
                type="submit"
                className="o-btn o-btn-primary o-sm"
                disabled={!projectId || isSubmitting}
              >
                {isSubmitting ? <Spinner size="xs" /> : null}
                Guardar firma
              </button>
            </div>
          )}
        </form.Subscribe>
      </form.Form>
    </form.AppForm>
  );
}

/** A label, an Optic text field, then its hint or error 10px below. */
function SignatureField({
  label,
  placeholder,
  hint,
  secret = false,
}: {
  label: string;
  placeholder: string;
  hint?: string;
  secret?: boolean;
}) {
  const field = useFieldContext<string>();
  const id = useId();
  const error = getFieldError(field.state.meta.errors);
  const noteId = error || hint ? `${id}-note` : undefined;
  return (
    <div className="flex flex-col">
      <label
        htmlFor={id}
        className="pb-1.5 text-[13px] leading-5 font-medium text-(--o-ink)"
      >
        {label}
      </label>
      <span
        className="o-field"
        style={
          error ? { boxShadow: "inset 0 0 0 1px var(--o-bad)" } : undefined
        }
      >
        <input
          id={id}
          name={field.name}
          type={secret ? "password" : "text"}
          autoComplete="off"
          spellCheck={false}
          data-ph-mask={secret ? true : undefined}
          required
          // Inline: the field's own rule resets the font.
          style={{ fontFamily: "ui-monospace, 'SF Mono', Menlo, monospace" }}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={noteId}
          value={field.state.value}
          onBlur={field.handleBlur}
          onChange={(event) => field.handleChange(event.target.value)}
        />
      </span>
      {error ? (
        <p
          id={noteId}
          role="alert"
          className="pt-2.5 pl-2.5 text-xs leading-4 text-(--o-bad)"
        >
          {error}
        </p>
      ) : hint ? (
        <p
          id={noteId}
          className="pt-2.5 pl-2.5 text-xs leading-4 text-(--o-ink-2)"
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}
