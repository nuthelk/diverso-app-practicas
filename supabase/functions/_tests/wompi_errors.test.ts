// Cuando Wompi responde mal, el log de la función dice por qué (código HTTP y el `error` de su cuerpo, o el fallo
// de red), sin la llave y sin que el detalle llegue al cliente: el `ApiError` sigue igual. Lo destapó el primer
// reembolso real en la nube, que quedó «pendiente» con solo «WOMPI_NO_DISPONIBLE». Corre sin Supabase ni red:
//   node --test supabase/functions/_tests/wompi_errors.test.ts     (Node ≥ 22.18, type stripping)
import test from "node:test";
import assert from "node:assert/strict";
import type { ConfigWompi } from "../_shared/config.ts";
import { ApiError } from "../_shared/http.ts";
import { WompiClient } from "../_shared/wompi.ts";

const PRIVATE_KEY = "prv_test_llave_que_nunca_va_al_log";

const cfg: ConfigWompi = {
  entorno: "sandbox",
  apiUrl: "https://sandbox.wompi.test/v1",
  checkoutUrl: "https://checkout.wompi.test/p/",
  publicKey: "pub_test_x",
  privateKey: PRIVATE_KEY,
  eventsSecret: "test_events_x",
  integritySecret: "test_integrity_x",
  redirectPermitidos: [],
};

const REFUND = { transactionId: "tx-1", amountInCents: 16500000, motivo: "Salida cancelada", referencia: "RF-DIV-1" };

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

type Ctx = { after: (fn: () => void) => void; mock: { method: typeof test.mock.method } };

/** Reemplaza fetch y console.error mientras dura la prueba; devuelve las líneas que se loguearon. */
function setUp(t: Ctx, respond: () => Response | Promise<Response>): string[] {
  const original = globalThis.fetch;
  globalThis.fetch = (async () => respond()) as typeof fetch;
  t.after(() => void (globalThis.fetch = original));
  const logged: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]) => void logged.push(args.map(String).join(" ")));
  return logged;
}

async function rejection(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p;
  } catch (e) {
    assert.ok(e instanceof ApiError, "debe ser un ApiError");
    return e;
  }
  assert.fail("debía fallar");
}

test("reembolso rechazado (422): el log trae el código HTTP y el error de Wompi; el cliente no ve nada nuevo", async (t) => {
  const logged = setUp(t, () =>
    jsonResponse(422, { error: { type: "INPUT_VALIDATION_ERROR", messages: { reason: ["Es demasiado largo"] } } })
  );

  const e = await rejection(new WompiClient(cfg).crearReembolso(REFUND));

  assert.equal(e.status, 502);
  assert.equal(e.code, "WOMPI_NO_DISPONIBLE");
  assert.deepEqual(e.extra, {}, "el detalle de Wompi no va en la respuesta al cliente");
  assert.equal(logged.length, 1);
  assert.match(logged[0], /POST \/refunds/);
  assert.match(logged[0], /HTTP 422/);
  assert.match(logged[0], /INPUT_VALIDATION_ERROR/);
  assert.match(logged[0], /Es demasiado largo/);
  assert.ok(!logged[0].includes(PRIVATE_KEY), "la llave nunca va al log");
});

test("reembolso no autorizado (401): sigue siendo WOMPI_NO_AUTORIZADO y el log dice HTTP 401", async (t) => {
  const logged = setUp(t, () => jsonResponse(401, { error: { type: "INVALID_ACCESS_TOKEN", reason: "Llave inválida" } }));

  const e = await rejection(new WompiClient(cfg).crearReembolso(REFUND));

  assert.equal(e.code, "WOMPI_NO_AUTORIZADO");
  assert.match(logged[0], /HTTP 401/);
  assert.match(logged[0], /INVALID_ACCESS_TOKEN/);
});

test("sin respuesta (fallo de red): el log lo distingue de un rechazo y trae el error", async (t) => {
  const logged = setUp(t, () => {
    throw new TypeError("fetch failed: getaddrinfo ENOTFOUND sandbox.wompi.test");
  });

  const e = await rejection(new WompiClient(cfg).crearReembolso(REFUND));

  assert.equal(e.code, "WOMPI_NO_DISPONIBLE");
  assert.equal(logged.length, 1);
  assert.match(logged[0], /POST \/refunds/);
  assert.match(logged[0], /sin respuesta/);
  assert.match(logged[0], /ENOTFOUND/);
  assert.doesNotMatch(logged[0], /HTTP \d/);
});

test("un cuerpo que no es JSON también se loguea, recortado", async (t) => {
  const logged = setUp(t, () => new Response("<html>" + "x".repeat(2000) + "</html>", { status: 503 }));

  await rejection(new WompiClient(cfg).obtenerReembolso("rf-1"));

  assert.match(logged[0], /GET \/refunds\/rf-1/);
  assert.match(logged[0], /HTTP 503/);
  assert.ok(logged[0].length < 800, "el cuerpo se recorta");
});

test("consultar una transacción que falla (500) también deja el motivo", async (t) => {
  const logged = setUp(t, () => jsonResponse(500, { error: { type: "INTERNAL_ERROR" } }));

  await rejection(new WompiClient(cfg).obtenerTransaccion("tx-1"));

  assert.match(logged[0], /GET \/transactions\/tx-1/);
  assert.match(logged[0], /HTTP 500/);
});

test("las respuestas esperadas no ensucian el log: 409 del reembolso y 404 de la transacción", async (t) => {
  let status = 409;
  const logged = setUp(t, () =>
    status === 409 ? jsonResponse(409, { data: { id: "rf-9", status: "APPROVED" } }) : jsonResponse(404, {})
  );

  const r = await new WompiClient(cfg).crearReembolso(REFUND);
  assert.deepEqual(r, { id: "rf-9", estado: "aprobado" });
  status = 404;
  assert.equal(await new WompiClient(cfg).obtenerTransaccion("tx-x"), null);

  assert.deepEqual(logged, []);
});
