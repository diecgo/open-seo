import {
  ArrowSquareOutIcon,
  ChatCenteredIcon,
  ArrowClockwiseIcon,
} from "@phosphor-icons/react";
import { Button } from "@/client/components/ui/button";
import { safeHttpUrl } from "@/shared/safe-url";
import type { SearchConsoleData } from "@/shared/mcp-contracts";
import type { WidgetHost } from "./host";

export function SearchConsoleConnection({
  host,
  data,
}: {
  host: WidgetHost;
  data: SearchConsoleData;
}) {
  const input = host.snapshot!.context.arguments;
  const busy = host.busy;
  const conversation = host.conversation;
  const connectUrl = safeHttpUrl(data.connectUrl);
  const setupUrl = safeHttpUrl(data.setupDocsUrl);
  const connection = data.reason === "not_connected" || data.connectionRequired;
  return (
    <section className="space-y-4 rounded-xl border border-border bg-card p-5">
      <div>
        <h1 className="text-xl font-semibold">
          {setupUrl
            ? "Configura Google Search Console"
            : connection
              ? "Conecta Google Search Console"
              : "No se han podido cargar los datos de Search Console"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {setupUrl
            ? "Esta instancia autoalojada de OpenSEO necesita configurar Google OAuth antes de que puedas conectar una propiedad."
            : connection
              ? "Conecta Google y elige una propiedad de Search Console en OpenSEO. Después vuelve aquí y comprueba la conexión. Tu inicio de sesión de Google se queda en OpenSEO."
              : host.snapshot?.text}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(connectUrl || setupUrl) && (
          <Button
            disabled={busy}
            onClick={() => host.open((setupUrl ?? connectUrl)!)}
          >
            {setupUrl
              ? "Instrucciones de configuración"
              : connection
                ? "Conectar en OpenSEO"
                : "Comprobar la conexión en OpenSEO"}
            <ArrowSquareOutIcon />
          </Button>
        )}
        <Button
          variant="outline"
          pending={busy}
          onClick={() => host.call(host.snapshot!.context)}
        >
          <ArrowClockwiseIcon />
          {connection ? "Comprobar conexión" : "Reintentar"}
        </Button>
      </div>
      {conversation && (
        <div className="border-t border-border pt-4">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() =>
              conversation.ask(
                "Help me research Google search results for this OpenSEO project. Ask me which keyword and market to use first.",
                { projectId: input.projectId },
              )
            }
          >
            <ChatCenteredIcon />
            Investigar una palabra clave
          </Button>
        </div>
      )}
    </section>
  );
}
