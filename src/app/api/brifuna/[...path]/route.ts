import { NextRequest } from "next/server";
export const runtime = "nodejs";
export const maxDuration = 90;
async function proxy(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const pathname = path.join("/");
  if (!/^(capabilities|brand|references|orders(?:\/[0-9a-f-]{36}(?:\/(?:proposals|quote|approve|prepare|purchase|cancel))?)?)$/.test(pathname))
    return Response.json({ error: { code: "NOT_FOUND", message: "Ruta no disponible." } }, { status: 404 });
  const base = process.env.PAYGRID_API_URL;
  if (!base) return Response.json({ error: { code: "SERVICE_NOT_CONFIGURED", message: "El estudio estará disponible en breve." } }, { status: 503 });
  const headers = new Headers();
  for (const name of ["authorization","content-type","idempotency-key","payment-signature","x-brifuna-authorization"])
    if (req.headers.has(name)) headers.set(name, req.headers.get(name)!);
  let body: Uint8Array | undefined;
  if (req.method === "POST") {
    const chunks: Uint8Array[] = []; let length = 0;
    const reader = req.body?.getReader();
    if (reader) for (;;) {
      const chunk = await reader.read(); if (chunk.done) break;
      length += chunk.value.length;
      if (length > 6 * 1024 * 1024) { await reader.cancel(); return Response.json({ error: { message: "Archivo demasiado grande." } }, { status: 413 }); }
      chunks.push(chunk.value);
    }
    body = Buffer.concat(chunks);
  }
  try {
    const res = await fetch(base.replace(/\/$/, "") + "/api/brifuna/" + pathname, {
      method: req.method, headers, body: body as BodyInit | undefined,
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(80_000),
    });
    const output = new Headers({ "Cache-Control": "private, no-store", "Content-Type": "application/json" });
    for (const name of ["payment-required","payment-response","retry-after"])
      if (res.headers.has(name)) output.set(name,res.headers.get(name)!);
    return new Response(res.body, { status: res.status, headers: output });
  } catch {
    return Response.json({ error: { code: "SERVICE_UNAVAILABLE", message: "No pudimos conectar con el estudio. Tu pedido se conserva." } }, { status: 503 });
  }
}
export const GET = proxy;
export const POST = proxy;
