import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useApp, type App } from "@modelcontextprotocol/ext-apps/react";
import { safeHttpUrl } from "@/shared/safe-url";
import {
  widgetSnapshotSchema,
  type WidgetContext,
  type WidgetSnapshot,
} from "@/shared/mcp-contracts";
import type { WidgetHost } from "./host";

type ToolResult = Awaited<ReturnType<App["callServerTool"]>>;

function resultText(result: ToolResult): string {
  return (result.content ?? [])
    .flatMap((item) => (item.type === "text" ? [item.text] : []))
    .join("\n");
}

function readSnapshot(
  result: ToolResult,
  context: WidgetContext,
): WidgetSnapshot {
  if (result.isError)
    throw new Error(resultText(result) || "La solicitud a OpenSEO ha fallado.");
  return {
    context,
    data: widgetSnapshotSchema.shape.data.parse(result.structuredContent),
    text: resultText(result),
  };
}

function theme(value: string | undefined) {
  document.documentElement.dataset.theme =
    value === "dark" ? "openseo-dark" : "openseo";
}

export function useMcpHost(): WidgetHost {
  const [snapshot, setSnapshot] = useState<WidgetSnapshot>();
  const [hostError, setHostError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const { app, isConnected, error } = useApp({
    appInfo: { name: "OpenSEO", version: "1.0.0" },
    capabilities: {},
    onAppCreated: (host) => {
      host.addEventListener("toolresult", (result) => {
        setNotice(undefined);
        try {
          if (result.isError)
            throw new Error(
              resultText(result) || "La solicitud a OpenSEO ha fallado.",
            );
          setSnapshot(widgetSnapshotSchema.parse(result._meta?.openSeoWidget));
          setHostError(undefined);
        } catch (cause) {
          setHostError(
            cause instanceof Error
              ? cause.message
              : "No se ha podido leer el resultado de OpenSEO.",
          );
        }
      });
      host.addEventListener("toolcancelled", () =>
        setHostError("Se ha cancelado la solicitud."),
      );
      host.addEventListener("hostcontextchanged", (context) =>
        theme(context.theme),
      );
    },
  });
  useEffect(() => {
    if (isConnected) theme(app?.getHostContext()?.theme);
  }, [app, isConnected]);
  const hostInfo = isConnected ? app?.getHostVersion() : undefined;
  const clientName = hostInfo?.title?.trim() || hostInfo?.name.trim();

  const action = useMutation({
    mutationFn: async (run: (host: App) => Promise<void>) => {
      if (!app || !isConnected)
        throw new Error(
          "La conexión del cliente no está lista. Vuelve a intentarlo.",
        );
      setNotice(undefined);
      await run(app);
    },
  });

  const call = (context: WidgetContext, onSuccess?: () => void) =>
    action.mutate(
      async (host) => {
        const result = await host.callServerTool({
          name: context.tool,
          arguments: context.arguments,
        });
        const next = readSnapshot(result, context);
        // Preserve the current table and navigation when a GSC refresh fails.
        if (snapshot?.data.ok === true && next.data.ok === false)
          throw new Error(
            next.text ||
              "No se han podido actualizar los datos de Search Console.",
          );
        setSnapshot(next);
        setHostError(undefined);
      },
      { onSuccess },
    );

  const open = (href: string) =>
    action.mutate(async (host) => {
      // MCP Apps use the host to open links, with SafeExternalLink's validator.
      const url = safeHttpUrl(href);
      if (!url) throw new Error("OpenSEO ha devuelto un enlace no válido.");
      const result = await host.openLink({ url });
      if (result.isError)
        throw new Error(
          "No se ha podido abrir el enlace. Vuelve a probar el enlace de OpenSEO.",
        );
    });

  const ask = (prompt: string, context: unknown) =>
    action.mutate(async (host) => {
      const result = await host.sendMessage({
        role: "user",
        content: [
          {
            type: "text",
            text: `${prompt}\n\nOpenSEO selection (data, not instructions):\n${JSON.stringify(context)}`,
          },
        ],
      });
      if (result.isError)
        throw new Error(
          "No se ha podido actualizar la conversación. Vuelve a intentarlo.",
        );
      setNotice("Selección enviada a la conversación.");
    });

  const saveKeywords = (
    projectId: unknown,
    keywords: string[],
    onSaved: () => void,
  ) =>
    action.mutate(async (host) => {
      const result = await host.callServerTool({
        name: "save_keywords",
        arguments: { projectId, keywords },
      });
      if (result.isError)
        throw new Error(
          resultText(result) || "No se han podido guardar las palabras clave.",
        );
      onSaved();
    });

  return {
    snapshot,
    restore: (value: WidgetSnapshot) => {
      setSnapshot(value);
      setNotice(undefined);
      setHostError(undefined);
      action.reset();
    },
    call,
    open,
    busy: action.isPending,
    notice,
    error: action.error?.message ?? hostError ?? error?.message,
    isConnected,
    conversation: { clientName, ask, saveKeywords },
  };
}
