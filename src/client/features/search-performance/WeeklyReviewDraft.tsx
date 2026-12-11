import { fmtPosition } from "@/client/components/optic";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { QueryError } from "@/client/components/QueryState";
import { Button } from "@/client/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/client/components/ui/dialog";
import { Input } from "@/client/components/ui/input";
import { Textarea } from "@/client/components/ui/textarea";
import {
  reportsQueryKey,
  reportTemplatesQueryKey,
} from "@/client/features/reports/shared";
import { listReportTemplates } from "@/serverFunctions/reportTemplates";
import { saveWeeklyReviewDraft } from "@/serverFunctions/reports";
import { REPORT_MAX_TITLE_CHARS } from "@/types/schemas/reports";
import type { Report } from "./SearchPerformanceColumns";

export function WeeklyReviewDraft({
  projectId,
  range,
  rows,
  onClose,
}: {
  projectId: string;
  range: Report["range"];
  rows: Report["strikingDistance"];
  onClose: () => void;
}) {
  const [title, setTitle] = useState(
    `Borrador · Revisión SEO semanal · ${range.endDate}`,
  );
  const [body, setBody] = useState(() =>
    [
      `Periodo de Search Console: ${range.startDate} – ${range.endDate}`,
      "",
      "Consultas seleccionadas",
      ...rows.map(
        (row) =>
          `• ${row.query} · ${row.impressions} impresiones · ${row.clicks} clics · posición ${fmtPosition(row.position)}\n  ${row.page}`,
      ),
      "",
      "Acciones y seguimiento",
      "",
    ].join("\n"),
  );
  const [templateId, setTemplateId] = useState("");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const templates = useQuery({
    queryKey: reportTemplatesQueryKey(projectId),
    queryFn: () => listReportTemplates({ data: { projectId } }),
    staleTime: 0,
  });
  const template = templates.data?.templates.find(
    (item) => item.id === templateId,
  );
  const draftText = template
    ? `${body.trimEnd()}\n\nInstrucciones de la plantilla «${template.name}»\n${template.instructions}`
    : body;
  const save = useMutation({
    meta: { errorToast: false },
    mutationFn: async () => {
      const result = await saveWeeklyReviewDraft({
        data: { projectId, title, body: draftText, templateId: template?.id },
      });
      if (!result.ok) throw new Error(result.message);
      return result;
    },
    onSuccess: ({ reportId }) => {
      void queryClient.invalidateQueries({
        queryKey: reportsQueryKey(projectId),
      });
      onClose();
      void navigate({
        to: "/p/$projectId/reports/$reportId",
        params: { projectId, reportId },
      });
    },
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !save.isPending) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Revisión SEO semanal</DialogTitle>
          <DialogDescription>
            Prepara un borrador con el periodo y las consultas seleccionadas.
          </DialogDescription>
        </DialogHeader>
        <label className="grid gap-1">
          Título
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={REPORT_MAX_TITLE_CHARS}
          />
        </label>
        {templates.data?.templates.length ? (
          <label className="grid gap-1">
            Plantilla para el agente
            <select
              className="rounded-lg border border-input bg-background p-2"
              value={templateId}
              onChange={(event) => setTemplateId(event.target.value)}
            >
              <option value="">Sin plantilla</option>
              {templates.data.templates.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="grid gap-1">
          Borrador
          <Textarea
            rows={9}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={60_000}
          />
        </label>
        {template ? (
          <details className="text-sm text-muted-foreground">
            <summary className="cursor-pointer">
              Instrucciones de la plantilla
            </summary>
            <p className="mt-1 whitespace-pre-wrap">{template.instructions}</p>
          </details>
        ) : null}
        {save.isError ? (
          <QueryError
            error={save.error}
            fallback="No se ha podido guardar el borrador"
          />
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={!body.trim()}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(`${title}\n\n${draftText}`);
                toast.success("Borrador copiado");
              } catch {
                toast.error("No se ha podido copiar el borrador");
              }
            }}
          >
            Copiar para mi agente
          </Button>
          <Button
            type="button"
            pending={save.isPending}
            disabled={
              !body.trim() || !title.trim() || draftText.length > 60_000
            }
            onClick={() => save.mutate()}
          >
            Guardar borrador en Informes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
