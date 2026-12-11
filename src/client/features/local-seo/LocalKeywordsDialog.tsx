import { useMutation, useQueryClient } from "@tanstack/react-query";
import { WarningIcon } from "@phosphor-icons/react";
import { cleanKeywords } from "@/client/components/KeywordFields";
import { useAppForm } from "@/client/components/form/useAppForm";
import { GlassDialog, Spinner } from "@/client/components/optic";
import { getStandardErrorMessage } from "@/client/lib/error-messages";
import {
  MAX_LOCAL_KEYWORD_LENGTH,
  MAX_LOCAL_KEYWORDS,
} from "@/types/schemas/local-seo";
import { updateLocalKeywords } from "@/serverFunctions/local-seo";
import { KeywordList } from "./LocalFields";
import { plural } from "./LocalParts";

export function LocalKeywordsDialog({
  projectId,
  trackerId,
  keywords,
  points,
  onClose,
}: {
  projectId: string;
  trackerId: string;
  keywords: { keyword: string }[];
  /** Grid points, to say what each check will run. */
  points: number;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (terms: string[]) =>
      updateLocalKeywords({ data: { projectId, trackerId, keywords: terms } }),
    // The error shows inside the dialog.
    meta: { errorToast: false },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["localSeo", projectId],
      });
      onClose();
    },
  });
  const form = useAppForm({
    defaultValues: {
      keywords: keywords.length ? keywords.map((row) => row.keyword) : [""],
    },
    onSubmit: async ({ value }) => {
      await save
        .mutateAsync(cleanKeywords(value.keywords))
        .catch(() => undefined);
    },
  });
  return (
    <GlassDialog
      className="o-area-local-seo"
      title={
        keywords.length ? "Editar palabras clave" : "Añadir palabras clave"
      }
      description="Cada comprobación busca todas las palabras clave en todos los puntos. Los resultados de las palabras clave quitadas se conservan."
      onClose={onClose}
      busy={save.isPending}
      note={
        <form.Subscribe
          selector={(state) => cleanKeywords(state.values.keywords).length}
        >
          {(count) =>
            count
              ? `Cada comprobación: ${plural(count * points, "búsqueda")}.`
              : null
          }
        </form.Subscribe>
      }
      actions={
        <>
          <button
            type="button"
            className="o-btn o-btn-quiet"
            disabled={save.isPending}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="local-keywords"
            className="o-btn o-btn-primary"
            disabled={save.isPending}
          >
            {save.isPending ? <Spinner size="xs" /> : null}
            Guardar palabras clave
          </button>
        </>
      }
    >
      <form.AppForm>
        <form.Form id="local-keywords" className="o-ls-form">
          <form.Field name="keywords">
            {(field) => (
              <KeywordList
                label="Palabras clave que seguir"
                placeholder="p. ej. pizza a domicilio"
                max={MAX_LOCAL_KEYWORDS}
                maxLength={MAX_LOCAL_KEYWORD_LENGTH}
                value={field.state.value}
                onChange={field.handleChange}
              />
            )}
          </form.Field>
        </form.Form>
      </form.AppForm>
      {save.isError ? (
        <p className="o-error-strip o-ls-strip" role="alert">
          <WarningIcon aria-hidden />
          <span>
            {getStandardErrorMessage(
              save.error,
              "No se pudieron guardar estas palabras clave.",
            )}
          </span>
        </p>
      ) : null}
    </GlassDialog>
  );
}
