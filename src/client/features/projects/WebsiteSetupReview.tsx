import { useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { Link } from "@tanstack/react-router";
import { PlusIcon } from "@phosphor-icons/react";
import { Btn, Panel } from "@/client/components/optic";
import {
  WebsiteCompetitorRow,
  type WebsiteCompetitor,
} from "./WebsiteCompetitorRow";
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/client/components/ui/field";
import { Input } from "@/client/components/ui/input";
import { Note } from "@/client/features/settings/optic/layout";
import type {
  SaveProjectWebsiteSetup,
  WebsiteResearch,
} from "@/types/schemas/projectWebsite";

export function WebsiteSetupReview({
  projectId,
  research,
  saving,
  error,
  onSave,
  onBack,
}: {
  projectId: string;
  research: WebsiteResearch;
  saving: boolean;
  error: boolean;
  onSave: (accepted: Omit<SaveProjectWebsiteSetup, "projectId">) => void;
  /** Omit when there is no earlier step to return to. */
  onBack?: () => void;
}) {
  const [brandName, setBrandName] = useState(research.name);
  const [competitors, setCompetitors] = useState<WebsiteCompetitor[]>(
    research.competitors.map(({ name, domain, notes }) => ({
      id: uuidv4(),
      name,
      domain,
      notes,
    })),
  );
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <Panel as="div" className="o-setup o-setup-wide">
      <form
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          onSave({
            name: brandName.trim(),
            domain: research.domain,
            overview: research.overview,
            suggestedTopics: research.suggestedTopics,
            suggestedKeywords: research.suggestedKeywords,
            competitors: competitors.map(({ name, domain, notes }) => ({
              name,
              domain,
              notes,
            })),
          });
        }}
      >
        <div>
          <h1 className="o-setup-title">
            {research.preserveCompetitors
              ? "Completa la configuración del proyecto"
              : "Edita tu marca y tus competidores"}
          </h1>
          <p className="o-setup-lede">
            Puedes editar tu{" "}
            <Link to="/p/$projectId/context" params={{ projectId }}>
              contexto del proyecto
            </Link>{" "}
            cuando quieras.
          </p>
        </div>
        <fieldset disabled={saving} className="min-w-0 space-y-5">
          <Field>
            <FieldLabel htmlFor="setup-brand-name">Nombre de marca</FieldLabel>
            <Input
              id="setup-brand-name"
              value={brandName}
              onChange={(event) => setBrandName(event.target.value)}
              maxLength={120}
              required
            />
            <FieldDescription>
              Buscamos este nombre en las respuestas de IA.
            </FieldDescription>
          </Field>
          {research.preserveCompetitors ? (
            <p className="o-setup-lede">
              Usaremos los competidores que ya tienes guardados en el contexto
              del proyecto.
            </p>
          ) : (
            <div className="o-setup-table">
              <table>
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Web</th>
                    <th>
                      <span className="sr-only">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {competitors.map((competitor, index) => (
                    <WebsiteCompetitorRow
                      key={competitor.id}
                      competitor={competitor}
                      index={index}
                      editing={editing === competitor.id}
                      onChange={(changed) =>
                        setCompetitors(
                          competitors.map((row) =>
                            row.id === changed.id ? changed : row,
                          ),
                        )
                      }
                      onEdit={() =>
                        setEditing(
                          editing === competitor.id ? null : competitor.id,
                        )
                      }
                      onRemove={() =>
                        setCompetitors(
                          competitors.filter((row) => row.id !== competitor.id),
                        )
                      }
                    />
                  ))}
                  <tr>
                    <td colSpan={3} className="text-right">
                      <Btn
                        variant="quiet"
                        size="sm"
                        icon={<PlusIcon aria-hidden />}
                        disabled={competitors.length >= 100}
                        onClick={() => {
                          const id = uuidv4();
                          setCompetitors([
                            ...competitors,
                            { id, name: "", domain: "", notes: "" },
                          ]);
                          setEditing(id);
                        }}
                      >
                        Añadir competidor
                      </Btn>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          {error && (
            <Note tone="bad">
              No hemos podido guardar tu proyecto. Revisa los nombres y las webs
              de los competidores y vuelve a intentarlo.
            </Note>
          )}
          <div className="flex items-center justify-between gap-3">
            {onBack ? <Btn onClick={onBack}>Volver</Btn> : <span />}
            <Btn
              type="submit"
              variant="primary"
              pending={saving}
              disabled={
                !brandName.trim() ||
                competitors.some(
                  (row) => !row.name.trim() || !row.domain.trim(),
                )
              }
            >
              Continuar
            </Btn>
          </div>
        </fieldset>
      </form>
    </Panel>
  );
}
