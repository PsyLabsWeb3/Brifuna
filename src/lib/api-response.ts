const unavailableMessage = "No pudimos conectar con el estudio. Tu pedido se conserva.";

export async function readApiJson(response: Response) {
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(unavailableMessage);
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(unavailableMessage);
  }
  return data;
}

export async function proxyApiResponse(response: Response): Promise<Response> {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const name of ["payment-required", "payment-response", "retry-after"]) {
    if (response.headers.has(name)) headers.set(name, response.headers.get(name)!);
  }
  let data;
  try {
    data = await readApiJson(response);
  } catch {
    // A missing route or reverse-proxy error is not an application response.
    // Never expose upstream text/HTML or suggest repeating an uncertain purchase.
    return Response.json({ error: { code: "SERVICE_UNAVAILABLE", message: unavailableMessage } }, {
      status: 503,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  return Response.json(data, { status: response.status, headers });
}
