import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PencilSimpleIcon } from "@phosphor-icons/react";
import { useAppForm } from "@/client/components/form/useAppForm";
import {
  cleanKeywords,
  KeywordFields,
} from "@/client/components/KeywordFields";
import { QueryError } from "@/client/components/QueryState";
import { Btn, GlassDialog } from "@/client/components/optic";
import { keywordSuggestionsQueryOptions } from "@/client/features/keywords/page/KeywordSuggestions";
import { updateAiResearchKeywords } from "@/serverFunctions/ai-visibility";
import { MAX_AI_RESEARCH_KEYWORDS } from "@/types/schemas/aiPromptResearch";
import { aiResearchKeywordsQueryOptions } from "./shared";

/** "Editar" button and dialog for the Relevant keywords list. */
export function EditResearchKeywordsButton({
  projectId,
  saved,
}: {
  projectId: string;
  /** The keywords the list holds besides the tracker's topics. */
  saved: string[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="o-btn o-btn-quiet o-sm"
        onClick={() => setOpen(true)}
      >
        <PencilSimpleIcon aria-hidden />
        Editar palabras clave
      </button>
      {open ? (
        <EditResearchKeywordsDialog
          projectId={projectId}
          saved={saved}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

function EditResearchKeywordsDialog({
  projectId,
  saved,
  onClose,
}: {
  projectId: string;
  saved: string[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const save = useMutation({
    // Replacing every saved keyword keeps the order of the fields.
    mutationFn: (keywords: string[]) =>
      updateAiResearchKeywords({
        data: { projectId, remove: saved, add: keywords },
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(
        aiResearchKeywordsQueryOptions(projectId).queryKey,
        data,
      );
      // Keyword Research suggests the saved keywords too.
      void queryClient.invalidateQueries({
        queryKey: keywordSuggestionsQueryOptions(projectId).queryKey,
      });
      onClose();
    },
  });
  const form = useAppForm({
    defaultValues: { keywords: saved.length ? saved : [""] },
    onSubmit: async ({ value }) => {
      await save.mutateAsync(cleanKeywords(value.keywords));
    },
  });
  return (
    <GlassDialog
      title="Editar palabras clave"
      closeButton
      onClose={onClose}
      actions={
        <>
          <Btn variant="secondary" disabled={save.isPending} onClick={onClose}>
            Cancelar
          </Btn>
          <Btn
            type="submit"
            form="research-keywords"
            variant="primary"
            pending={save.isPending}
          >
            Guardar palabras clave
          </Btn>
        </>
      }
    >
      <form.AppForm>
        <form.Form id="research-keywords">
          <form.Field name="keywords">
            {(field) => (
              <KeywordFields
                value={field.state.value}
                onChange={field.handleChange}
                label="Palabras clave"
                description="Los temas de tu rastreador siempre aparecen y no se editan aquí."
                placeholder="p. ej., zapatillas de running"
                max={MAX_AI_RESEARCH_KEYWORDS}
                maxLength={100}
              />
            )}
          </form.Field>
        </form.Form>
      </form.AppForm>
      {save.isError && (
        <QueryError
          error={save.error}
          fallback="No se pudieron guardar estas palabras clave."
        />
      )}
    </GlassDialog>
  );
}
