"""Pruebas HTTP de punta a punta de los pagos con Wompi (SANDBOX simulado) y los reembolsos, también los de una
salida que cancela la agencia (salidas-cancelar), y de la eliminación de la cuenta del viajero (cuenta-eliminar).

No necesitan llaves reales: levantan un Wompi falso (mock_wompi.py) y sirven las Edge Functions con
`supabase functions serve --env-file <temporal>` (WOMPI_ENV=mock). Usan el stack local ya iniciado
(`supabase start`) con las migraciones hasta la 0022 aplicadas. NUNCA hacen `db reset`: crean viajeros,
agencias, admins, planes, reservas y fotos de perfil desechables y al terminar los borran (también las reservas
que quedaron anónimas al eliminar una cuenta).

Uso (desde la raíz del repo):
    python -I supabase/functions/_tests/test_pagos.py
Variables opcionales: PAGOS_TEST_MOCK_PORT (por defecto, un puerto libre).
"""
import hashlib
import json
import os
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
sys.stderr.reconfigure(encoding="utf-8")

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[2]
MOCK_PY = AQUI / "mock_wompi.py"
PASSWORD = "Prueba-1234"

EVENTS_SECRET = "test_events_mock"
INTEGRITY_SECRET = "test_integrity_mock"
PRIVATE_KEY = "prv_test_mock"
REDIRECT_OK = "http://localhost:8080/pago/resultado"


# ---------------------------------------------------------------------------
# Infraestructura
# ---------------------------------------------------------------------------
def puerto_libre():
    with socket.socket() as s:
        s.bind(("", 0))
        return s.getsockname()[1]


def estado_supabase():
    exe = shutil.which("supabase")
    if not exe:
        raise RuntimeError("No encuentro el CLI de supabase en el PATH")
    r = subprocess.run([exe, "status", "-o", "json"], capture_output=True, text=True, cwd=RAIZ)
    inicio, fin = r.stdout.find("{"), r.stdout.rfind("}")
    if inicio >= 0 and fin > inicio:
        estado = json.loads(r.stdout[inicio:fin + 1])
        if "API_URL" in estado:
            return estado
    raise RuntimeError("`supabase status` no devolvió JSON; ¿está iniciado el stack local?\n" + r.stderr)


ST = estado_supabase()
API = ST["API_URL"]
ANON = ST["ANON_KEY"]
SERVICE = ST["SERVICE_ROLE_KEY"]


def http(metodo, url, cuerpo=None, headers=None, crudo=None, timeout=90):
    datos = crudo if crudo is not None else (None if cuerpo is None else json.dumps(cuerpo).encode())
    req = urllib.request.Request(url, data=datos, method=metodo, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            texto = r.read().decode()
            return r.status, (json.loads(texto) if texto else None)
    except urllib.error.HTTPError as e:
        texto = e.read().decode()
        try:
            return e.code, json.loads(texto)
        except ValueError:
            return e.code, {"_texto": texto}


def funcion(nombre, cuerpo=None, jwt=None, metodo="POST", crudo=None, extra=None):
    h = {"Content-Type": "application/json", "apikey": ANON}
    if jwt:
        h["Authorization"] = f"Bearer {jwt}"
    h.update(extra or {})
    return http(metodo, f"{API}/functions/v1/{nombre}", cuerpo, h, crudo)


def rest(metodo, ruta, cuerpo=None, jwt=None, anon=False):
    """PostgREST. Por defecto con service_role (fixtures y comprobaciones); con jwt, como ese usuario."""
    llave = ANON if (jwt or anon) else SERVICE
    h = {"apikey": llave, "Authorization": f"Bearer {jwt or llave}", "Content-Type": "application/json",
         "Prefer": "return=representation"}
    return http(metodo, f"{API}/rest/v1/{ruta}", cuerpo, h)


def rpc(nombre, args, jwt=None, anon=False):
    return rest("POST", f"rpc/{nombre}", args, jwt, anon)


def sql_get(tabla, consulta):
    estado, filas = rest("GET", f"{tabla}?{consulta}")
    assert estado == 200, (tabla, estado, filas)
    return filas


SERVICE_HEADERS = {"apikey": SERVICE, "Authorization": f"Bearer {SERVICE}"}
PHOTOS_BUCKET = "profile-photos"


def storage_list(folder):
    """Rutas de los objetos de `profile-photos/<folder>/` (un nivel, como los deja la app), con service_role."""
    status, rows = http("POST", f"{API}/storage/v1/object/list/{PHOTOS_BUCKET}", {"prefix": folder, "limit": 1000},
                        {**SERVICE_HEADERS, "Content-Type": "application/json"})
    assert status == 200, rows
    return sorted(f"{folder}/{row['name']}" for row in rows if row.get("id"))


def storage_remove(paths):
    if paths:
        http("DELETE", f"{API}/storage/v1/object/{PHOTOS_BUCKET}", {"prefixes": paths},
             {**SERVICE_HEADERS, "Content-Type": "application/json"})


def upload_photo(path, content_type="image/png", jwt=None):
    """Sube una foto a `profile-photos/<path>`: con el JWT, como la app (solo `<uid>/avatar`); sin él, con
    service_role (p. ej. una foto vieja de 0019, que la app ya no puede crear)."""
    key = ANON if jwt else SERVICE
    status, body = http("POST", f"{API}/storage/v1/object/{PHOTOS_BUCKET}/{path}", None,
                        {"apikey": key, "Authorization": f"Bearer {jwt or key}", "Content-Type": content_type,
                         "x-upsert": "true"}, crudo=b"\x89PNG\r\n\x1a\n foto de prueba")
    assert status == 200, body


def auth_user_status(user):
    """200 si el usuario sigue en Auth; 404 si ya no existe."""
    return http("GET", f"{API}/auth/v1/admin/users/{user['id']}", None, SERVICE_HEADERS)[0]


class Mock:
    def __init__(self, puerto):
        self.puerto = puerto
        self.base = f"http://127.0.0.1:{puerto}"

    def llamar(self, ruta, cuerpo=None, metodo="POST"):
        return http(metodo, self.base + ruta, cuerpo, {"Content-Type": "application/json",
                                                       "Authorization": f"Bearer {PRIVATE_KEY}"})

    def transaccion(self, referencia, cents, metodo="CARD", dato="4242424242424242", **extra):
        _, r = self.llamar("/_mock/transactions", {"reference": referencia, "amount_in_cents": cents,
                                                   "method": metodo, "dato": dato, **extra})
        return r["data"]

    def cambiar_estado(self, tx_id, estado):
        return self.llamar(f"/_mock/transactions/{tx_id}/status", {"status": estado})

    def reembolsos(self):
        return self.llamar("/_mock/refunds", metodo="GET")[1]["data"]


def terminar(proc):
    """Cierra el proceso y sus hijos (el CLI de Supabase en Windows es un .cmd → node → go)."""
    if proc.poll() is not None:
        return
    if os.name == "nt":
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(proc.pid)], capture_output=True)
    else:
        proc.send_signal(signal.SIGINT)
    try:
        proc.wait(timeout=30)
    except subprocess.TimeoutExpired:
        proc.kill()


class Servidor:
    """`supabase functions serve` con un archivo de entorno temporal (nunca dentro del repo).

    El CLI reemplaza el contenedor del runtime y solo DESPUÉS imprime «Serving functions»: hay que
    esperar esa línea, o las primeras llamadas llegan al contenedor anterior (con otro entorno).
    """

    def __init__(self, entorno):
        self.dir = tempfile.mkdtemp(prefix="diverso-pagos-")
        self.env_file = os.path.join(self.dir, "funciones.env")
        self.log_path = os.path.join(self.dir, "serve.log")
        with open(self.env_file, "w", encoding="utf-8") as f:
            f.write("".join(f"{k}={v}\n" for k, v in entorno.items()))
        self.log = open(self.log_path, "w", encoding="utf-8")
        self.proc = subprocess.Popen([shutil.which("supabase"), "functions", "serve", "--env-file", self.env_file],
                                     cwd=RAIZ, stdout=self.log, stderr=subprocess.STDOUT)
        limite = time.time() + 240
        while time.time() < limite and "Serving functions" not in self.leer_log():
            if self.proc.poll() is not None:
                break
            time.sleep(1)
        while time.time() < limite:
            try:
                estado, cuerpo = funcion("pagos-webhook", {})
                if isinstance(cuerpo, dict) and "error" in cuerpo and estado in (401, 503):
                    return
            except Exception:
                pass
            if self.proc.poll() is not None:
                break
            time.sleep(2)
        self.cerrar()
        raise RuntimeError("Las Edge Functions no arrancaron a tiempo; ver " + self.dir)

    def leer_log(self):
        self.log.flush()
        with open(self.log_path, encoding="utf-8", errors="replace") as f:
            return f.read()

    def cerrar(self):
        if os.environ.get("PAGOS_TEST_LOG"):
            print("--- registro de `functions serve` ---\n" + self.leer_log()[-3000:])
        terminar(self.proc)
        self.log.close()
        shutil.rmtree(self.dir, ignore_errors=True)


def entorno_mock(puerto):
    return {
        "WOMPI_ENV": "mock",
        "WOMPI_API_URL": f"http://host.docker.internal:{puerto}/v1",
        "WOMPI_CHECKOUT_URL": f"http://localhost:{puerto}/p/",
        "WOMPI_PUBLIC_KEY": "pub_test_mock",
        "WOMPI_PRIVATE_KEY": PRIVATE_KEY,
        "WOMPI_EVENTS_SECRET": EVENTS_SECRET,
        "WOMPI_INTEGRITY_SECRET": INTEGRITY_SECRET,
    }


# ---------------------------------------------------------------------------
# Datos desechables
# ---------------------------------------------------------------------------
class Datos:
    def __init__(self):
        self.usuarios = []
        self.planes = []
        self.plan_dates = []
        self.agencies = []
        self.sufijo = secrets.token_hex(3)

    def usuario(self, nombre, role=None, consent=False):
        """Registro como en la app. Con `consent`, acepta los documentos vigentes al registrarse (filas en consents)."""
        email = f"pago-test-{nombre}-{self.sufijo}@example.com"
        metadata = {"nombre": f"Prueba {nombre}", **({"rol": role} if role else {})}
        if consent:
            status, version = rpc("version_documentos_legales", {}, anon=True)
            assert status == 200, version
            metadata["consentimiento_version"] = version
        estado, r = http("POST", f"{API}/auth/v1/signup", {"email": email, "password": PASSWORD, "data": metadata},
                         {"apikey": ANON, "Content-Type": "application/json"})
        assert estado == 200, r
        u = {"id": r["user"]["id"], "email": email, "jwt": r["access_token"]}
        self.usuarios.append(u)
        return u

    def agency(self, name):
        """Agencia desechable verificada y con RNT vigente, con su dueña (no depende de las cuentas demo)."""
        owner = self.usuario(name, role="agencia")
        status, rows = rest("POST", "agencies", {
            "owner_user_id": owner["id"], "nombre": f"TEST agencia {name}",
            "numero_rnt": str(secrets.randbelow(90_000_000) + 10_000_000), "matricula_camara_comercio": "0123-4",
            "estado_verificacion": "verificado", "rnt_vigente_hasta": "2099-12-31",
        })
        assert status == 201, rows
        self.agencies.append(rows[0]["id"])
        return {**owner, "agency_id": rows[0]["id"]}

    def admin(self, name):
        """Usuario desechable con rol admin (el rol se lee de `profiles`, no del JWT)."""
        user = self.usuario(name)
        status, rows = rest("PATCH", f"profiles?id=eq.{user['id']}", {"rol": "admin"})
        assert status == 200 and rows, rows
        return user

    def departure(self, hours_ahead=100, window=(48, 24, 50), agency_id=None):
        """Plan publicado + fecha con salida dentro de `hours_ahead` (hora Bogotá). Por defecto, de la agencia demo."""
        agency = agency_id or sql_get("agencies", "numero_rnt=eq.85421&select=id")[0]["id"]
        departs = (datetime.now(timezone.utc) + timedelta(hours=hours_ahead) - timedelta(hours=5))
        free_hours, partial_hours, partial_pct = window
        status, plan = rest("POST", "plans", {
            "agency_id": agency, "titulo": "TEST pagos", "destino": "Guatapé", "categoria": "aventura",
            "precio_cop": 100000, "estado": "publicado", "horas_cancelacion_gratuita": free_hours,
            "horas_reembolso_parcial": partial_hours, "porcentaje_reembolso_parcial": partial_pct,
            "hora_salida": departs.strftime("%H:%M:00"),
        })
        assert status == 201, plan
        self.planes.append(plan[0]["id"])
        status, plan_date = rest("POST", "plan_dates", {"plan_id": plan[0]["id"], "fecha": departs.date().isoformat(),
                                                        "cupo_total": 10, "cupo_disponible": 10})
        assert status == 201, plan_date
        self.plan_dates.append(plan_date[0]["id"])
        return plan_date[0]["id"]

    def complete_profile(self, user):
        """Los datos de viajero y el contacto de emergencia que se exigen para pagar (0019, 0030)."""
        status, rows = rest("PATCH", f"profiles?id=eq.{user['id']}", {
            "telefono": "3001234567", "tipo_documento": "cc", "numero_documento": "1036123456",
            "fecha_nacimiento": "1990-05-17", "celular_emergencia": "3109876543"})
        assert status == 200 and rows, rows

    def save_companions(self, user, booking_id, pax):
        """Los pax - 1 acompañantes y la declaración, por la función real y con el JWT del viajero."""
        companions = [{"nombre": f"Acompañante {n}", "fecha_nacimiento": "1985-03-02", "tipo_documento": "cc",
                       "numero_documento": "1012345678", "celular": "3001112233", "celular_emergencia": "3109998877"}
                      for n in range(1, pax)]
        status, r = rpc("guardar_acompanantes", {"p_booking_id": booking_id, "p_acompanantes": companions,
                                                  "p_autorizacion": True}, jwt=user["jwt"])
        assert status in (200, 204), r

    def book(self, user, plan_date_id, pax=2, ready_to_pay=True):
        """Reserva real vía create_booking, con el JWT del viajero. Por defecto con los datos que se exigen para pagar."""
        status, r = rpc("create_booking", {"p_plan_date_id": plan_date_id, "p_pax": pax}, jwt=user["jwt"])
        assert status == 200, r
        if ready_to_pay:
            self.complete_profile(user)
            self.save_companions(user, r["booking_id"], pax)
        return {"id": r["booking_id"], "codigo": r["codigo"], "monto": r["monto_total"], "pax": pax,
                "plan_date_id": plan_date_id, "cents": int(round(r["monto_total"] * 100))}

    def reserva(self, usuario, horas_antes=100, pax=2, ventana=(48, 24, 50)):
        """Plan + fecha con salida dentro de `horas_antes` (hora Bogotá) y reserva real vía create_booking."""
        return self.book(usuario, self.departure(horas_antes, ventana), pax)

    def limpiar(self):
        for u in self.usuarios:
            rest("DELETE", f"bookings?viajero_id=eq.{u['id']}")
        # Las reservas de una cuenta eliminada quedaron anónimas (viajero_id null): se borran por su fecha.
        for i in range(0, len(self.plan_dates), 40):
            rest("DELETE", f"bookings?plan_date_id=in.({','.join(self.plan_dates[i:i + 40])})")
        for p in self.planes:
            rest("DELETE", f"plans?id=eq.{p}")
        for agency_id in self.agencies:
            rest("DELETE", f"agencies?id=eq.{agency_id}")
        for u in self.usuarios:
            try:  # las fotos que quedaron (una eliminación bloqueada, una agencia): borrar el usuario no las borra
                storage_remove(storage_list(u["id"]))
            except AssertionError:
                pass
            http("DELETE", f"{API}/auth/v1/admin/users/{u['id']}", None, SERVICE_HEADERS)


def firmar_evento(evento, props, secreto=EVENTS_SECRET, ts=None):
    """Replica independiente (Python) del checksum de Wompi: valores de `props` + timestamp + secreto."""
    ts = ts or int(time.time())
    cadena = ""
    for ruta in props:
        v = evento["data"]
        for k in ruta.split("."):
            v = v[k]
        cadena += str(v)
    cadena += str(ts) + secreto
    evento["timestamp"] = ts
    evento["signature"] = {"properties": list(props), "checksum": hashlib.sha256(cadena.encode()).hexdigest().upper()}
    return evento


PROPS_TX = ["transaction.id", "transaction.status", "transaction.amount_in_cents"]


def evento_tx(tx, **kw):
    ev = {"event": "transaction.updated", "environment": "test", "sent_at": "2026-10-25T00:00:00.000Z",
          "data": {"transaction": {k: tx[k] for k in ("id", "reference", "status", "amount_in_cents", "currency",
                                                      "payment_method_type")}}}
    return firmar_evento(ev, kw.pop("props", PROPS_TX), **kw)


# ---------------------------------------------------------------------------
# Pruebas con el Wompi simulado
# ---------------------------------------------------------------------------
class TestPagos(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.puerto = int(os.environ.get("PAGOS_TEST_MOCK_PORT") or puerto_libre())
        cls.mock = Mock(cls.puerto)
        cls.arrancar_mock()
        cls.datos = Datos()
        cls.servidor = None
        try:
            cls.servidor = Servidor(entorno_mock(cls.puerto))
            cls.ana = cls.datos.usuario("ana")
            cls.beto = cls.datos.usuario("beto")
            cls.carla = cls.datos.usuario("carla")
            # salidas-cancelar: la dueña de una agencia desechable, otra agencia y un admin.
            cls.owner = cls.datos.agency("owner")
            cls.other_agency = cls.datos.agency("other")
            cls.admin = cls.datos.admin("admin")
        except BaseException:
            cls.tearDownClass()
            raise

    @classmethod
    def arrancar_mock(cls):
        cls.mock_proc = subprocess.Popen([sys.executable, "-I", "-B", str(MOCK_PY), "--port", str(cls.puerto)],
                                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(50):
            try:
                http("GET", cls.mock.base + "/_mock/health")
                return
            except Exception:
                time.sleep(0.1)

    @classmethod
    def tearDownClass(cls):
        try:
            cls.datos.limpiar()
        finally:
            if cls.servidor:
                cls.servidor.cerrar()
            terminar(cls.mock_proc)

    def setUp(self):
        self.mock.llamar("/_mock/reset")

    # -- ayudas ------------------------------------------------------------
    def iniciar(self, reserva, usuario=None, redirect=REDIRECT_OK):
        return funcion("pagos-iniciar", {"booking_id": reserva["id"], "redirect_url": redirect},
                       (usuario or self.ana)["jwt"])

    def intento(self, reserva, usuario=None):
        estado, r = self.iniciar(reserva, usuario)
        self.assertEqual(estado, 200, r)
        return r

    def verificar(self, cuerpo, usuario=None):
        return funcion("pagos-verificar", cuerpo, (usuario or self.ana)["jwt"])

    def pagar(self, reserva, metodo="CARD", dato="4242424242424242", usuario=None, **extra):
        i = self.intento(reserva, usuario)
        tx = self.mock.transaccion(i["referencia"], i["amount_in_cents"], metodo, dato, **extra)
        estado, r = self.verificar({"transaction_id": tx["id"]}, usuario)
        return i, tx, estado, r

    def reserva(self, **kw):
        return self.datos.reserva(kw.pop("usuario", self.ana), **kw)

    def booking(self, reserva):
        return sql_get("bookings", f"id=eq.{reserva['id']}&select=*")[0]

    def pagos(self, reserva):
        return sql_get("payments", f"booking_id=eq.{reserva['id']}&select=*")

    def intentos(self, reserva):
        return sql_get("payment_attempts", f"booking_id=eq.{reserva['id']}&order=created_at&select=*")

    def reembolsos(self, reserva):
        return sql_get("refunds", f"booking_id=eq.{reserva['id']}&select=*")

    def cupo(self, reserva):
        return sql_get("plan_dates", f"id=eq.{reserva['plan_date_id']}&select=cupo_disponible")[0]["cupo_disponible"]

    def webhook(self, evento, cabecera=None):
        extra = {"X-Event-Checksum": cabecera} if cabecera else None
        return funcion("pagos-webhook", evento, extra=extra)

    # -- pagos-iniciar -------------------------------------------------------
    def test_iniciar_devuelve_checkout_firmado(self):
        r = self.reserva()
        estado, cuerpo = self.iniciar(r)
        self.assertEqual(estado, 200, cuerpo)
        self.assertEqual(cuerpo["referencia"], r["codigo"] + "-1")
        self.assertEqual(cuerpo["amount_in_cents"], 20000000)
        creada = datetime.fromisoformat(self.booking(r)["created_at"].replace("Z", "+00:00"))
        expira = datetime.fromisoformat(cuerpo["expira_at"].replace("Z", "+00:00"))
        self.assertLess(abs((expira - creada - timedelta(minutes=30)).total_seconds()), 1)
        u = urllib.parse.urlparse(cuerpo["checkout_url"])
        q = urllib.parse.parse_qs(u.query)
        self.assertEqual(f"{u.scheme}://{u.netloc}{u.path}", f"http://localhost:{self.puerto}/p/")
        self.assertEqual(q["public-key"], ["pub_test_mock"])
        self.assertEqual(q["currency"], ["COP"])
        self.assertEqual(q["amount-in-cents"], ["20000000"])
        self.assertEqual(q["reference"], [cuerpo["referencia"]])
        self.assertEqual(q["redirect-url"], [REDIRECT_OK])
        self.assertEqual(q["expiration-time"], [cuerpo["expira_at"]])
        esperada = hashlib.sha256((cuerpo["referencia"] + "20000000COP" + cuerpo["expira_at"] + INTEGRITY_SECRET)
                                  .encode()).hexdigest()
        self.assertEqual(q["signature:integrity"], [esperada], "firma de integridad recalculada de forma independiente")
        self.assertEqual(q["customer-data:email"], [self.ana["email"]])
        self.assertNotIn("prv_test_mock", cuerpo["checkout_url"])
        self.assertNotIn(EVENTS_SECRET, cuerpo["checkout_url"])
        filas = self.intentos(r)
        self.assertEqual([(f["referencia"], f["estado"], f["amount_in_cents"]) for f in filas],
                         [(cuerpo["referencia"], "pendiente", 20000000)])
        # Un segundo intento tiene referencia nueva.
        self.assertEqual(self.intento(r)["referencia"], r["codigo"] + "-2")

    def test_iniciar_reserva_ajena_es_403(self):
        r = self.reserva()
        estado, cuerpo = self.iniciar(r, self.beto)
        self.assertEqual((estado, cuerpo["error"]), (403, "NO_ES_DUENO"))
        self.assertEqual(self.intentos(r), [], "no se crea ningún intento")

    def test_iniciar_reserva_inexistente_es_404(self):
        estado, cuerpo = funcion("pagos-iniciar", {"booking_id": "00000000-0000-4000-8000-000000000000",
                                                   "redirect_url": REDIRECT_OK}, self.ana["jwt"])
        self.assertEqual((estado, cuerpo["error"]), (404, "RESERVA_NO_EXISTE"))

    def test_iniciar_reserva_que_no_esta_pendiente_es_409(self):
        r = self.reserva()
        self.pagar(r)
        estado, cuerpo = self.iniciar(r)
        self.assertEqual((estado, cuerpo["error"]), (409, "ESTADO_INVALIDO"))

    def test_iniciar_sin_los_datos_de_quien_compra_es_409(self):
        buyer = self.datos.usuario("sin-datos")  # los demás tests completan los datos de ana
        r = self.datos.book(buyer, self.datos.departure(), ready_to_pay=False)
        estado, cuerpo = self.iniciar(r, buyer)
        self.assertEqual((estado, cuerpo["error"]), (409, "PERFIL_INCOMPLETO"))
        self.assertTrue(cuerpo["mensaje"])
        self.assertEqual(self.intentos(r), [], "no se crea ningún intento")

    def test_iniciar_sin_los_acompanantes_o_la_declaracion_es_409(self):
        buyer = self.datos.usuario("sin-acompanantes")
        self.datos.complete_profile(buyer)
        r = self.datos.book(buyer, self.datos.departure(), pax=3, ready_to_pay=False)
        estado, cuerpo = self.iniciar(r, buyer)
        self.assertEqual((estado, cuerpo["error"]), (409, "ACOMPANANTES_INCOMPLETOS"), "sin acompañantes")
        self.assertTrue(cuerpo["mensaje"])
        # Una lista que no trae exactamente pax - 1 acompañantes tampoco sirve: la base la rechaza y sigue faltando todo.
        estado, cuerpo = rpc("guardar_acompanantes", {"p_booking_id": r["id"], "p_acompanantes": [],
                                                       "p_autorizacion": True}, jwt=buyer["jwt"])
        self.assertEqual(estado, 400, cuerpo)
        self.assertIn("ACOMPANANTES_CANTIDAD", cuerpo["message"])
        self.assertEqual(self.iniciar(r, buyer)[1]["error"], "ACOMPANANTES_INCOMPLETOS")
        self.assertEqual(self.intentos(r), [], "los rechazos no crean intentos")
        # Completa por la vía real y ya se puede pagar.
        self.datos.save_companions(buyer, r["id"], 3)
        self.assertEqual(self.intento(r, buyer)["referencia"], r["codigo"] + "-1")

    def test_iniciar_con_retencion_vencida_es_409(self):
        r = self.reserva()
        vencida = (datetime.now(timezone.utc) - timedelta(minutes=31)).isoformat()
        rest("PATCH", f"bookings?id=eq.{r['id']}", {"created_at": vencida})
        estado, cuerpo = self.iniciar(r)
        self.assertEqual((estado, cuerpo["error"]), (409, "RESERVA_VENCIDA"))
        self.assertEqual(self.intentos(r), [])

    def test_iniciar_con_la_salida_ya_pasada_es_409(self):
        r = self.reserva()
        # La reserva sigue pendiente y dentro de sus 30 minutos, pero el viaje ya salió (salida_at congelada).
        salio = (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat()
        rest("PATCH", f"bookings?id=eq.{r['id']}", {"salida_at": salio})
        estado, cuerpo = self.iniciar(r)
        self.assertEqual((estado, cuerpo["error"]), (409, "RESERVA_YA_SALIO"))
        self.assertTrue(cuerpo["mensaje"])
        self.assertEqual(self.intentos(r), [])
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")

    def test_iniciar_vence_el_checkout_en_la_salida_si_esta_es_antes_de_los_30_minutos(self):
        r = self.reserva()
        salida = datetime.now(timezone.utc) + timedelta(minutes=10)
        rest("PATCH", f"bookings?id=eq.{r['id']}", {"salida_at": salida.isoformat()})
        i = self.intento(r)
        expira = datetime.fromisoformat(i["expira_at"].replace("Z", "+00:00"))
        self.assertLessEqual(expira, salida)

    def test_iniciar_valida_la_solicitud(self):
        r = self.reserva()
        estado, cuerpo = self.iniciar(r, redirect="https://evil.example.com/pago/resultado")
        self.assertEqual((estado, cuerpo["error"]), (400, "REDIRECT_NO_PERMITIDO"))
        estado, cuerpo = self.iniciar(r, redirect="http://localhost:8080.evil.com/")
        self.assertEqual((estado, cuerpo["error"]), (400, "REDIRECT_NO_PERMITIDO"))
        estado, cuerpo = funcion("pagos-iniciar", {"booking_id": "no-es-uuid", "redirect_url": REDIRECT_OK}, self.ana["jwt"])
        self.assertEqual((estado, cuerpo["error"]), (400, "SOLICITUD_INVALIDA"))
        estado, cuerpo = funcion("pagos-iniciar", crudo=b"{no json", jwt=self.ana["jwt"])
        self.assertEqual((estado, cuerpo["error"]), (400, "SOLICITUD_INVALIDA"))
        estado, cuerpo = funcion("pagos-iniciar", {"booking_id": r["id"], "redirect_url": REDIRECT_OK}, jwt=None)
        self.assertEqual(estado, 401)
        estado, cuerpo = funcion("pagos-iniciar", {"booking_id": r["id"], "redirect_url": REDIRECT_OK}, jwt="x.y.z")
        self.assertEqual(estado, 401)
        estado, cuerpo = funcion("pagos-iniciar", jwt=self.ana["jwt"], metodo="GET")
        self.assertEqual((estado, cuerpo["error"]), (405, "METODO_NO_PERMITIDO"))
        self.assertEqual(self.intentos(r), [])

    def test_iniciar_redirect_exige_frontera_de_ruta(self):
        r = self.reserva()
        for malo in ("https://diverso.app/pago/resultadoEVIL", "https://diverso.app/pago/resultado-evil?x=1",
                     "https://diverso.app/pago/resultado/extra", "https://diverso.app/pago/resultado/../otra"):
            estado, cuerpo = self.iniciar(r, redirect=malo)
            self.assertEqual((estado, cuerpo["error"]), (400, "REDIRECT_NO_PERMITIDO"), malo)
        self.assertEqual(self.intentos(r), [], "un redirect rechazado no crea intentos")
        for bueno in ("https://diverso.app/pago/resultado", "https://diverso.app/pago/resultado?id=1-2-3",
                      "http://localhost:3000/pago/resultado"):
            estado, cuerpo = self.iniciar(r, redirect=bueno)
            self.assertEqual(estado, 200, (bueno, cuerpo))
            q = urllib.parse.parse_qs(urllib.parse.urlparse(cuerpo["checkout_url"]).query)
            self.assertEqual(q["redirect-url"], [bueno])

    def test_preflight_cors(self):
        # pagos-iniciar y cuenta-eliminar las llama la app web; salidas-cancelar, el panel (otro origen).
        for name, origin in (("pagos-iniciar", "http://localhost:8080"), ("salidas-cancelar", "http://localhost:5173"),
                             ("cuenta-eliminar", "http://localhost:8080")):
            req = urllib.request.Request(f"{API}/functions/v1/{name}", method="OPTIONS",
                                         headers={"Origin": origin, "Access-Control-Request-Method": "POST",
                                                  "Access-Control-Request-Headers": "authorization,content-type"})
            with self.subTest(funcion=name), urllib.request.urlopen(req, timeout=60) as resp:
                self.assertIn(resp.status, (200, 204))
                self.assertIn("authorization", resp.headers["Access-Control-Allow-Headers"].lower())
                self.assertIn("POST", resp.headers["Access-Control-Allow-Methods"])
        # La respuesta de la función (no solo el preflight) también lleva CORS: el cliente web lee el cuerpo del error.
        # (salidas-cancelar sin fecha → 400; cuenta-eliminar de un admin → 403, sin tocar nada.)
        for name, user, origin, code in (("salidas-cancelar", self.owner, "http://localhost:5173", 400),
                                         ("cuenta-eliminar", self.admin, "http://localhost:8080", 403)):
            req = urllib.request.Request(f"{API}/functions/v1/{name}", data=b"{}", method="POST",
                                         headers={"Content-Type": "application/json", "apikey": ANON,
                                                  "Authorization": f"Bearer {user['jwt']}", "Origin": origin})
            with self.assertRaises(urllib.error.HTTPError, msg=name) as error:
                urllib.request.urlopen(req, timeout=60)
            self.assertEqual(error.exception.code, code, name)
            self.assertEqual(error.exception.headers["Access-Control-Allow-Origin"], "*", name)

    # -- pagos-verificar -----------------------------------------------------
    def test_verificar_aprobado_confirma_la_reserva(self):
        r = self.reserva()
        i, tx, estado, cuerpo = self.pagar(r)
        self.assertEqual(estado, 200, cuerpo)
        self.assertEqual(cuerpo["estado_pago"], "aprobado")
        self.assertEqual(cuerpo["metodo"], "tarjeta")
        self.assertEqual(cuerpo["referencia"], i["referencia"])
        self.assertEqual(cuerpo["booking"], {"id": r["id"], "codigo": r["codigo"], "estado": "confirmada"})
        self.assertEqual(self.booking(r)["estado"], "confirmada")
        pagos = self.pagos(r)
        self.assertEqual(len(pagos), 1)
        p = pagos[0]
        self.assertEqual((p["provider"], p["simulated"], p["estado"], p["metodo"], p["moneda"]),
                         ("wompi", False, "aprobado", "tarjeta", "COP"))
        self.assertEqual((p["referencia"], p["provider_transaction_id"], p["metodo_wompi"], float(p["monto"])),
                         (i["referencia"], tx["id"], "CARD", float(r["monto"])))
        intento = self.intentos(r)[0]
        self.assertEqual((intento["estado"], intento["wompi_transaction_id"]), ("aprobado", tx["id"]))
        self.assertNotIn("mock@example.com", json.dumps(intento["raw"]), "no se guardan datos del pagador")
        # Repetir la verificación no duplica nada.
        estado, cuerpo = self.verificar({"transaction_id": tx["id"]})
        self.assertEqual((estado, cuerpo["estado_pago"]), (200, "aprobado"))
        self.assertEqual(len(self.pagos(r)), 1)

    def test_verificar_metodos_de_prueba_del_sandbox(self):
        casos = [("NEQUI", "3991111111", "nequi"), ("PSE", "1", "pse"), ("DAVIPLATA", "574829", "daviplata"),
                 ("BANCOLOMBIA_TRANSFER", "", "bancolombia"), ("CARD", "4242424242424242", "tarjeta")]
        for metodo, dato, esperado in casos:
            with self.subTest(metodo=metodo):
                r = self.reserva()
                extra = {"outcome": "APPROVED"} if metodo.startswith("BANCOLOMBIA") else {}
                _, _, estado, cuerpo = self.pagar(r, metodo, dato, **extra)
                self.assertEqual((estado, cuerpo["estado_pago"], cuerpo["metodo"]), (200, "aprobado", esperado))
                self.assertEqual(self.pagos(r)[0]["metodo"], esperado)

    def test_verificar_por_reserva_usa_la_referencia(self):
        r = self.reserva()
        i = self.intento(r)
        estado, cuerpo = self.verificar({"booking_id": r["id"]})
        self.assertEqual((estado, cuerpo["estado_pago"]), (200, "pendiente"), "Wompi aún no conoce la transacción")
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
        self.mock.transaccion(i["referencia"], i["amount_in_cents"], "NEQUI", "3991111111")
        estado, cuerpo = self.verificar({"booking_id": r["id"]})
        self.assertEqual((estado, cuerpo["estado_pago"], cuerpo["metodo"]), (200, "aprobado", "nequi"))
        self.assertEqual(self.booking(r)["estado"], "confirmada")
        estado, cuerpo = self.verificar({"booking_id": r["id"]})
        self.assertEqual((estado, cuerpo["estado_pago"], cuerpo["booking"]["estado"]), (200, "aprobado", "confirmada"))
        self.assertEqual(len(self.pagos(r)), 1)

    def test_verificar_rechazado_y_error_dejan_la_reserva_pendiente(self):
        r = self.reserva()
        _, _, estado, cuerpo = self.pagar(r, "CARD", "4111111111111111")
        self.assertEqual((estado, cuerpo["estado_pago"]), (200, "rechazado"))
        self.assertEqual(cuerpo["booking"]["estado"], "pendiente_pago")
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
        self.assertEqual(self.pagos(r), [])
        self.assertEqual(self.intentos(r)[0]["estado"], "rechazado")
        _, _, estado, cuerpo = self.pagar(r, "CARD", "4000000000000002")  # dato desconocido → ERROR
        self.assertEqual((estado, cuerpo["estado_pago"]), (200, "error"))
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
        # Intentar de nuevo mientras dure la retención sí confirma.
        _, _, estado, cuerpo = self.pagar(r, "NEQUI", "3991111111")
        self.assertEqual((estado, cuerpo["estado_pago"]), (200, "aprobado"))
        self.assertEqual([x["estado"] for x in self.intentos(r)], ["rechazado", "rechazado", "aprobado"])
        self.assertEqual(len(self.pagos(r)), 1)

    def test_verificar_pendiente_y_luego_aprobado(self):
        r = self.reserva()
        i, tx, estado, cuerpo = self.pagar(r, "BANCOLOMBIA_TRANSFER", "")
        self.assertEqual((estado, cuerpo["estado_pago"]), (200, "pendiente"))
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
        self.mock.cambiar_estado(tx["id"], "APPROVED")
        estado, cuerpo = self.verificar({"transaction_id": tx["id"]})
        self.assertEqual((estado, cuerpo["estado_pago"], cuerpo["metodo"]), (200, "aprobado", "bancolombia"))

    def test_verificar_monto_distinto_no_confirma(self):
        r = self.reserva()
        i = self.intento(r)
        tx = self.mock.transaccion(i["referencia"], i["amount_in_cents"] - 100)
        estado, cuerpo = self.verificar({"transaction_id": tx["id"]})
        self.assertEqual((estado, cuerpo["error"]), (409, "MONTO_NO_COINCIDE"))
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
        self.assertEqual(self.pagos(r), [])
        self.assertEqual(self.intentos(r)[0]["estado"], "monto_no_coincide")
        # Otra moneda tampoco.
        r2 = self.reserva()
        i2 = self.intento(r2)
        tx2 = self.mock.transaccion(i2["referencia"], i2["amount_in_cents"], currency="USD")
        estado, cuerpo = self.verificar({"transaction_id": tx2["id"]})
        self.assertEqual((estado, cuerpo["error"]), (409, "MONTO_NO_COINCIDE"))
        self.assertEqual(self.booking(r2)["estado"], "pendiente_pago")

    def test_verificar_rechaza_consultas_ajenas_o_mal_formadas(self):
        r = self.reserva()
        i = self.intento(r)
        tx = self.mock.transaccion(i["referencia"], i["amount_in_cents"])
        estado, cuerpo = self.verificar({"transaction_id": tx["id"]}, self.beto)
        self.assertEqual((estado, cuerpo["error"]), (403, "NO_ES_DUENO"))
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago", "una consulta ajena no aplica el resultado")
        estado, cuerpo = self.verificar({"booking_id": r["id"]}, self.beto)
        self.assertEqual((estado, cuerpo["error"]), (403, "NO_ES_DUENO"))
        estado, cuerpo = self.verificar({"transaction_id": "9999-0-0"})
        self.assertEqual((estado, cuerpo["error"]), (404, "TRANSACCION_NO_EXISTE"))
        ajena = self.mock.transaccion("REF-QUE-NO-ES-NUESTRA", 5000)
        estado, cuerpo = self.verificar({"transaction_id": ajena["id"]})
        self.assertEqual((estado, cuerpo["error"]), (404, "REFERENCIA_DESCONOCIDA"))
        estado, cuerpo = self.verificar({"booking_id": "00000000-0000-4000-8000-000000000000"})
        self.assertEqual((estado, cuerpo["error"]), (404, "RESERVA_NO_EXISTE"))
        for malo in ({}, {"transaction_id": tx["id"], "booking_id": r["id"]}, {"transaction_id": "../x?y=1"},
                     {"transaction_id": 5}, {"booking_id": "no-uuid"}):
            estado, cuerpo = self.verificar(malo)
            self.assertEqual((estado, cuerpo["error"]), (400, "SOLICITUD_INVALIDA"), malo)
        self.assertEqual(funcion("pagos-verificar", {"transaction_id": tx["id"]})[0], 401)

    # -- pagos-webhook ---------------------------------------------------------
    def test_webhook_aprobado_confirma_y_el_reenvio_es_idempotente(self):
        r = self.reserva()
        i = self.intento(r)
        tx = self.mock.transaccion(i["referencia"], i["amount_in_cents"], "PSE", "1")
        ev = evento_tx(tx)
        estado, cuerpo = self.webhook(ev, cabecera=ev["signature"]["checksum"])
        self.assertEqual((estado, cuerpo), (200, {"ok": True, "resultado": "confirmada"}))
        self.assertEqual(self.booking(r)["estado"], "confirmada")
        p = self.pagos(r)
        self.assertEqual((len(p), p[0]["provider"], p[0]["simulated"], p[0]["metodo"]), (1, "wompi", False, "pse"))
        for _ in range(3):
            estado, cuerpo = self.webhook(ev)
            self.assertEqual((estado, cuerpo["resultado"]), (200, "ya_confirmada"))
        self.assertEqual(len(self.pagos(r)), 1)
        self.assertEqual(self.cupo(r), 8, "los cupos no se tocan al reenviar")

    def test_webhook_concurrente_confirma_una_sola_vez(self):
        r = self.reserva()
        i = self.intento(r)
        tx = self.mock.transaccion(i["referencia"], i["amount_in_cents"])
        ev = evento_tx(tx)
        resultados = []
        hilos = [threading.Thread(target=lambda: resultados.append(self.webhook(ev))) for _ in range(5)]
        for h in hilos:
            h.start()
        for h in hilos:
            h.join()
        self.assertEqual([e for e, _ in resultados], [200] * 5, resultados)
        self.assertEqual(sorted(c["resultado"] for _, c in resultados).count("confirmada"), 1)
        self.assertEqual(len(self.pagos(r)), 1)
        self.assertEqual(self.booking(r)["estado"], "confirmada")

    def test_webhook_con_checksum_invalido_es_401_sin_efectos(self):
        r = self.reserva()
        i = self.intento(r)
        tx = self.mock.transaccion(i["referencia"], i["amount_in_cents"])
        malos = []
        ev = evento_tx(tx)
        ev["signature"]["checksum"] = "0" * 64
        malos.append(("checksum falso", ev, None))
        malos.append(("secreto equivocado", evento_tx(tx, secreto="test_events_otro"), None))
        manipulado = evento_tx(tx)
        manipulado["data"]["transaction"]["amount_in_cents"] = 1
        malos.append(("monto alterado tras firmar", manipulado, None))
        manipulado = evento_tx(self.mock.transaccion(i["referencia"], i["amount_in_cents"], "CARD", "4111111111111111"))
        manipulado["data"]["transaction"]["status"] = "APPROVED"
        malos.append(("estado alterado tras firmar", manipulado, None))
        malos.append(("cabecera distinta", evento_tx(tx), "F" * 64))
        malos.append(("firma que no cubre el monto", evento_tx(tx, props=["transaction.id", "transaction.status"]), None))
        sin_firma = evento_tx(tx)
        del sin_firma["signature"]
        malos.append(("sin firma", sin_firma, None))
        for nombre, evento, cabecera in malos:
            with self.subTest(nombre):
                estado, cuerpo = self.webhook(evento, cabecera=cabecera)
                self.assertEqual((estado, cuerpo["error"]), (401, "FIRMA_INVALIDA"))
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
        self.assertEqual(self.pagos(r), [])
        self.assertEqual(self.intentos(r)[0]["estado"], "pendiente")
        self.assertEqual(self.intentos(r)[0]["wompi_transaction_id"], None)

    def test_webhook_ignora_lo_que_no_le_toca_con_200(self):
        otro = firmar_evento({"event": "nequi_token.updated", "data": {"transaction": {"id": "x", "status": "APPROVED",
                                                                                       "amount_in_cents": 1}}}, PROPS_TX)
        self.assertEqual(self.webhook(otro), (200, {"ok": True, "ignorado": "nequi_token.updated"}))
        fantasma = self.mock.transaccion("NO-ES-DE-DIVERSO-1", 1000)
        estado, cuerpo = self.webhook(evento_tx(fantasma))
        self.assertEqual((estado, cuerpo["resultado"]), (200, "referencia_desconocida"))
        self.assertEqual(funcion("pagos-webhook", crudo=b"no es json")[0], 400)
        self.assertEqual(funcion("pagos-webhook", metodo="GET")[0], 405)

    def test_webhook_rechazado_deja_la_reserva_pendiente(self):
        r = self.reserva()
        i = self.intento(r)
        tx = self.mock.transaccion(i["referencia"], i["amount_in_cents"], "NEQUI", "3992222222")
        estado, cuerpo = self.webhook(evento_tx(tx))
        self.assertEqual((estado, cuerpo["resultado"]), (200, "rechazado"))
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
        self.assertEqual(self.intentos(r)[0]["estado"], "rechazado")
        self.assertEqual(self.pagos(r), [])

    def test_webhook_con_monto_distinto_no_confirma(self):
        r = self.reserva()
        i = self.intento(r)
        tx = self.mock.transaccion(i["referencia"], 1000)
        estado, cuerpo = self.webhook(evento_tx(tx))
        self.assertEqual((estado, cuerpo["resultado"]), (200, "monto_no_coincide"))
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
        self.assertEqual(self.pagos(r), [])

    def test_webhook_con_referencia_sin_firmar_de_otro_intento_no_confirma(self):
        # El checksum cubre id, estado y monto, NO la referencia: un evento firmado con la transacción de A
        # pero con la referencia de B no puede confirmar la reserva de B (ni la de A: se ignora entero).
        a, b = self.reserva(), self.reserva(usuario=self.beto)
        ia, ib = self.intento(a), self.intento(b, self.beto)
        tx_a = self.mock.transaccion(ia["referencia"], ia["amount_in_cents"])
        falso = dict(tx_a, reference=ib["referencia"])
        estado, cuerpo = self.webhook(evento_tx(falso))
        self.assertEqual((estado, cuerpo.get("ok")), (200, True), cuerpo)
        self.assertEqual(cuerpo.get("ignorado"), "TRANSACCION_NO_COINCIDE")
        for reserva in (a, b):
            self.assertEqual(self.booking(reserva)["estado"], "pendiente_pago")
            self.assertEqual(self.pagos(reserva), [])
            self.assertEqual([x["estado"] for x in self.intentos(reserva)], ["pendiente"])
            self.assertIsNone(self.intentos(reserva)[0]["wompi_transaction_id"])
        # Lo mismo con la moneda adulterada (no está firmada): se compara contra lo que dice Wompi.
        falso = dict(tx_a, currency="USD")
        self.assertEqual(self.webhook(evento_tx(falso))[1].get("ignorado"), "TRANSACCION_NO_COINCIDE")
        self.assertEqual(self.booking(a)["estado"], "pendiente_pago")
        # El evento legítimo de A sí confirma A y no toca B.
        estado, cuerpo = self.webhook(evento_tx(tx_a))
        self.assertEqual((estado, cuerpo["resultado"]), (200, "confirmada"))
        self.assertEqual(self.booking(a)["estado"], "confirmada")
        self.assertEqual(self.booking(b)["estado"], "pendiente_pago")

    def test_webhook_aplica_lo_que_wompi_dice_no_lo_que_trae_el_evento(self):
        # Evento firmado que anuncia APPROVED, pero Wompi dice que la transacción sigue PENDING.
        r = self.reserva()
        i = self.intento(r)
        tx = self.mock.transaccion(i["referencia"], i["amount_in_cents"], "BANCOLOMBIA_TRANSFER", "", status="PENDING")
        ev = evento_tx(dict(tx, status="APPROVED"))
        estado, cuerpo = self.webhook(ev)
        self.assertEqual((estado, cuerpo["resultado"]), (200, "pendiente"), cuerpo)
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
        self.assertEqual(self.pagos(r), [])

    def test_webhook_de_transaccion_que_wompi_no_conoce_se_ignora_con_200(self):
        r = self.reserva()
        i = self.intento(r)
        inventada = {"id": "9999-1-1", "reference": i["referencia"], "status": "APPROVED",
                     "amount_in_cents": i["amount_in_cents"], "currency": "COP", "payment_method_type": "CARD"}
        estado, cuerpo = self.webhook(evento_tx(inventada))
        self.assertEqual((estado, cuerpo), (200, {"ok": True, "ignorado": "TRANSACCION_DESCONOCIDA"}))
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
        self.assertEqual(self.pagos(r), [])
        self.assertEqual(self.intentos(r)[0]["estado"], "pendiente")

    def test_cobro_aprobado_con_monto_distinto_se_reembolsa_lo_cobrado(self):
        for via in ("verificar", "webhook"):
            with self.subTest(via=via):
                r = self.reserva()
                i = self.intento(r)
                cobrado = i["amount_in_cents"] - 100
                tx = self.mock.transaccion(i["referencia"], cobrado)
                if via == "verificar":
                    estado, cuerpo = self.verificar({"transaction_id": tx["id"]})
                    self.assertEqual((estado, cuerpo["error"], cuerpo["reembolso"]), (409, "MONTO_NO_COINCIDE", "aprobado"))
                else:
                    estado, cuerpo = self.webhook(evento_tx(tx))
                    self.assertEqual((estado, cuerpo["resultado"]), (200, "monto_no_coincide"))
                self.assertEqual(self.booking(r)["estado"], "pendiente_pago", "no se confirma")
                self.assertEqual(self.pagos(r), [], "no cuenta como venta")
                self.assertEqual(self.intentos(r)[0]["estado"], "monto_no_coincide")
                rf = self.reembolsos(r)
                self.assertEqual(len(rf), 1)
                self.assertEqual((rf[0]["origen"], rf[0]["porcentaje"], round(float(rf[0]["monto"]) * 100), rf[0]["estado"]),
                                 ("monto_no_coincide", 100, cobrado, "aprobado"))
                self.assertEqual(rf[0]["wompi_transaction_id"], tx["id"])
                enviados = [e for e in self.mock.reembolsos() if e["transaction_id"] == tx["id"]]
                self.assertEqual([(e["amount_in_cents"], e["reference"]) for e in enviados],
                                 [(cobrado, rf[0]["referencia"])], "Wompi recibe el monto realmente cobrado")
                # Reintentos (webhook repetido, consulta del viajero): no se pide otro reembolso.
                self.assertEqual(self.webhook(evento_tx(tx))[1]["resultado"], "monto_no_coincide")
                self.assertEqual(self.verificar({"transaction_id": tx["id"]})[0], 409)
                self.assertEqual(len(self.reembolsos(r)), 1)
                self.assertEqual(len([e for e in self.mock.reembolsos() if e["transaction_id"] == tx["id"]]), 1)

    def test_webhook_de_un_evento_viejo_aplica_el_estado_actual_de_wompi(self):
        # Un evento antiguo (firma válida) que dice APPROVED, pero Wompi dice hoy que la transacción fue
        # rechazada: se aplica lo que dice Wompi, no lo que trae el evento.
        r = self.reserva()
        i = self.intento(r)
        tx = self.mock.transaccion(i["referencia"], i["amount_in_cents"], "CARD", "4111111111111111")
        self.assertEqual(tx["status"], "DECLINED")
        viejo = evento_tx(dict(tx, status="APPROVED"), ts=int(time.time()) - 86400)
        estado, cuerpo = self.webhook(viejo)
        self.assertEqual((estado, cuerpo.get("resultado")), (200, "rechazado"), cuerpo)
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
        self.assertEqual(self.pagos(r), [])
        self.assertEqual([x["estado"] for x in self.intentos(r)], ["rechazado"])
        self.assertEqual(self.reembolsos(r), [])

    def test_cobro_en_otra_moneda_se_reembolsa_completo(self):
        # El monto coincide pero la moneda no (USD): no se confirma y se devuelve el 100 % de lo cobrado.
        for via in ("verificar", "webhook"):
            with self.subTest(via=via):
                r = self.reserva()
                i = self.intento(r)
                tx = self.mock.transaccion(i["referencia"], i["amount_in_cents"], currency="USD")
                if via == "verificar":
                    estado, cuerpo = self.verificar({"transaction_id": tx["id"]})
                    self.assertEqual((estado, cuerpo.get("error")), (409, "MONTO_NO_COINCIDE"), cuerpo)
                else:
                    estado, cuerpo = self.webhook(evento_tx(tx))
                    self.assertEqual((estado, cuerpo.get("resultado")), (200, "monto_no_coincide"), cuerpo)
                self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
                self.assertEqual(self.pagos(r), [])
                self.assertEqual(self.intentos(r)[0]["estado"], "monto_no_coincide")
                rf = self.reembolsos(r)
                self.assertEqual([(x["origen"], x["porcentaje"], round(float(x["monto"]) * 100)) for x in rf],
                                 [("monto_no_coincide", 100, i["amount_in_cents"])])
                self.assertEqual(len([e for e in self.mock.reembolsos() if e["transaction_id"] == tx["id"]]), 1,
                                 "Wompi recibe el reembolso de lo cobrado una sola vez")

    # -- pago aprobado después del vencimiento ---------------------------------
    def vencer(self, reserva):
        vencida = (datetime.now(timezone.utc) - timedelta(minutes=40)).isoformat()
        rest("PATCH", f"bookings?id=eq.{reserva['id']}", {"created_at": vencida})
        estado, n = rpc("expire_stale_bookings", {})
        self.assertEqual(estado, 200)
        self.assertGreaterEqual(n, 1)

    def test_aprobacion_tardia_no_confirma_y_se_reembolsa_completa(self):
        r = self.reserva()
        i = self.intento(r)
        tx = self.mock.transaccion(i["referencia"], i["amount_in_cents"])
        self.vencer(r)
        self.assertEqual(self.booking(r)["estado"], "cancelada")
        self.assertEqual(self.intentos(r)[0]["estado"], "expirado")
        self.assertEqual(self.cupo(r), 10)
        ev = evento_tx(tx)
        estado, cuerpo = self.webhook(ev)
        self.assertEqual((estado, cuerpo["resultado"]), (200, "aprobado_tarde"))
        self.assertEqual(self.booking(r)["estado"], "cancelada", "la reserva vencida no se resucita")
        self.assertEqual(self.pagos(r), [], "no cuenta como venta")
        self.assertEqual(self.intentos(r)[0]["estado"], "aprobado_tarde")
        rf = self.reembolsos(r)
        self.assertEqual(len(rf), 1)
        self.assertEqual((rf[0]["origen"], rf[0]["porcentaje"], float(rf[0]["monto"]), rf[0]["estado"]),
                         ("pago_tardio", 100, float(r["monto"]), "aprobado"))
        self.assertTrue(rf[0]["wompi_refund_id"])
        enviados = self.mock.reembolsos()
        self.assertEqual([(e["transaction_id"], e["amount_in_cents"], e["reference"]) for e in enviados],
                         [(tx["id"], r["cents"], rf[0]["referencia"])])
        # Reenvío del mismo evento y consulta del viajero: no se devuelve dos veces.
        self.assertEqual(self.webhook(ev)[1]["resultado"], "ya_aprobado_tarde")
        estado, cuerpo = self.verificar({"transaction_id": tx["id"]})
        self.assertEqual((estado, cuerpo["error"], cuerpo["estado_pago"], cuerpo["reembolso"]),
                         (409, "RESERVA_VENCIDA", "aprobado_tarde", "aprobado"))
        self.assertEqual(len(self.reembolsos(r)), 1)
        self.assertEqual(len(self.mock.reembolsos()), 1)
        self.assertEqual(self.cupo(r), 10)

    # -- reservas-cancelar -------------------------------------------------------
    def cancelar(self, reserva, usuario=None):
        return funcion("reservas-cancelar", {"booking_id": reserva["id"]}, (usuario or self.ana)["jwt"])

    def test_cancelar_con_100_por_ciento_reembolsa_todo(self):
        r = self.reserva(horas_antes=100)
        i, tx, _, _ = self.pagar(r)
        self.assertEqual(self.cupo(r), 8)
        estado, cuerpo = self.cancelar(r)
        self.assertEqual(estado, 200, cuerpo)
        self.assertEqual(cuerpo["estado"], "cancelada")
        rb = cuerpo["reembolso"]
        self.assertEqual((rb["aplica"], rb["porcentaje"], rb["monto"], rb["estado"]), (True, 100, 200000, "aprobado"))
        self.assertIn("100", rb["motivo"])
        self.assertEqual(self.booking(r)["estado"], "cancelada")
        self.assertEqual(self.cupo(r), 10, "se liberan los cupos")
        self.assertEqual(self.pagos(r)[0]["estado"], "reembolsado")
        rf = self.reembolsos(r)
        self.assertEqual((len(rf), rf[0]["estado"], rf[0]["origen"], rf[0]["wompi_transaction_id"]),
                         (1, "aprobado", "cancelacion", tx["id"]))
        enviados = self.mock.reembolsos()
        self.assertEqual([(e["transaction_id"], e["amount_in_cents"]) for e in enviados], [(tx["id"], 20000000)])
        # Cancelar de nuevo devuelve la misma decisión y no pide otro reembolso.
        estado, otra = self.cancelar(r)
        self.assertEqual((estado, otra["reembolso"]["estado"], otra["reembolso"]["porcentaje"]), (200, "aprobado", 100))
        self.assertEqual(len(self.mock.reembolsos()), 1)
        self.assertEqual(self.cupo(r), 10)

    def test_cancelar_con_50_por_ciento_reembolsa_la_mitad(self):
        r = self.reserva(horas_antes=30)
        _, tx, _, _ = self.pagar(r)
        estado, cuerpo = self.cancelar(r)
        rb = cuerpo["reembolso"]
        self.assertEqual((estado, rb["aplica"], rb["porcentaje"], rb["monto"], rb["estado"]),
                         (200, True, 50, 100000, "aprobado"))
        self.assertEqual([(e["transaction_id"], e["amount_in_cents"]) for e in self.mock.reembolsos()],
                         [(tx["id"], 10000000)])

    def test_cancelar_sin_reembolso_a_menos_de_la_ventana(self):
        r = self.reserva(horas_antes=10)
        self.pagar(r)
        estado, cuerpo = self.cancelar(r)
        rb = cuerpo["reembolso"]
        self.assertEqual((estado, cuerpo["estado"], rb["aplica"], rb["porcentaje"], rb["monto"], rb["estado"]),
                         (200, "cancelada", False, 0, 0, "no_aplica"))
        self.assertIn("sin reembolso", rb["motivo"])
        self.assertEqual(self.mock.reembolsos(), [], "no se llama a la pasarela")
        self.assertEqual(self.reembolsos(r), [])
        self.assertEqual(self.booking(r)["estado"], "cancelada")
        self.assertEqual(self.cupo(r), 10)
        self.assertEqual(self.pagos(r)[0]["estado"], "aprobado")

    def test_cancelar_reserva_sin_pagar_cierra_los_intentos(self):
        r = self.reserva()
        self.intento(r)
        estado, cuerpo = self.cancelar(r)
        self.assertEqual((estado, cuerpo["reembolso"]["estado"], cuerpo["reembolso"]["aplica"]), (200, "no_aplica", False))
        self.assertEqual(self.booking(r)["estado"], "cancelada")
        self.assertEqual(self.cupo(r), 10)
        self.assertEqual([x["estado"] for x in self.intentos(r)], ["expirado"])
        self.assertEqual(self.mock.reembolsos(), [])

    def test_cancelar_errores(self):
        r = self.reserva()
        estado, cuerpo = self.cancelar(r, self.beto)
        self.assertEqual((estado, cuerpo["error"]), (403, "NO_ES_DUENO"))
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
        estado, cuerpo = funcion("reservas-cancelar", {"booking_id": "00000000-0000-4000-8000-000000000000"}, self.ana["jwt"])
        self.assertEqual((estado, cuerpo["error"]), (404, "RESERVA_NO_EXISTE"))
        estado, cuerpo = funcion("reservas-cancelar", {"booking_id": "x"}, self.ana["jwt"])
        self.assertEqual((estado, cuerpo["error"]), (400, "SOLICITUD_INVALIDA"))
        self.assertEqual(funcion("reservas-cancelar", {"booking_id": r["id"]})[0], 401)
        rest("PATCH", f"bookings?id=eq.{r['id']}", {"estado": "completada"})
        estado, cuerpo = self.cancelar(r)
        self.assertEqual((estado, cuerpo["error"]), (409, "ESTADO_INVALIDO"))

    def test_reembolso_asincrono_se_resuelve_por_webhook_o_al_reintentar(self):
        self.mock.llamar("/_mock/config", {"refund_force": "pending"})
        r = self.reserva(horas_antes=100)
        _, tx, _, _ = self.pagar(r)
        estado, cuerpo = self.cancelar(r)
        self.assertEqual((estado, cuerpo["reembolso"]["estado"]), (200, "pendiente"))
        rf = self.reembolsos(r)[0]
        self.assertEqual(rf["estado"], "pendiente")
        self.assertTrue(rf["wompi_refund_id"])
        self.assertEqual(self.pagos(r)[0]["estado"], "aprobado", "el pago sigue aprobado hasta que Wompi confirme")
        # Wompi confirma por webhook (refund.updated, firmado con refund.refund_id + refund.status).
        mock_refund = self.mock.reembolsos()[0]
        self.mock.llamar(f"/_mock/refunds/{mock_refund['v2_refund_id']}/status", {"status": "APPROVED"})
        ev = firmar_evento({"event": "refund.updated", "environment": "test", "data": {"refund": {
            "refund_id": rf["wompi_refund_id"], "transaction_id": tx["id"], "status": "APPROVED",
            "amount_in_cents": r["cents"], "currency": "COP", "reference": rf["referencia"]}}},
            ["refund.refund_id", "refund.status"])
        estado, cuerpo = self.webhook(ev)
        self.assertEqual((estado, cuerpo["resultado"]), (200, "reembolso_registrado"))
        self.assertEqual(self.reembolsos(r)[0]["estado"], "aprobado")
        self.assertEqual(self.pagos(r)[0]["estado"], "reembolsado")
        # Un evento de reembolso con firma que no cubre el estado se rechaza.
        mal = firmar_evento({"event": "refund.updated", "data": {"refund": {"refund_id": "x", "status": "APPROVED"}}},
                            ["refund.refund_id"])
        self.assertEqual(self.webhook(mal)[0], 401)
        # Segundo caso: el viajero vuelve a llamar y la función consulta el estado en Wompi.
        r2 = self.reserva(horas_antes=100)
        self.pagar(r2)
        self.assertEqual(self.cancelar(r2)[1]["reembolso"]["estado"], "pendiente")
        mock_refund2 = [x for x in self.mock.reembolsos() if x["v2_refund_id"] != mock_refund["v2_refund_id"]][0]
        self.mock.llamar(f"/_mock/refunds/{mock_refund2['v2_refund_id']}/status", {"status": "APPROVED"})
        estado, cuerpo = self.cancelar(r2)
        self.assertEqual((estado, cuerpo["reembolso"]["estado"]), (200, "aprobado"))
        self.assertEqual(self.pagos(r2)[0]["estado"], "reembolsado")
        self.assertEqual(len(self.mock.reembolsos()), 2, "no se pidió un reembolso nuevo")

    def test_reembolso_rechazado_por_wompi_no_marca_el_pago_como_reembolsado(self):
        self.mock.llamar("/_mock/config", {"refund_force": "declined"})
        r = self.reserva(horas_antes=100)
        self.pagar(r)
        estado, cuerpo = self.cancelar(r)
        self.assertEqual((estado, cuerpo["reembolso"]["estado"]), (200, "rechazado"))
        self.assertEqual(self.reembolsos(r)[0]["estado"], "rechazado")
        self.assertEqual(self.pagos(r)[0]["estado"], "aprobado")

    def test_cancelar_pago_simulado_heredado_no_llama_a_la_pasarela(self):
        r = self.reserva(horas_antes=100)
        rest("PATCH", f"bookings?id=eq.{r['id']}", {"estado": "confirmada"})
        rest("POST", "payments", {"booking_id": r["id"], "metodo": "nequi", "estado": "aprobado", "monto": r["monto"],
                                  "referencia": f"SIM-{r['codigo']}", "provider": "simulado", "simulated": True})
        estado, cuerpo = self.cancelar(r)
        self.assertEqual((estado, cuerpo["reembolso"]["estado"], cuerpo["reembolso"]["porcentaje"]), (200, "aprobado", 100))
        self.assertEqual(self.mock.reembolsos(), [])
        self.assertEqual(self.pagos(r)[0]["estado"], "reembolsado")

    def test_una_sola_reserva_pendiente_por_viajero_y_fecha(self):
        r = self.reserva()
        estado, cuerpo = rpc("create_booking", {"p_plan_date_id": r["plan_date_id"], "p_pax": 1}, jwt=self.ana["jwt"])
        self.assertEqual(estado, 400, cuerpo)
        self.assertIn("RESERVA_PENDIENTE_EXISTENTE", cuerpo["message"])
        self.assertEqual(cuerpo["details"], r["id"], "el detalle trae el id de la reserva pendiente existente")
        self.assertEqual(self.cupo(r), 8, "el rechazo no retiene cupos")
        # Otro viajero reserva la misma fecha sin problema; y tras cancelar la pendiente, Ana puede volver a reservar.
        estado, otra = rpc("create_booking", {"p_plan_date_id": r["plan_date_id"], "p_pax": 1}, jwt=self.beto["jwt"])
        self.assertEqual(estado, 200, otra)
        self.assertEqual(self.cancelar(r)[0], 200)
        estado, nueva = rpc("create_booking", {"p_plan_date_id": r["plan_date_id"], "p_pax": 1}, jwt=self.ana["jwt"])
        self.assertEqual(estado, 200, nueva)
        # Peticiones simultáneas del mismo viajero para otra fecha: solo una reserva queda pendiente.
        r2 = self.reserva(usuario=self.beto)
        resultados = []
        hilos = [threading.Thread(target=lambda: resultados.append(
            rpc("create_booking", {"p_plan_date_id": r2["plan_date_id"], "p_pax": 1}, jwt=self.ana["jwt"])[0]))
            for _ in range(4)]
        for h in hilos:
            h.start()
        for h in hilos:
            h.join()
        self.assertEqual(sorted(resultados), [200, 400, 400, 400], resultados)

    # -- salidas-cancelar ---------------------------------------------------------------
    REASON = "Cierre de la vía por un derrumbe: no se puede llegar al destino."
    NO_REFUNDS = {"aprobados": 0, "pendientes": 0, "rechazados": 0}

    def cancel_departure(self, plan_date_id, caller, reason=REASON):
        body = {"plan_date_id": plan_date_id}
        if reason is not None:
            body["motivo"] = reason
        return funcion("salidas-cancelar", body, caller["jwt"])

    def plan_date(self, plan_date_id):
        return sql_get("plan_dates", f"id=eq.{plan_date_id}&select=*")[0]

    def departure_refunds(self, plan_date_id):
        return sql_get("refunds", f"select=*,bookings!inner(plan_date_id)&bookings.plan_date_id=eq.{plan_date_id}")

    def sold_departure(self, paid=2, unpaid=1):
        """Salida de la agencia desechable: `paid` reservas pagadas en el Wompi falso (2 personas, $ 200.000 cada
        una) y `unpaid` sin pagar, con el checkout abierto. Una reserva por viajero (ana, beto, carla)."""
        plan_date_id = self.datos.departure(agency_id=self.owner["agency_id"])
        paid_bookings, unpaid_bookings = [], []
        for i, traveler in enumerate((self.ana, self.beto, self.carla)[:paid + unpaid]):
            booking = self.datos.book(traveler, plan_date_id)
            booking["traveler"] = traveler
            if i < paid:
                _, booking["tx"], status, body = self.pagar(booking, usuario=traveler)
                self.assertEqual((status, body.get("estado_pago")), (200, "aprobado"), body)
                paid_bookings.append(booking)
            else:
                booking["attempt"] = self.intento(booking, traveler)
                unpaid_bookings.append(booking)
        return plan_date_id, paid_bookings, unpaid_bookings

    def assert_not_cancelled(self, plan_date_id, bookings):
        self.assertIsNone(self.plan_date(plan_date_id)["cancelada_at"])
        for booking in bookings:
            self.assertIn(self.booking(booking)["estado"], ("confirmada", "pendiente_pago"))
        self.assertEqual(self.departure_refunds(plan_date_id), [])
        self.assertEqual(self.mock.reembolsos(), [], "no se llama a la pasarela")

    def test_salida_la_duena_cancela_y_se_devuelve_el_100_por_ciento(self):
        pd, paid, (unpaid,) = self.sold_departure()
        self.assertEqual(self.plan_date(pd)["cupo_disponible"], 4)
        status, body = self.cancel_departure(pd, self.owner, reason=f"  {self.REASON}  ")
        self.assertEqual(status, 200, body)
        self.assertEqual({k: body[k] for k in ("plan_date_id", "ya_cancelada", "motivo", "reservas", "personas",
                                               "total_reembolso", "reembolsos")},
                         {"plan_date_id": pd, "ya_cancelada": False, "motivo": self.REASON, "reservas": 3,
                          "personas": 6, "total_reembolso": 400000,
                          "reembolsos": {**self.NO_REFUNDS, "aprobados": 2}})
        refunds = {x["booking_id"]: x for x in self.departure_refunds(pd)}
        self.assertEqual(sorted(body["detalle_reembolsos"], key=lambda x: x["booking_codigo"]),
                         sorted(({"refund_id": refunds[b["id"]]["id"], "booking_codigo": b["codigo"], "monto": 200000,
                                  "estado": "aprobado"} for b in paid), key=lambda x: x["booking_codigo"]))
        # La fecha queda cancelada por la dueña, con el motivo recortado y los cupos de vuelta.
        date = self.plan_date(pd)
        self.assertIsNotNone(date["cancelada_at"])
        self.assertEqual((date["cancelada_por"], date["motivo_cancelacion"], date["cupo_disponible"]),
                         (self.owner["id"], self.REASON, 10))
        # Las pagadas: canceladas por la salida, reembolso del 100 % aprobado en Wompi y pago reembolsado.
        for b in paid:
            row = self.booking(b)
            self.assertEqual((row["estado"], row["cancelacion_origen"], row["motivo_cancelacion"]),
                             ("cancelada", "salida_cancelada", self.REASON))
            self.assertEqual(self.pagos(b)[0]["estado"], "reembolsado")
            refund = refunds[b["id"]]
            self.assertEqual((refund["origen"], refund["porcentaje"], float(refund["monto"]), refund["estado"],
                              refund["referencia"]),
                             ("cancelacion", 100, float(b["monto"]), "aprobado", f"RF-{b['codigo']}"))
            self.assertTrue(refund["wompi_refund_id"])
        self.assertEqual(sorted((e["transaction_id"], e["amount_in_cents"], e["reference"]) for e in self.mock.reembolsos()),
                         sorted((b["tx"]["id"], b["cents"], f"RF-{b['codigo']}") for b in paid))
        # La que no alcanzó a pagar: cancelada sin reembolso y con el checkout cerrado.
        row = self.booking(unpaid)
        self.assertEqual((row["estado"], row["cancelacion_origen"]), ("cancelada", "salida_cancelada"))
        self.assertEqual(self.reembolsos(unpaid), [])
        self.assertEqual([x["estado"] for x in self.intentos(unpaid)], ["expirado"])
        # Si Wompi le aprueba el pago tarde, se le devuelve completo (H7), fuera de esta función.
        attempt = unpaid["attempt"]
        tx = self.mock.transaccion(attempt["referencia"], attempt["amount_in_cents"])
        status, event = self.webhook(evento_tx(tx))
        self.assertEqual((status, event["resultado"]), (200, "aprobado_tarde"))
        self.assertEqual([(x["origen"], x["porcentaje"], x["estado"]) for x in self.reembolsos(unpaid)],
                         [("pago_tardio", 100, "aprobado")])
        # Reintento sin motivo: el mismo resultado, sin filas nuevas ni otro pedido a Wompi (el tardío no entra).
        status, retry = self.cancel_departure(pd, self.owner, reason=None)
        self.assertEqual(status, 200, retry)
        self.assertEqual((retry["ya_cancelada"], retry["motivo"], retry["reservas"], retry["total_reembolso"],
                          retry["reembolsos"]),
                         (True, self.REASON, 3, 400000, {**self.NO_REFUNDS, "aprobados": 2}))
        self.assertEqual(sorted(x["refund_id"] for x in retry["detalle_reembolsos"]),
                         sorted(x["id"] for x in refunds.values()))
        self.assertEqual(len(self.departure_refunds(pd)), 3, "2 de la cancelación + 1 del pago tardío")
        self.assertEqual(len(self.mock.reembolsos()), 3)

    def test_salida_el_admin_tambien_puede_cancelarla(self):
        pd, (paid,), _ = self.sold_departure(paid=1, unpaid=0)
        status, body = self.cancel_departure(pd, self.admin)
        self.assertEqual(status, 200, body)
        self.assertEqual((body["ya_cancelada"], body["reservas"], body["reembolsos"]),
                         (False, 1, {**self.NO_REFUNDS, "aprobados": 1}))
        self.assertEqual(self.plan_date(pd)["cancelada_por"], self.admin["id"])
        self.assertEqual(self.pagos(paid)[0]["estado"], "reembolsado")

    def test_salida_de_otra_agencia_o_de_un_viajero_es_403_sin_efectos(self):
        pd, paid, unpaid = self.sold_departure(paid=1, unpaid=1)
        # Ni otra agencia, ni un viajero, ni uno CON reserva en esa fecha. El actor sale del JWT, nunca del cuerpo.
        for caller in (self.other_agency, self.carla, paid[0]["traveler"]):
            status, body = funcion("salidas-cancelar", {"plan_date_id": pd, "motivo": self.REASON,
                                                        "p_actor_id": self.owner["id"], "actor_id": self.owner["id"]},
                                   caller["jwt"])
            self.assertEqual((status, body["error"]), (403, "NO_AUTORIZADO"), caller["email"])
            self.assertTrue(body["mensaje"])
        self.assert_not_cancelled(pd, paid + unpaid)
        self.assertEqual(self.plan_date(pd)["cupo_disponible"], 6)

    def test_salida_sin_sesion_es_401_sin_efectos(self):
        pd, paid, _ = self.sold_departure(paid=1, unpaid=0)
        body = {"plan_date_id": pd, "motivo": self.REASON}
        self.assertEqual(funcion("salidas-cancelar", body)[0], 401)
        self.assertEqual(funcion("salidas-cancelar", body, jwt="x.y.z")[0], 401)
        # La llave anónima pasa el gateway (es un JWT válido) pero no es una sesión: la función responde su 401.
        status, response = funcion("salidas-cancelar", body, jwt=ANON)
        self.assertEqual((status, response["error"]), (401, "NO_AUTENTICADO"))
        self.assert_not_cancelled(pd, paid)

    def test_salida_valida_la_solicitud_y_el_motivo(self):
        pd, paid, _ = self.sold_departure(paid=1, unpaid=0)
        jwt = self.owner["jwt"]
        cases = (
            ({"plan_date_id": "no-es-uuid", "motivo": self.REASON}, 400, "SOLICITUD_INVALIDA"),
            ({"motivo": self.REASON}, 400, "SOLICITUD_INVALIDA"),
            ({"plan_date_id": pd, "motivo": 1234567890123}, 400, "SOLICITUD_INVALIDA"),
            # Sin motivo solo vale en un reintento (con la fecha ya cancelada).
            ({"plan_date_id": pd}, 400, "MOTIVO_INVALIDO"),
            ({"plan_date_id": pd, "motivo": None}, 400, "MOTIVO_INVALIDO"),
            ({"plan_date_id": pd, "motivo": "Corto 9 c"}, 400, "MOTIVO_INVALIDO"),
            ({"plan_date_id": pd, "motivo": "    Lluvia      "}, 400, "MOTIVO_INVALIDO"),
            ({"plan_date_id": pd, "motivo": "x" * 301}, 400, "MOTIVO_INVALIDO"),
            ({"plan_date_id": "00000000-0000-4000-8000-000000000000", "motivo": self.REASON}, 404, "FECHA_NO_EXISTE"),
        )
        for request, code, error in cases:
            status, response = funcion("salidas-cancelar", request, jwt)
            self.assertEqual((status, response.get("error")), (code, error), request)
        status, response = funcion("salidas-cancelar", crudo=b"{no json", jwt=jwt)
        self.assertEqual((status, response["error"]), (400, "SOLICITUD_INVALIDA"))
        status, response = funcion("salidas-cancelar", jwt=jwt, metodo="GET")
        self.assertEqual((status, response["error"]), (405, "METODO_NO_PERMITIDO"))
        self.assert_not_cancelled(pd, paid)
        # 300 caracteres (recortados) sí valen.
        status, response = self.cancel_departure(pd, self.owner, reason="  " + "y" * 300 + "  ")
        self.assertEqual((status, response.get("motivo")), (200, "y" * 300), response)

    def test_salida_que_ya_partio_es_409_sin_efectos(self):
        pd = self.datos.departure(hours_ahead=-1, agency_id=self.owner["agency_id"])
        status, response = self.cancel_departure(pd, self.owner)
        self.assertEqual((status, response["error"]), (409, "FECHA_YA_SALIO"))
        self.assertTrue(response["mensaje"])
        self.assertIsNone(self.plan_date(pd)["cancelada_at"])

    def test_salida_con_wompi_caido_queda_pendiente_y_el_reintento_la_termina(self):
        pd, paid, _ = self.sold_departure(paid=2, unpaid=0)
        self.mock.llamar("/_mock/config", {"refund_force": "unavailable"})
        status, body = self.cancel_departure(pd, self.owner)
        self.assertEqual(status, 200, body)
        self.assertEqual((body["ya_cancelada"], body["reservas"], body["reembolsos"]),
                         (False, 2, {**self.NO_REFUNDS, "pendientes": 2}))
        self.assertEqual({x["estado"] for x in body["detalle_reembolsos"]}, {"pendiente"})
        # La salida sí quedó cancelada; el dinero sigue en camino: reembolso pendiente y pago aprobado.
        self.assertIsNotNone(self.plan_date(pd)["cancelada_at"])
        for b in paid:
            self.assertEqual(self.booking(b)["estado"], "cancelada")
            self.assertEqual(self.pagos(b)[0]["estado"], "aprobado")
        self.assertEqual({x["estado"] for x in self.departure_refunds(pd)}, {"pendiente"})
        self.assertEqual(self.mock.reembolsos(), [])
        # Wompi vuelve: «Reintentar reembolsos» (sin motivo) pide los dos pendientes, una sola vez.
        self.mock.llamar("/_mock/config", {"refund_force": None})
        status, body = self.cancel_departure(pd, self.owner, reason=None)
        self.assertEqual(status, 200, body)
        self.assertEqual((body["ya_cancelada"], body["reembolsos"]), (True, {**self.NO_REFUNDS, "aprobados": 2}))
        for b in paid:
            self.assertEqual(self.pagos(b)[0]["estado"], "reembolsado")
        self.assertEqual(len(self.mock.reembolsos()), 2)
        # Otro reintento, ahora con el motivo guardado: no pide nada nuevo ni crea filas.
        status, body = self.cancel_departure(pd, self.owner, reason=self.REASON)
        self.assertEqual((status, body["reembolsos"]), (200, {**self.NO_REFUNDS, "aprobados": 2}))
        self.assertEqual(len(self.mock.reembolsos()), 2)
        self.assertEqual(len(self.departure_refunds(pd)), 2)

    def test_salida_un_reembolso_que_falla_no_detiene_a_los_demas(self):
        pd, (ok, declined, down), _ = self.sold_departure(paid=3, unpaid=0)
        self.mock.llamar("/_mock/config", {"refund_force_tx": {declined["tx"]["id"]: "declined",
                                                               down["tx"]["id"]: "unavailable"}})
        status, body = self.cancel_departure(pd, self.owner)
        self.assertEqual(status, 200, body)
        self.assertEqual(body["reembolsos"], {"aprobados": 1, "pendientes": 1, "rechazados": 1})
        self.assertEqual({x["booking_codigo"]: x["estado"] for x in body["detalle_reembolsos"]},
                         {ok["codigo"]: "aprobado", declined["codigo"]: "rechazado", down["codigo"]: "pendiente"})
        self.assertEqual([self.pagos(b)[0]["estado"] for b in (ok, declined, down)],
                         ["reembolsado", "aprobado", "aprobado"])
        self.assertEqual(len(self.mock.reembolsos()), 2, "el caído no llegó a Wompi")
        # Reintento con Wompi sano: solo se pide el pendiente; el rechazado no se repite (se resuelve a mano, R3).
        self.mock.llamar("/_mock/config", {"refund_force_tx": {}})
        status, body = self.cancel_departure(pd, self.owner, reason=None)
        self.assertEqual(status, 200, body)
        self.assertEqual(body["reembolsos"], {"aprobados": 2, "pendientes": 0, "rechazados": 1})
        self.assertEqual(sorted(e["transaction_id"] for e in self.mock.reembolsos()),
                         sorted(b["tx"]["id"] for b in (ok, declined, down)))
        self.assertEqual(self.pagos(down)[0]["estado"], "reembolsado")
        self.assertEqual(len(self.departure_refunds(pd)), 3)

    # -- cuenta-eliminar ----------------------------------------------------------------
    # Las carreras (una reserva que aparece entre la revisión y el borrado) y los fallos de Storage o de GoTrue no se
    # pueden provocar a voluntad por HTTP: van en account_deletion.test.ts (Node).
    DELETED = {"eliminada": True}

    def delete_account(self, user, body=None):
        return funcion("cuenta-eliminar", {} if body is None else body, user["jwt"])

    def consents(self, user):
        return sql_get("consents", f"user_id=eq.{user['id']}&select=tipo")

    def traveler_with_photos(self, name):
        """Viajero desechable que aceptó los documentos al registrarse (2 consentimientos), con su avatar (0020: subido
        con su sesión y guardado en foto_path) y una foto vieja de 0019 que la app no alcanzó a borrar."""
        user = self.datos.usuario(name, consent=True)
        upload_photo(f"{user['id']}/avatar", jwt=user["jwt"])
        status, rows = rest("PATCH", f"profiles?id=eq.{user['id']}", {"foto_path": f"{user['id']}/avatar"})
        self.assertEqual(status, 200, rows)
        upload_photo(f"{user['id']}/1700000000.jpg", "image/jpeg")
        user["photos"] = [f"{user['id']}/1700000000.jpg", f"{user['id']}/avatar"]
        self.assertEqual(storage_list(user["id"]), user["photos"])
        self.assertEqual(len(self.consents(user)), 2)
        return user

    def assert_account_intact(self, user, photos):
        self.assertEqual(auth_user_status(user), 200, "el usuario sigue en Auth")
        self.assertEqual(len(sql_get("profiles", f"id=eq.{user['id']}&select=id")), 1, "el perfil sigue")
        self.assertEqual(storage_list(user["id"]), photos, "las fotos siguen")

    def assert_account_gone(self, user):
        self.assertEqual(auth_user_status(user), 404, "sin usuario en Auth")
        self.assertEqual(sql_get("profiles", f"id=eq.{user['id']}&select=id"), [], "sin perfil")
        self.assertEqual(self.consents(user), [], "sin consentimientos")
        self.assertEqual(storage_list(user["id"]), [], "sin fotos en profile-photos/<uid>/")

    def footprint(self, booking):
        """Lo contable de una reserva: estado, monto, pagos, intentos y reembolsos."""
        row = self.booking(booking)
        return (row["estado"], row["monto_total"],
                sorted((p["id"], p["estado"], p["monto"]) for p in self.pagos(booking)),
                sorted((a["id"], a["estado"]) for a in self.intentos(booking)),
                sorted((r["id"], r["estado"], r["monto"], r["origen"]) for r in self.reembolsos(booking)))

    def review_author(self, review_id):
        """Cómo firma la reseña en el panel de la agencia (resenas_agencia, nombre corto)."""
        status, rows = rpc("resenas_agencia", {"p_limite": 50}, jwt=self.owner["jwt"])
        self.assertEqual(status, 200, rows)
        return next(row["nombre_corto"] for row in rows if row["id"] == review_id)

    def test_cuenta_el_viajero_la_elimina_y_su_historial_queda_anonimo(self):
        user = self.traveler_with_photos("elimina")
        # Una reserva pagada y cancelada con su reembolso del 100 % aprobado (pago, intento y reembolso).
        cancelled = self.datos.book(user, self.datos.departure(agency_id=self.owner["agency_id"]))
        _, _, status, paid = self.pagar(cancelled, usuario=user)
        self.assertEqual((status, paid["estado_pago"]), (200, "aprobado"), paid)
        self.assertEqual(self.cancelar(cancelled, user)[1]["reembolso"]["estado"], "aprobado")
        # Una completada con su reseña.
        pd = self.datos.departure(agency_id=self.owner["agency_id"])
        completed = self.datos.book(user, pd)
        rest("PATCH", f"bookings?id=eq.{completed['id']}", {"estado": "completada"})
        status, review = rest("POST", "reviews", {"booking_id": completed["id"], "calificacion": 4,
                                                  "comentario": "Muy bien organizado."})
        self.assertEqual(status, 201, review)
        review = review[0]
        plan_id = sql_get("plan_dates", f"id=eq.{pd}&select=plan_id")[0]["plan_id"]
        rating = sql_get("plans", f"id=eq.{plan_id}&select=rating_promedio,reviews_count")[0]
        self.assertEqual(rating["reviews_count"], 1)
        self.assertNotEqual(self.review_author(review["id"]), "Viajero")
        footprint = {b["id"]: self.footprint(b) for b in (cancelled, completed)}

        status, body = self.delete_account(user)
        self.assertEqual((status, body), (200, self.DELETED))

        # La cuenta ya no existe: ni Auth, ni perfil, ni consentimientos, ni fotos (el avatar y la vieja).
        self.assert_account_gone(user)
        # El historial sigue, anónimo y con los mismos estados y montos (deber contable).
        for b in (cancelled, completed):
            self.assertIsNone(self.booking(b)["viajero_id"])
            self.assertEqual(self.footprint(b), footprint[b["id"]])
        self.assertEqual(self.pagos(cancelled)[0]["estado"], "reembolsado")
        self.assertEqual([x["estado"] for x in self.reembolsos(cancelled)], ["aprobado"])
        # La reseña sigue publicada, firmada «Viajero», y el promedio del plan no cambia (reseñas i).
        self.assertEqual(sql_get("reviews", f"id=eq.{review['id']}&select=viajero_id,calificacion,comentario"),
                         [{"viajero_id": None, "calificacion": 4, "comentario": "Muy bien organizado."}])
        self.assertEqual(self.review_author(review["id"]), "Viajero")
        self.assertEqual(sql_get("plans", f"id=eq.{plan_id}&select=rating_promedio,reviews_count")[0], rating)
        # Con el token viejo ya no hay sesión: GoTrue ya no conoce al usuario.
        status, again = self.delete_account(user)
        self.assertEqual((status, again["error"]), (401, "NO_AUTENTICADO"))

    def test_cuenta_es_siempre_la_del_jwt_nunca_la_del_cuerpo(self):
        user = self.datos.usuario("cuerpo")
        upload_photo(f"{self.carla['id']}/avatar")
        others = {key: self.carla["id"] for key in ("user_id", "p_user_id", "id", "viajero_id")}
        status, body = self.delete_account(user, others)
        self.assertEqual((status, body), (200, self.DELETED))
        self.assert_account_gone(user)
        self.assert_account_intact(self.carla, [f"{self.carla['id']}/avatar"])

    def test_cuenta_con_reservas_activas_o_reembolsos_en_curso_es_409_sin_tocar_nada(self):
        user = self.traveler_with_photos("pendiente")
        booking = self.datos.book(user, self.datos.departure(agency_id=self.owner["agency_id"]))

        def assert_blocked(active, refunding):
            status, body = self.delete_account(user)
            self.assertEqual((status, body.get("error"), body.get("reservas_activas"), body.get("reembolsos_en_curso")),
                             (409, "CUENTA_CON_PENDIENTES", active, refunding), body)
            self.assertTrue(body["mensaje"])
            # Nada borrado: ni las fotos (se borran después de revisar), ni el usuario, ni sus datos.
            self.assert_account_intact(user, user["photos"])
            self.assertEqual(len(self.consents(user)), 2)
            self.assertEqual(self.booking(booking)["viajero_id"], user["id"])

        # 1. Pendiente de pago con la retención de 30 minutos vigente.
        assert_blocked([booking["codigo"]], [])
        # 2. Confirmada (pagada en el Wompi falso) que no ha salido.
        _, _, status, paid = self.pagar(booking, usuario=user)
        self.assertEqual((status, paid["estado_pago"]), (200, "aprobado"), paid)
        assert_blocked([booking["codigo"]], [])
        # 3. Cancelada con el reembolso en curso (Wompi lo deja pendiente).
        self.mock.llamar("/_mock/config", {"refund_force": "pending"})
        status, cancelled = self.cancelar(booking, user)
        self.assertEqual((status, cancelled["reembolso"]["estado"]), (200, "pendiente"), cancelled)
        assert_blocked([], [booking["codigo"]])
        # Cuando Wompi aprueba el reembolso ya no queda nada pendiente: la cuenta se elimina.
        self.mock.llamar(f"/_mock/refunds/{self.mock.reembolsos()[0]['v2_refund_id']}/status", {"status": "APPROVED"})
        self.assertEqual(self.cancelar(booking, user)[1]["reembolso"]["estado"], "aprobado")
        status, body = self.delete_account(user)
        self.assertEqual((status, body), (200, self.DELETED))
        self.assert_account_gone(user)
        self.assertIsNone(self.booking(booking)["viajero_id"])

    def test_cuenta_de_agencia_o_admin_es_403_sin_tocar_nada(self):
        for user in (self.other_agency, self.admin):
            with self.subTest(cuenta=user["email"]):
                upload_photo(f"{user['id']}/avatar")
                status, body = self.delete_account(user)
                self.assertEqual((status, body["error"]), (403, "CUENTA_NO_ELIMINABLE"))
                self.assertTrue(body["mensaje"])
                self.assert_account_intact(user, [f"{user['id']}/avatar"])
        self.assertEqual(sql_get("agencies", f"id=eq.{self.other_agency['agency_id']}&select=owner_user_id"),
                         [{"owner_user_id": self.other_agency["id"]}])

    def test_cuenta_sin_sesion_es_401_y_solo_acepta_post(self):
        self.assertEqual(funcion("cuenta-eliminar", {})[0], 401)
        self.assertEqual(funcion("cuenta-eliminar", {}, jwt="x.y.z")[0], 401)
        # La llave anónima pasa el gateway (es un JWT válido) pero no es una sesión: la función responde su 401.
        status, body = funcion("cuenta-eliminar", {}, jwt=ANON)
        self.assertEqual((status, body["error"]), (401, "NO_AUTENTICADO"))
        status, body = funcion("cuenta-eliminar", jwt=self.carla["jwt"], metodo="GET")
        self.assertEqual((status, body["error"]), (405, "METODO_NO_PERMITIDO"))
        self.assertEqual(auth_user_status(self.carla), 200)

    # -- el viajero ya no puede saltarse la pasarela ---------------------------------
    def test_el_viajero_no_puede_confirmar_ni_cancelar_por_postgrest(self):
        r = self.reserva()
        ana = self.ana["jwt"]
        # Las RPC viejas ya no existen.
        for nombre, args in (("confirm_payment", {"p_booking_id": r["id"], "p_metodo": "nequi"}),
                             ("cancel_booking", {"p_booking_id": r["id"]})):
            estado, cuerpo = rpc(nombre, args, jwt=ana)
            self.assertEqual(estado, 404, (nombre, cuerpo))
        # Las nuevas son solo de service_role.
        intentos = (
            ("aplicar_resultado_pago", {"p_referencia": "x", "p_transaction_id": "t", "p_status": "APPROVED",
                                        "p_amount_in_cents": 1, "p_metodo": "CARD", "p_raw": {}}),
            ("cancelar_reserva", {"p_booking_id": r["id"], "p_viajero_id": self.ana["id"]}),
            ("crear_intento_pago", {"p_booking_id": r["id"], "p_viajero_id": self.ana["id"]}),
            ("registrar_resultado_reembolso", {"p_refund_id": r["id"], "p_estado": "aprobado", "p_wompi_refund_id": None,
                                               "p_raw": {}}),
            ("reembolso_por_politica", {"p_booking_id": r["id"]}),
        )
        for nombre, args in intentos:
            for quien, kw in (("viajero", {"jwt": ana}), ("anon", {"anon": True})):
                estado, cuerpo = rpc(nombre, args, **kw)
                self.assertIn(estado, (401, 403), (nombre, quien, estado, cuerpo))
        # Ni escribiendo directo en las tablas.
        estado, _ = rest("PATCH", f"bookings?id=eq.{r['id']}", {"estado": "confirmada"}, jwt=ana)
        self.assertIn(estado, (200, 204, 401, 403))
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago", "PATCH directo no confirma")
        estado, _ = rest("POST", "payments", {"booking_id": r["id"], "metodo": "nequi", "estado": "aprobado",
                                              "monto": 1, "referencia": "HACK-1"}, jwt=ana)
        self.assertIn(estado, (401, 403))
        self.assertEqual(self.pagos(r), [])
        estado, _ = rest("POST", "refunds", {"booking_id": r["id"], "referencia": "HACK", "monto": 1, "porcentaje": 100,
                                             "origen": "cancelacion", "motivo": "x"}, jwt=ana)
        self.assertIn(estado, (401, 403))
        self.assertIn(rest("GET", "payment_attempts?select=id", jwt=ana)[0], (401, 403))
        # La vista previa de la política sí es suya (solo lectura).
        estado, vista = rpc("vista_previa_cancelacion", {"p_booking_id": r["id"]}, jwt=ana)
        self.assertEqual((estado, vista["aplica"]), (200, False))
        estado, _ = rpc("vista_previa_cancelacion", {"p_booking_id": r["id"]}, jwt=self.beto["jwt"])
        self.assertEqual(estado, 400, "NO_ES_DUENO llega como error de PostgREST")

    def test_el_viajero_lee_sus_reembolsos_sin_el_raw(self):
        r = self.reserva(horas_antes=100)
        self.pagar(r)
        self.cancelar(r)
        columnas = "id,booking_id,monto,porcentaje,estado,origen,motivo,wompi_refund_id"
        estado, filas = rest("GET", f"refunds?booking_id=eq.{r['id']}&select={columnas}", jwt=self.ana["jwt"])
        self.assertEqual((estado, len(filas), filas[0]["porcentaje"]), (200, 1, 100))
        estado, _ = rest("GET", f"refunds?booking_id=eq.{r['id']}&select=raw", jwt=self.ana["jwt"])
        self.assertIn(estado, (401, 403))
        estado, filas = rest("GET", f"refunds?booking_id=eq.{r['id']}&select={columnas}", jwt=self.beto["jwt"])
        self.assertEqual((estado, filas), (200, []), "otro viajero no ve reembolsos ajenos")

    def test_zz_wompi_caido_responde_502_sin_efectos(self):
        # Se apaga el Wompi simulado: el webhook y la verificación responden 502 y no tocan nada. Va el último
        # (nombre «zz») y el mock se vuelve a levantar al terminar, pase lo que pase, para no afectar a otras pruebas.
        r = self.reserva()
        i = self.intento(r)
        tx = self.mock.transaccion(i["referencia"], i["amount_in_cents"])
        terminar(self.mock_proc)
        try:
            time.sleep(1)
            estado, cuerpo = self.webhook(evento_tx(tx))
            self.assertEqual((estado, cuerpo.get("error")), (502, "WOMPI_NO_DISPONIBLE"), cuerpo)
            estado, cuerpo = self.verificar({"transaction_id": tx["id"]})
            self.assertEqual((estado, cuerpo.get("error")), (502, "WOMPI_NO_DISPONIBLE"), cuerpo)
        finally:
            type(self).arrancar_mock()
        self.assertEqual(self.booking(r)["estado"], "pendiente_pago")
        self.assertEqual(self.pagos(r), [])
        self.assertEqual(self.reembolsos(r), [])
        self.assertEqual([x["estado"] for x in self.intentos(r)], ["pendiente"])
        self.assertIsNone(self.intentos(r)[0]["wompi_transaction_id"])


# ---------------------------------------------------------------------------
# Guardia solo-prueba con llaves y URL «de producción»
# ---------------------------------------------------------------------------
class TestGuardiaSoloPrueba(unittest.TestCase):
    PROD = {
        "WOMPI_ENV": "sandbox",
        "WOMPI_API_URL": "https://production.wompi.co/v1",
        "WOMPI_CHECKOUT_URL": "https://checkout.wompi.co/p/",
        "WOMPI_PUBLIC_KEY": "pub_prod_FALSA_NO_REAL",
        "WOMPI_PRIVATE_KEY": "prv_prod_FALSA_NO_REAL",
        "WOMPI_EVENTS_SECRET": "prod_events_FALSA_NO_REAL",
        "WOMPI_INTEGRITY_SECRET": "prod_integrity_FALSA_NO_REAL",
    }

    @classmethod
    def setUpClass(cls):
        cls.datos = Datos()
        cls.servidor = None
        try:
            cls.servidor = Servidor(cls.PROD)
            cls.ana = cls.datos.usuario("guardia")
        except BaseException:
            cls.tearDownClass()
            raise

    @classmethod
    def tearDownClass(cls):
        try:
            cls.datos.limpiar()
        finally:
            if cls.servidor:
                cls.servidor.cerrar()

    def test_todas_las_funciones_responden_503_solo_modo_prueba(self):
        r = self.datos.reserva(self.ana)
        jwt = self.ana["jwt"]
        llamadas = [
            ("pagos-iniciar", {"booking_id": r["id"], "redirect_url": REDIRECT_OK}),
            ("pagos-verificar", {"booking_id": r["id"]}),
            ("pagos-webhook", {"event": "transaction.updated"}),
            ("reservas-cancelar", {"booking_id": r["id"]}),
            ("salidas-cancelar", {"plan_date_id": r["plan_date_id"], "motivo": "Motivo de prueba de la guardia"}),
            # cuenta-eliminar no está a propósito: no toca pagos (ver la prueba siguiente).
        ]
        for nombre, cuerpo in llamadas:
            with self.subTest(funcion=nombre):
                estado, resp = funcion(nombre, cuerpo, jwt)
                self.assertEqual((estado, resp["error"]), (503, "SOLO_MODO_PRUEBA"))
                texto = json.dumps(resp)
                self.assertNotIn("FALSA_NO_REAL", texto, "la respuesta no revela el valor de las llaves")
        # Sin ningún efecto: ni intentos ni cambios en la reserva ni en la fecha.
        self.assertEqual(sql_get("payment_attempts", f"booking_id=eq.{r['id']}&select=id"), [])
        self.assertEqual(sql_get("bookings", f"id=eq.{r['id']}&select=estado")[0]["estado"], "pendiente_pago")
        self.assertIsNone(sql_get("plan_dates", f"id=eq.{r['plan_date_id']}&select=cancelada_at")[0]["cancelada_at"])

    def test_cuenta_eliminar_no_pasa_por_la_guardia_de_wompi(self):
        # Eliminar la cuenta no toca pagos ni llama a Wompi (D-g): con las llaves «de producción» sigue funcionando, y
        # una configuración de pagos mal puesta no le quita a nadie el derecho a eliminar sus datos.
        user = self.datos.usuario("guardia-cuenta")
        status, body = funcion("cuenta-eliminar", {}, user["jwt"])
        self.assertEqual((status, body), (200, {"eliminada": True}))
        self.assertEqual(auth_user_status(user), 404)


def main():
    cargador = unittest.TestLoader()
    if sys.argv[1:]:  # p. ej.: TestPagos.test_cancelar_con_50_por_ciento_reembolsa_la_mitad
        suite = cargador.loadTestsFromNames(sys.argv[1:], sys.modules[__name__])
    else:
        suite = unittest.TestSuite([cargador.loadTestsFromTestCase(TestPagos),
                                    cargador.loadTestsFromTestCase(TestGuardiaSoloPrueba)])
    resultado = unittest.TextTestRunner(verbosity=2).run(suite)
    sys.exit(0 if resultado.wasSuccessful() else 1)


if __name__ == "__main__":
    main()
