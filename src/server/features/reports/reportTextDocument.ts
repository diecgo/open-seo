// The interpolations below only go into text nodes.
const escapeText = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

export function reportTextDocument(title: string, body: string): string {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeText(title)}</title><style>body{margin:2rem auto;padding:0 1rem;max-width:48rem;font:1rem/1.65 system-ui;color:#182230}article{white-space:pre-wrap;overflow-wrap:anywhere}</style></head><body><main><h1>${escapeText(title)}</h1><article class="verdict">${escapeText(body)}</article></main></body></html>`;
}
