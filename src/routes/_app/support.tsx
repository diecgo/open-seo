import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowUpRightIcon,
  GithubLogoIcon,
  EnvelopeSimpleIcon,
  ChatsIcon,
} from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { CopyButton, Panel } from "@/client/components/optic";
import { WorkspacePage } from "@/client/features/settings/optic/layout";
import { SUPPORT_EMAIL } from "@/client/lib/support";
import { pageHead } from "@/client/lib/pageHead";

const DISCORD_URL = "https://discord.gg/c9uGs3cFXr";
const GITHUB_URL = "https://github.com/every-app/open-seo";

export const Route = createFileRoute("/_app/support")({
  head: () => pageHead("Ayuda y comunidad"),
  component: SupportPage,
});

function SupportPage() {
  return (
    <WorkspacePage
      title="Ayuda y comunidad"
      description="We're super open to feedback and want to learn how you work, so we can make OpenSEO better."
    >
      <div className="o-ws-channels">
        <Channel
          icon={<EnvelopeSimpleIcon aria-hidden />}
          title="Email"
          description="Envíanos ideas, problemas, dudas o comentarios directamente."
          action={
            <CopyButton
              value={SUPPORT_EMAIL}
              label={SUPPORT_EMAIL}
              successMessage="Email copiado al portapapeles"
              size="md"
            />
          }
        />
        <Channel
          icon={<ChatsIcon aria-hidden />}
          title="Discord"
          description="Pide ayuda, comparte ideas y aprende de la comunidad."
          href={DISCORD_URL}
          cta="Únete al Discord"
        />
        <Channel
          icon={<GithubLogoIcon aria-hidden />}
          title="GitHub Issues"
          description="Informa de errores o pide funciones en GitHub."
          href={`${GITHUB_URL}/issues`}
          cta="Abrir una incidencia"
        />
      </div>
    </WorkspacePage>
  );
}

/** One way to reach us: what it's for, then the one action. */
function Channel({
  icon,
  title,
  description,
  action,
  href,
  cta,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  href?: string;
  cta?: string;
}) {
  return (
    <Panel className="o-ws-channel" as="article">
      <span className="o-ws-channel-ic">{icon}</span>
      <h2 className="o-panel-title">{title}</h2>
      <p>{description}</p>
      <div className="o-ws-channel-act">
        {href ? (
          <a
            className="o-btn o-btn-secondary"
            href={href}
            target="_blank"
            rel="noreferrer"
          >
            {cta}
            <ArrowUpRightIcon aria-hidden />
          </a>
        ) : (
          action
        )}
      </div>
    </Panel>
  );
}
