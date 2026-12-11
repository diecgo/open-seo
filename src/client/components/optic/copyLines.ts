import { toast } from "sonner";
import { copyText } from "@/client/lib/clipboard";

/**
 * Copies one item per line and confirms with a toast: the item itself when
 * there is one, else the count ("Copied 12 keywords").
 */
export async function copyLines(
  lines: string[],
  noun: { one: string; many: string } = {
    one: "palabra clave",
    many: "palabras clave",
  },
) {
  try {
    await copyText(lines.join("\n"));
    toast.success(
      lines.length === 1
        ? `Copiado: «${lines[0]}»`
        : `Se han copiado ${lines.length} ${lines.length === 1 ? noun.one : noun.many}`,
    );
  } catch {
    toast.error("No se ha podido copiar al portapapeles");
  }
}
