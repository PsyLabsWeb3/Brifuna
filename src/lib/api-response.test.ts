import test from "node:test";
import assert from "node:assert/strict";
import { proxyApiResponse, readApiJson } from "./api-response";

const message = "No pudimos conectar con el estudio. Tu pedido se conserva.";

test("a missing backend route returns a JSON service error instead of the dashboard parse error", async () => {
  const upstream = new Response("404 Not Found", { status: 404, headers: { "Content-Type": "text/plain" } });
  const response = await proxyApiResponse(upstream);
  assert.equal(response.status, 503);
  assert.match(response.headers.get("content-type")!, /application\/json/);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await readApiJson(response), { error: { code: "SERVICE_UNAVAILABLE", message } });
});

test("malformed, HTML and non-object upstream responses are not treated as successful brand data", async () => {
  for (const body of ['{"brand":', '<html>Internal proxy details</html>', 'null', '404', '[]', '']) {
    const response = await proxyApiResponse(new Response(body, { status: 200 }));
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: { code: "SERVICE_UNAVAILABLE", message } });
  }
});

test("valid dashboard data and structured authentication errors keep their status and body", async () => {
  for (const [status, body] of [[200, { brand: null, previews: [] }], [401, { error: { code: "AUTH_INVALID", message: "Vuelve a entrar." } }]] as const) {
    const response = await proxyApiResponse(Response.json(body, { status }));
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), body);
  }
});

test("payment challenges, settlement receipts and retry instructions survive the proxy", async () => {
  for (const status of [200, 402, 503]) {
    const body = status === 402 ? { x402Version: 2, accepts: [{ amount: "150750" }] } : { order: { state: "payment_pending" } };
    const headers = { "PAYMENT-REQUIRED": "challenge", "PAYMENT-RESPONSE": "receipt", "Retry-After": "5" };
    const response = await proxyApiResponse(Response.json(body, { status, headers }));
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), body);
    for (const [name, value] of Object.entries(headers)) assert.equal(response.headers.get(name), value);
  }
});

test("the browser shows a recoverable error when an intermediary returns non-JSON", async () => {
  await assert.rejects(readApiJson(new Response("404 Not Found")), { message });
});
