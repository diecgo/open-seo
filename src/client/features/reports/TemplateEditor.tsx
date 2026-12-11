import { useEffect, useId, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { revalidateLogic, useStore } from "@tanstack/react-form";
import { useMutation } from "@tanstack/react-query";
import { PlusIcon, TrashIcon } from "@phosphor-icons/react";
import { toast } from "sonner";
import { z } from "zod";
import { Panel, PanelHead, Spinner } from "@/client/components/optic";
import { useAppForm } from "@/client/components/form/useAppForm";
import { getFieldError } from "@/client/lib/forms";
import { captureClientEvent } from "@/client/lib/posthog";
import { formatRelativeTime } from "@/client/lib/relative-time";
import { saveReportTemplate } from "@/serverFunctions/reportTemplates";
import {
  REPORT_TEMPLATE_MAX_DESCRIPTION_CHARS,
  REPORT_TEMPLATE_MAX_INSTRUCTIONS_CHARS,
  REPORT_TEMPLATE_MAX_NAME_CHARS,
  type ReportTemplate,
} from "@/types/schemas/report-templates";
import { Field, TextArea, TextInput } from "./fields";
import { fullDate } from "./format";

// Shape, plus the one rule the page can check itself: names are unique in a
// project, ignoring case, as the service enforces. Any other refusal comes back
// from the service and shows under the form.
function formSchema(takenNames: Set<string>) {
  return z.object({
    name: z
      .string()
      .trim()
      .min(1, "Ponle un nombre a la plantilla.")
      .refine(
        (name) => !takenNames.has(name.toLowerCase()),
        "Ya hay otra plantilla con este nombre en el proyecto.",
      ),
    description: z
      .string()
      .trim()
      .min(1, "Indica en una línea cuándo usar esta plantilla."),
    instructions: z
      .string()
      .trim()
      .min(1, "Indica para quién es el informe y qué secciones tiene."),
  });
}
type Values = z.infer<ReturnType<typeof formSchema>>;

const INSTRUCTIONS_PLACEHOLDER = `Público: el responsable de marketing del cliente, sin perfil técnico.
Secciones, en orden: Dónde estamos / Qué hicimos este mes / Qué se movió / Qué esperar.
Tono: claro y seguro. Explica cada término SEO. Sin exclamaciones.
Firma como: Acme SEO
Acento: #1C4ED8`;

/**
 * The lines a good brief has, from the placeholder above. Each one the
 * instructions lack is offered as a chip that starts the line.
 */
const OUTLINE = [
  { label: "Público", start: "Público: " },
  { label: "Secciones", start: "Secciones, en orden: " },
  { label: "Tono", start: "Tono: " },
  { label: "Firma", start: "Firma como: " },
  { label: "Color de acento", start: "Acento: #" },
];

const hasLine = (text: string, start: string) => {
  const key = start.split(/[,:]/)[0].toLowerCase();
  return text
    .split("\n")
    .some((line) => line.trim().toLowerCase().startsWith(key));
};

export function TemplateEditor({
  projectId,
  template,
  otherNames,
  onDirtyChange,
  onSaved,
  onCancelNew,
  onDelete,
}: {
  projectId: string;
  /** The template being edited, or undefined for a new one. */
  template?: ReportTemplate;
  /** The project's other template names, which this one may not reuse. */
  otherNames: string[];
  onDirtyChange: (dirty: boolean) => void;
  onSaved: (templateId: string) => Promise<void>;
  /** Leaves a new, unsaved template, when there are others to go back to. */
  onCancelNew?: () => void;
  onDelete?: () => void;
}) {
  const id = useId();
  const instructionsRef = useRef<HTMLTextAreaElement>(null);
  const initial: Values = {
    name: template?.name ?? "",
    description: template?.description ?? "",
    instructions: template?.instructions ?? "",
  };

  const saveMutation = useMutation({
    // Shown under the form, beside the button that failed.
    meta: { errorToast: false },
    // A refusal (duplicate name, the cap) comes back as `{ ok: false }`
    // rather than an error, because thrown errors reach the client stripped
    // to their code.
    mutationFn: async (values: Values) => {
      const result = await saveReportTemplate({
        data: { projectId, templateId: template?.id, ...values },
      });
      if (!result.ok) throw new Error(result.message);
      return result;
    },
    onSuccess: async (result) => {
      captureClientEvent("report_template:saved", {
        project_id: projectId,
        is_update: !result.created,
        source: "app",
      });
      toast.success(result.created ? "Plantilla creada" : "Plantilla guardada");
      await onSaved(result.templateId);
    },
  });

  const form = useAppForm({
    defaultValues: initial,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: formSchema(
        new Set(otherNames.map((name) => name.toLowerCase())),
      ),
    },
    onSubmit: ({ value }) =>
      saveMutation.mutateAsync({
        name: value.name.trim(),
        description: value.description.trim(),
        instructions: value.instructions.trim(),
      }),
  });

  const values = useStore(form.store, (state) => state.values);
  const dirty =
    values.name.trim() !== initial.name ||
    values.description.trim() !== initial.description ||
    values.instructions.trim() !== initial.instructions;
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

  const missing = OUTLINE.filter(
    (item) => !hasLine(values.instructions, item.start),
  );
  const addLine = (start: string) => {
    const current = form.getFieldValue("instructions");
    const next = `${current.replace(/\s+$/, "")}${current.trim() ? "\n" : ""}${start}`;
    form.setFieldValue("instructions", next);
    requestAnimationFrame(() => {
      const el = instructionsRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(next.length, next.length);
    });
  };

  const isNew = !template;
  const errorMessage = saveMutation.isError
    ? saveMutation.error instanceof Error && saveMutation.error.message
      ? saveMutation.error.message
      : "No se ha podido guardar la plantilla. Vuelve a intentarlo."
    : null;

  return (
    <Panel className="o-tp-editor" labelledBy={`${id}-title`}>
      <form.AppForm>
        <form.Form className="o-tp-form">
          <PanelHead
            id={`${id}-title`}
            title={isNew ? "Nueva plantilla" : template.name}
            actions={
              onDelete ? (
                <button
                  type="button"
                  className="o-btn o-btn-quiet o-sm"
                  onClick={onDelete}
                >
                  <TrashIcon aria-hidden />
                  Eliminar
                </button>
              ) : null
            }
          >
            {template ? (
              <span className="o-tp-when" title={fullDate(template.updatedAt)}>
                Actualizada {formatRelativeTime(template.updatedAt)}
              </span>
            ) : null}
          </PanelHead>

          <div className="o-tp-fields">
            <form.Field name="name">
              {(field) => {
                const error = getFieldError(field.state.meta.errors);
                return (
                  <Field
                    id={`${id}-name`}
                    label="Nombre"
                    error={error}
                    count={{
                      value: field.state.value.length,
                      max: REPORT_TEMPLATE_MAX_NAME_CHARS,
                    }}
                  >
                    <TextInput
                      id={`${id}-name`}
                      name={field.name}
                      value={field.state.value}
                      placeholder="p. ej., Seguimiento mensual del cliente"
                      maxLength={REPORT_TEMPLATE_MAX_NAME_CHARS}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error ? `${id}-name-hint` : undefined}
                      onBlur={field.handleBlur}
                      onChange={(event) =>
                        field.handleChange(event.target.value)
                      }
                    />
                  </Field>
                );
              }}
            </form.Field>

            <form.Field name="description">
              {(field) => {
                const error = getFieldError(field.state.meta.errors);
                return (
                  <Field
                    id={`${id}-description`}
                    label="Cuándo usarla"
                    hint="Una línea. Es lo que lee el agente para decidir si esta plantilla encaja."
                    error={error}
                    count={{
                      value: field.state.value.length,
                      max: REPORT_TEMPLATE_MAX_DESCRIPTION_CHARS,
                    }}
                  >
                    <TextInput
                      id={`${id}-description`}
                      name={field.name}
                      value={field.state.value}
                      placeholder="p. ej., La actualización mensual que enviamos a los clientes con cuota fija."
                      maxLength={REPORT_TEMPLATE_MAX_DESCRIPTION_CHARS}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={`${id}-description-hint`}
                      onBlur={field.handleBlur}
                      onChange={(event) =>
                        field.handleChange(event.target.value)
                      }
                    />
                  </Field>
                );
              }}
            </form.Field>

            <form.Field name="instructions">
              {(field) => {
                const error = getFieldError(field.state.meta.errors);
                return (
                  <Field
                    id={`${id}-instructions`}
                    label="Instrucciones"
                    meta={
                      missing.length > 0 ? (
                        <span className="o-tp-outline">
                          <span>Añadir una línea</span>
                          {missing.map((item) => (
                            <button
                              key={item.label}
                              type="button"
                              className="o-tp-line"
                              onClick={() => addLine(item.start)}
                            >
                              <PlusIcon aria-hidden />
                              {item.label}
                            </button>
                          ))}
                        </span>
                      ) : null
                    }
                    hint={
                      <>
                        La voz de marca de todo el proyecto está en{" "}
                        <Link
                          className="o-tp-link"
                          to="/p/$projectId/context"
                          params={{ projectId }}
                          hash="writing_preferences"
                        >
                          Contexto › Preferencias de redacción
                        </Link>
                        .
                      </>
                    }
                    error={error}
                    count={{
                      value: field.state.value.length,
                      max: REPORT_TEMPLATE_MAX_INSTRUCTIONS_CHARS,
                    }}
                  >
                    <TextArea
                      ref={instructionsRef}
                      id={`${id}-instructions`}
                      name={field.name}
                      className="o-tp-brief"
                      value={field.state.value}
                      placeholder={INSTRUCTIONS_PLACEHOLDER}
                      maxLength={REPORT_TEMPLATE_MAX_INSTRUCTIONS_CHARS}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={`${id}-instructions-hint`}
                      onBlur={field.handleBlur}
                      onChange={(event) =>
                        field.handleChange(event.target.value)
                      }
                    />
                  </Field>
                );
              }}
            </form.Field>
          </div>

          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(submitting) => (
              <footer className="o-tp-foot">
                {errorMessage ? (
                  <p className="o-tp-error" role="alert">
                    {errorMessage}
                  </p>
                ) : dirty ? (
                  <p className="o-tp-unsaved">
                    <i aria-hidden />
                    Cambios sin guardar
                  </p>
                ) : null}
                <span className="o-grow" />
                {isNew && onCancelNew ? (
                  <button
                    type="button"
                    className="o-btn o-btn-quiet"
                    disabled={submitting}
                    onClick={onCancelNew}
                  >
                    Cancelar
                  </button>
                ) : !isNew && dirty ? (
                  <button
                    type="button"
                    className="o-btn o-btn-quiet"
                    disabled={submitting}
                    onClick={() => {
                      saveMutation.reset();
                      form.reset(initial);
                    }}
                  >
                    Descartar cambios
                  </button>
                ) : null}
                <button
                  type="submit"
                  className="o-btn o-btn-primary"
                  disabled={submitting || !dirty}
                >
                  {submitting ? <Spinner size="xs" /> : null}
                  {isNew ? "Crear plantilla" : "Guardar cambios"}
                </button>
              </footer>
            )}
          </form.Subscribe>
        </form.Form>
      </form.AppForm>
    </Panel>
  );
}
