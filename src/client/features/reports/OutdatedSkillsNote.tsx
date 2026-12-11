import { InfoIcon } from "@phosphor-icons/react";

/**
 * The agent saved this report in the format an old `seo-report` skill copy
 * carries. Only the person can update their skills, so the page says so.
 */
export function OutdatedSkillsNote() {
  return (
    <div className="o-rd-note" role="note">
      <InfoIcon aria-hidden />
      <span>
        Este informe usa un formato antiguo porque las skills de OpenSEO que lo
        escribieron no están actualizadas.
      </span>
      <a
        className="o-btn o-btn-quiet o-sm"
        href="https://openseo.so/docs/agent-setup#update-your-skills"
        target="_blank"
        rel="noreferrer"
      >
        Actualizar skills
      </a>
    </div>
  );
}
