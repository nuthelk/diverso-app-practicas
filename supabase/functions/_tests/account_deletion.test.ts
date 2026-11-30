// Eliminación de la cuenta del viajero (cuenta-eliminar, D-g): el orden de los pasos, lo que pasa cuando uno falla y
// los adaptadores de Storage y Auth. Lo que por HTTP no se puede provocar a voluntad (una carrera entre la revisión y
// el borrado, Storage o GoTrue caídos) se prueba aquí. Corre sin Supabase ni red:
//   node --test supabase/functions/_tests/account_deletion.test.ts     (Node ≥ 22.18, type stripping)
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "../_shared/http.ts";
import type { EntornoSupabase } from "../_shared/db.ts";
import { type AccountBlockers, type AccountDeletionSteps, deleteAccount } from "../_shared/account-deletion.ts";
import { deleteAuthUser, listUserPhotos, removePhotos } from "../_shared/admin.ts";

const UID = "6f1c2b9e-0a4d-4e7b-9c3f-1d2e3f4a5b6c";

const free = (): AccountBlockers => ({ eliminable: true, rol: "viajero", reservas_activas: [], reembolsos_en_curso: [] });

/** Pasos falsos que anotan lo que se llamó; cada prueba cambia solo lo que necesita. */
function fakeSteps(overrides: Partial<AccountDeletionSteps> = {}) {
  const calls: string[] = [];
  const impl: AccountDeletionSteps = {
    blockers: async () => free(),
    listPhotos: async () => [`${UID}/avatar`, `${UID}/1700000000.jpg`],
    removePhotos: async () => {},
    deleteUser: async () => "deleted",
    ...overrides,
  };
  const steps: AccountDeletionSteps = {
    blockers: () => (calls.push("blockers"), impl.blockers()),
    listPhotos: () => (calls.push("listPhotos"), impl.listPhotos()),
    removePhotos: (paths) => (calls.push(`removePhotos:${paths.join(",")}`), impl.removePhotos(paths)),
    deleteUser: () => (calls.push("deleteUser"), impl.deleteUser()),
  };
  return { calls, steps };
}

/** Comprueba que `promise` falle con ese ApiError (y su cuerpo extra, si se da). */
async function rejectsWith(promise: Promise<unknown>, status: number, code: string, extra?: Record<string, unknown>) {
  await assert.rejects(promise, (e: unknown) => {
    assert.ok(e instanceof ApiError, `esperaba ApiError, llegó ${e}`);
    assert.equal(e.status, status);
    assert.equal(e.code, code);
    if (extra) assert.deepEqual(e.extra, extra);
    return true;
  });
}

/** Los fallos se registran con console.error; en las pruebas que los provocan, sin ruido. */
const silenceErrors = (t: TestContext) => t.mock.method(console, "error", () => {});

// ---------------------------------------------------------------------------
// El flujo
// ---------------------------------------------------------------------------
test("borra todas las fotos y después el usuario, en ese orden", async () => {
  const { calls, steps } = fakeSteps();
  await deleteAccount(steps);
  assert.deepEqual(calls, ["blockers", "listPhotos", `removePhotos:${UID}/avatar,${UID}/1700000000.jpg`, "deleteUser"]);
});

test("sin fotos no llama a Storage para borrar (Storage rechaza una lista vacía)", async () => {
  const { calls, steps } = fakeSteps({ listPhotos: async () => [] });
  await deleteAccount(steps);
  assert.deepEqual(calls, ["blockers", "listPhotos", "deleteUser"]);
});

test("una agencia o un admin: 403 CUENTA_NO_ELIMINABLE sin tocar nada", async () => {
  for (const rol of ["agencia", "admin"]) {
    const { calls, steps } = fakeSteps({
      blockers: async () => ({ eliminable: false, rol, reservas_activas: [], reembolsos_en_curso: [] }),
    });
    await rejectsWith(deleteAccount(steps), 403, "CUENTA_NO_ELIMINABLE");
    assert.deepEqual(calls, ["blockers"], rol);
  }
});

test("con reservas activas o reembolsos en curso: 409 CUENTA_CON_PENDIENTES con los códigos, sin tocar nada", async () => {
  const blocked = { reservas_activas: ["DIV-AAAA1111"], reembolsos_en_curso: ["DIV-BBBB2222"] };
  const { calls, steps } = fakeSteps({ blockers: async () => ({ eliminable: false, rol: "viajero", ...blocked }) });
  await rejectsWith(deleteAccount(steps), 409, "CUENTA_CON_PENDIENTES", blocked);
  assert.deepEqual(calls, ["blockers"]);
});

test("`eliminable` del servidor manda aunque las listas lleguen vacías (una regla nueva de 0022 no se salta)", async () => {
  const { calls, steps } = fakeSteps({
    blockers: async () => ({ eliminable: false, rol: "viajero", reservas_activas: [], reembolsos_en_curso: [] }),
  });
  await rejectsWith(deleteAccount(steps), 409, "CUENTA_CON_PENDIENTES", { reservas_activas: [], reembolsos_en_curso: [] });
  assert.deepEqual(calls, ["blockers"]);
});

test("un error de la revisión (p. ej. CUENTA_NO_EXISTE) sale tal cual, sin tocar nada", async () => {
  const { calls, steps } = fakeSteps({ blockers: async () => { throw new ApiError(404, "CUENTA_NO_EXISTE"); } });
  await rejectsWith(deleteAccount(steps), 404, "CUENTA_NO_EXISTE");
  assert.deepEqual(calls, ["blockers"]);
});

test("si Storage falla al listar o al borrar: 500 reintentable y el usuario NO se borra", async (t) => {
  silenceErrors(t);
  const failures: Partial<AccountDeletionSteps>[] = [
    { listPhotos: async () => { throw new ApiError(500, "ERROR_INTERNO"); } },
    { listPhotos: async () => { throw new TypeError("fetch failed"); } },
    { removePhotos: async () => { throw new ApiError(500, "ERROR_INTERNO"); } },
  ];
  for (const failure of failures) {
    const { calls, steps } = fakeSteps(failure);
    await rejectsWith(deleteAccount(steps), 500, "ERROR_INTERNO");
    assert.ok(!calls.includes("deleteUser"), `no debe borrar el usuario: ${calls}`);
  }
});

test("reintento tras un fallo de Storage: la segunda llamada borra lo que quedó y el usuario", async (t) => {
  silenceErrors(t);
  // Primera llamada: Storage borra el avatar y falla con la foto vieja (queda solo esa).
  let remaining = [`${UID}/avatar`, `${UID}/1700000000.jpg`];
  let storageDown = true;
  const steps: Partial<AccountDeletionSteps> = {
    listPhotos: async () => [...remaining],
    removePhotos: async (paths) => {
      if (storageDown) {
        remaining = remaining.filter((p) => p !== paths[0]);
        throw new ApiError(500, "ERROR_INTERNO");
      }
      remaining = remaining.filter((p) => !paths.includes(p));
    },
  };
  const first = fakeSteps(steps);
  await rejectsWith(deleteAccount(first.steps), 500, "ERROR_INTERNO");
  assert.ok(!first.calls.includes("deleteUser"));
  assert.deepEqual(remaining, [`${UID}/1700000000.jpg`]);

  storageDown = false;
  const second = fakeSteps(steps);
  await deleteAccount(second.steps);
  assert.deepEqual(second.calls, ["blockers", "listPhotos", `removePhotos:${UID}/1700000000.jpg`, "deleteUser"]);
  assert.deepEqual(remaining, []);
});

test("reintento tras un fallo de GoTrue: las fotos ya no están y la segunda llamada solo borra el usuario", async (t) => {
  silenceErrors(t);
  let remaining = [`${UID}/avatar`];
  let authDown = true;
  const steps: Partial<AccountDeletionSteps> = {
    listPhotos: async () => [...remaining],
    removePhotos: async (paths) => void (remaining = remaining.filter((p) => !paths.includes(p))),
    deleteUser: async () => (authDown ? "failed" : "deleted"),
  };
  const first = fakeSteps(steps);
  await rejectsWith(deleteAccount(first.steps), 500, "ERROR_INTERNO");
  assert.deepEqual(first.calls, ["blockers", "listPhotos", `removePhotos:${UID}/avatar`, "deleteUser", "blockers"],
    "ante el fallo vuelve a revisar los bloqueos");
  assert.deepEqual(remaining, []);

  authDown = false;
  const second = fakeSteps(steps);
  await deleteAccount(second.steps);
  assert.deepEqual(second.calls, ["blockers", "listPhotos", "deleteUser"], "sin fotos: no llama a borrar");
});

test("carrera: aparece una reserva entre la revisión y el borrado → la guardia revierte, GoTrue falla y es 409", async (t) => {
  silenceErrors(t);
  let checks = 0;
  const { calls, steps } = fakeSteps({
    blockers: async () =>
      ++checks === 1
        ? free()
        : { eliminable: false, rol: "viajero", reservas_activas: ["DIV-RACE0001"], reembolsos_en_curso: [] },
    deleteUser: async () => "failed",
  });
  await rejectsWith(deleteAccount(steps), 409, "CUENTA_CON_PENDIENTES",
    { reservas_activas: ["DIV-RACE0001"], reembolsos_en_curso: [] });
  assert.deepEqual(calls.filter((c) => c === "blockers").length, 2);
});

test("GoTrue falla (o no responde) sin bloqueos nuevos: 500 ERROR_INTERNO reintentable", async (t) => {
  silenceErrors(t);
  for (const deleteUser of [async () => "failed" as const, async () => { throw new TypeError("fetch failed"); }]) {
    const { calls, steps } = fakeSteps({ deleteUser });
    await rejectsWith(deleteAccount(steps), 500, "ERROR_INTERNO");
    assert.equal(calls.at(-1), "blockers");
  }
});

test("GoTrue no encuentra al usuario (otra llamada simultánea ya lo borró): es un éxito", async () => {
  const { calls, steps } = fakeSteps({ deleteUser: async () => "not_found" });
  await deleteAccount(steps);
  assert.deepEqual(calls.at(-1), "deleteUser");
});

// ---------------------------------------------------------------------------
// Adaptadores de Storage y Auth (fetch falso)
// ---------------------------------------------------------------------------
const ENV: EntornoSupabase = { url: "http://kong:8000", anonKey: "anon-key", serviceKey: "service-key" };

interface Seen {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: unknown;
}

/** Reemplaza fetch mientras dura la prueba; `respond` decide la respuesta de cada pedido. */
function fakeFetch(t: { after: (fn: () => void) => void }, respond: (req: Seen) => Response) {
  const seen: Seen[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const req: Seen = {
      method: init.method ?? "GET",
      url: String(input),
      headers: { ...(init.headers as Record<string, string>) },
      body: typeof init.body === "string" ? JSON.parse(init.body) : init.body,
    };
    seen.push(req);
    return respond(req);
  }) as typeof fetch;
  t.after(() => void (globalThis.fetch = original));
  return seen;
}

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const object = (name: string) => ({ name, id: crypto.randomUUID(), metadata: { size: 1 } });
const folder = (name: string) => ({ name, id: null, metadata: null });

test("listUserPhotos pagina de a 100, entra en las subcarpetas y devuelve rutas completas", async (t) => {
  const root = [...Array.from({ length: 149 }, (_, i) => object(`${1700000000 + i}.jpg`)), folder("viejas"), object("avatar")];
  const seen = fakeFetch(t, (req) => {
    const { prefix, limit, offset } = req.body as { prefix: string; limit: number; offset: number };
    if (prefix === UID) return jsonResponse(200, root.slice(offset, offset + limit));
    if (prefix === `${UID}/viejas`) return jsonResponse(200, [object("a.png")].slice(offset, offset + limit));
    return jsonResponse(200, []);
  });

  const paths = await listUserPhotos(ENV, UID);

  assert.equal(paths.length, 151);
  assert.ok(paths.includes(`${UID}/avatar`));
  assert.ok(paths.includes(`${UID}/1700000000.jpg`));
  assert.ok(paths.includes(`${UID}/viejas/a.png`));
  assert.ok(paths.every((p) => p.startsWith(`${UID}/`)), "nada fuera de la carpeta del usuario");
  assert.ok(!paths.includes(`${UID}/viejas`), "una carpeta no es un objeto");
  assert.deepEqual(seen.map((r) => [(r.body as { prefix: string }).prefix, (r.body as { offset: number }).offset]),
    [[UID, 0], [UID, 100], [`${UID}/viejas`, 0]]);
  for (const req of seen) {
    assert.equal(req.method, "POST");
    assert.equal(req.url, "http://kong:8000/storage/v1/object/list/profile-photos");
    assert.equal(req.headers.Authorization, "Bearer service-key");
    assert.equal(req.headers.apikey, "service-key");
    assert.equal((req.body as { limit: number }).limit, 100);
  }
});

test("listUserPhotos sin fotos devuelve [] con un solo pedido", async (t) => {
  const seen = fakeFetch(t, () => jsonResponse(200, []));
  assert.deepEqual(await listUserPhotos(ENV, UID), []);
  assert.equal(seen.length, 1);
});

test("listUserPhotos: un error de Storage es un 500 (nunca una lista vacía)", async (t) => {
  silenceErrors(t);
  fakeFetch(t, () => jsonResponse(503, { message: "unavailable" }));
  await rejectsWith(listUserPhotos(ENV, UID), 500, "ERROR_INTERNO");
});

test("removePhotos borra con la service_role en lotes de 100 y falla si Storage falla", async (t) => {
  const paths = Array.from({ length: 150 }, (_, i) => `${UID}/${i}.jpg`);
  const seen = fakeFetch(t, (req) => jsonResponse(200, (req.body as { prefixes: string[] }).prefixes.map((name) => ({ name }))));
  await removePhotos(ENV, paths);
  assert.deepEqual(seen.map((r) => [r.method, r.url, (r.body as { prefixes: string[] }).prefixes.length]), [
    ["DELETE", "http://kong:8000/storage/v1/object/profile-photos", 100],
    ["DELETE", "http://kong:8000/storage/v1/object/profile-photos", 50],
  ]);
  assert.deepEqual(seen.flatMap((r) => (r.body as { prefixes: string[] }).prefixes), paths);
  assert.equal(seen[0].headers.Authorization, "Bearer service-key");
});

test("removePhotos: un error de Storage es un 500", async (t) => {
  silenceErrors(t);
  fakeFetch(t, () => jsonResponse(500, { message: "boom" }));
  await rejectsWith(removePhotos(ENV, [`${UID}/avatar`]), 500, "ERROR_INTERNO");
});

test("deleteAuthUser hace el borrado definitivo por la API admin y traduce la respuesta", async (t) => {
  silenceErrors(t);
  const outcomes: [Response, string][] = [
    [jsonResponse(200, {}), "deleted"],
    [jsonResponse(404, { code: 404, error_code: "user_not_found", msg: "User not found" }), "not_found"],
    // Un 404 que no es de GoTrue (p. ej. una ruta mal configurada) no se toma por «ya borrado».
    [jsonResponse(404, { message: "no Route matched with those values" }), "failed"],
    [jsonResponse(500, { code: 500, error_code: "unexpected_failure", msg: "Database error deleting user" }), "failed"],
  ];
  let next = 0;
  const seen = fakeFetch(t, () => outcomes[next++][0]);
  for (const [, expected] of outcomes) {
    assert.equal(await deleteAuthUser(ENV, UID), expected);
  }
  for (const req of seen) {
    assert.equal(req.method, "DELETE");
    assert.equal(req.url, `http://kong:8000/auth/v1/admin/users/${UID}`, "sin should_soft_delete: borrado definitivo");
    assert.equal(req.headers.Authorization, "Bearer service-key");
    assert.equal(req.headers.apikey, "service-key");
  }
});
