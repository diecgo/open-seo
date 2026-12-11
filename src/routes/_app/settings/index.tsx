import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { MonitorIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";
import { btnClass, Seg } from "@/client/components/optic";
import { ApiKeySettings } from "@/client/features/settings/ApiKeySettings";
import { CurrencySetting } from "@/client/features/settings/CurrencySetting";
import { DistanceUnitSetting } from "@/client/features/settings/DistanceUnitSetting";
import { everyAppAccountQueryOptions } from "@/client/features/every-app/everyAppAccountQueries";
import { ImportFromSelfHosted } from "@/client/features/every-app/ImportFromSelfHosted";
import { MoveToEveryAppSettings } from "@/client/features/every-app/MoveToEveryAppSettings";
import { DeleteAccountSettings } from "@/client/features/settings/DeleteAccountSettings";
import { McpConnectionsSettings } from "@/client/features/settings/McpConnectionsSettings";
import { PrivacySettings } from "@/client/features/settings/PrivacySettings";
import { Row, Section } from "@/client/features/settings/optic/layout";
import { type ThemePreference, useThemePreference } from "@/client/lib/theme";
import {
  isEveryAppClientAuthMode,
  isHostedClientAuthMode,
  usesBetterAuthClient,
} from "@/lib/auth-mode";
import { version } from "../../../../package.json";

export const Route = createFileRoute("/_app/settings/")({
  component: PersonalSettings,
});

function PersonalSettings() {
  const isHosted = isHostedClientAuthMode();
  // API keys need Better Auth accounts (hosted or the standalone Docker
  // edition); the analytics choices only exist on hosted.
  const hasAccounts = usesBetterAuthClient();
  return (
    <>
      <Section title="Apariencia">
        <Row label="Tema">
          <ThemeSeg />
        </Row>
        <DistanceUnitSetting />
        <CurrencySetting />
      </Section>

      {isEveryAppClientAuthMode() ? <EveryAppSettings /> : null}

      {isHosted ? <McpConnectionsSettings /> : null}

      {hasAccounts ? <ApiKeySettings /> : null}

      {isHosted || isEveryAppClientAuthMode() ? null : (
        <MoveToEveryAppSettings />
      )}

      {isHosted ? (
        <PrivacySettings />
      ) : (
        <Section title="Acerca de">
          <Row label="Versión">
            <span className="o-ws-faint o-tnum">v{version}</span>
          </Row>
        </Section>
      )}

      {isHosted ? <DeleteAccountSettings /> : null}
    </>
  );
}

const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  Icon: typeof SunIcon;
}[] = [
  { value: "system", label: "Sistema", Icon: MonitorIcon },
  { value: "light", label: "Claro", Icon: SunIcon },
  { value: "dark", label: "Oscuro", Icon: MoonIcon },
];

function ThemeSeg() {
  const { themePreference, setThemePreference } = useThemePreference();
  return (
    <Seg
      label="Tema"
      value={themePreference}
      onChange={setThemePreference}
      options={THEME_OPTIONS.map(({ value, label, Icon }) => ({
        value,
        label: (
          <span className="o-ws-seg-opt">
            <Icon aria-hidden />
            {label}
          </span>
        ),
      }))}
    />
  );
}

// Behind an Every App gateway, which owns the account, the team and the AI
// connections: say so, link back, and take a move from a self-hosted install.
function EveryAppSettings() {
  const { data: account } = useQuery(everyAppAccountQueryOptions());
  return (
    <Section title="Every App">
      <Row
        label="Cuenta y equipo"
        description="Tu cuenta, tu equipo y tus conexiones de IA se gestionan en Every App."
      >
        {account?.gatewayUrl ? (
          <a className={btnClass("secondary", "sm")} href={account.gatewayUrl}>
            Abrir Every App
          </a>
        ) : null}
      </Row>
      <ImportFromSelfHosted />
    </Section>
  );
}
