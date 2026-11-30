// Reembolsos de una salida cancelada (salidas-cancelar, D-d): de a pocos en paralelo, con presupuesto de tiempo y
// sin que uno que falla detenga a los demás. Corre sin Supabase ni red:
//   node --test supabase/functions/_tests/refund_batch.test.ts     (Node ≥ 22.18, type stripping)
import test from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "../_shared/http.ts";
import { countRefundsByStatus, type RefundLine, settleRefunds } from "../_shared/refund-batch.ts";

const line = (id: string, estado: RefundLine["estado"]): RefundLine => ({
  refund_id: id,
  booking_codigo: `DIV-${id.toUpperCase()}`,
  monto: 200000,
  estado,
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

test("procesa solo los pendientes, de a `concurrency` a la vez, y conserva el resto", async () => {
  const lines = [line("a", "pendiente"), line("b", "aprobado"), line("c", "pendiente"), line("d", "rechazado"),
    line("e", "pendiente"), line("f", "pendiente"), line("g", "pendiente")];
  const asked: string[] = [];
  let running = 0;
  let maxRunning = 0;
  const result = await settleRefunds(lines, async (id) => {
    asked.push(id);
    running++;
    maxRunning = Math.max(maxRunning, running);
    await sleep(10);
    running--;
    return "aprobado";
  }, { concurrency: 3, budgetMs: 60_000 });

  assert.deepEqual(asked.sort(), ["a", "c", "e", "f", "g"]);
  assert.equal(maxRunning, 3);
  assert.deepEqual(result.map((l) => [l.refund_id, l.estado]), [
    ["a", "aprobado"], ["b", "aprobado"], ["c", "aprobado"], ["d", "rechazado"],
    ["e", "aprobado"], ["f", "aprobado"], ["g", "aprobado"],
  ]);
  assert.equal(lines[0].estado, "pendiente", "no muta la entrada");
});

test("un reembolso que lanza queda pendiente y los demás siguen", async () => {
  const lines = [line("a", "pendiente"), line("b", "pendiente"), line("c", "pendiente")];
  const result = await settleRefunds(lines, async (id) => {
    if (id === "a") throw new ApiError(500, "ERROR_INTERNO");
    if (id === "b") throw new Error("red caída");
    return "rechazado";
  }, { concurrency: 3, budgetMs: 60_000 });
  assert.deepEqual(result.map((l) => l.estado), ["pendiente", "pendiente", "rechazado"]);
});

test("pasado el presupuesto no empieza ninguno más: el resto queda pendiente para el reintento", async () => {
  let clock = 0;
  const lines = [line("a", "pendiente"), line("b", "pendiente"), line("c", "pendiente"), line("d", "pendiente")];
  const asked: string[] = [];
  const result = await settleRefunds(lines, async (id) => {
    asked.push(id);
    clock += 40_000; // cada reembolso «tarda» 40 s
    return "aprobado";
  }, { concurrency: 1, budgetMs: 60_000, now: () => clock });
  assert.deepEqual(asked, ["a", "b"]);
  assert.deepEqual(result.map((l) => l.estado), ["aprobado", "aprobado", "pendiente", "pendiente"]);
});

test("cuenta los reembolsos por estado", () => {
  assert.deepEqual(
    countRefundsByStatus([line("a", "aprobado"), line("b", "pendiente"), line("c", "aprobado"), line("d", "rechazado")]),
    { aprobados: 2, pendientes: 1, rechazados: 1 },
  );
  assert.deepEqual(countRefundsByStatus([]), { aprobados: 0, pendientes: 0, rechazados: 0 });
});
