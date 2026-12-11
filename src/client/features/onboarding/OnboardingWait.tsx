import { Spinner } from "@/client/components/optic";

/** "Comprobando…" while a step loads what it needs. */
export function OnboardingWait() {
  return (
    <p className="o-ob-wait">
      <Spinner size="xs" label="Comprobando…" />
      <span aria-hidden>Comprobando…</span>
    </p>
  );
}
