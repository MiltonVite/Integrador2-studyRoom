import unittest
from datetime import datetime, timedelta
import httpx
from app.main import app
from app.db.session import SessionLocal, engine
from app.db.init_db import init_db

class TestStudyRoomAPI(unittest.IsolatedAsyncioTestCase):
    @classmethod
    def setUpClass(cls):
        db = SessionLocal()
        try:
            init_db(db, engine)
        finally:
            db.close()

    async def asyncSetUp(self):
        self.transport = httpx.ASGITransport(app=app)
        self.client = httpx.AsyncClient(transport=self.transport, base_url="http://test")

        # Login as admin
        resp = await self.client.post("/api/v1/auth/login", json={
            "identificador": "ADM001",
            "contrasena": "admin123"
        })
        self.assertEqual(resp.status_code, 200, f"Login failed: {resp.text}")
        data = resp.json()
        self.token = data["access_token"]
        self.headers = {"Authorization": f"Bearer {self.token}"}

    async def asyncTearDown(self):
        await self.client.aclose()

    async def test_01_health_and_root(self):
        resp = await self.client.get("/health")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json(), {"status": "ok"})

        resp_root = await self.client.get("/")
        self.assertEqual(resp_root.status_code, 200)
        self.assertIn("version", resp_root.json())

    async def test_02_auth_me(self):
        resp = await self.client.get("/api/v1/auth/me", headers=self.headers)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["usuario"]["codigo_institucional"], "ADM001")
        self.assertIn("VER_DASHBOARD", data["permisos"])

    async def test_03_login_invalid(self):
        resp = await self.client.post("/api/v1/auth/login", json={
            "identificador": "ADM001",
            "contrasena": "clave_erronea_999"
        })
        self.assertEqual(resp.status_code, 401)

    async def test_04_rooms_and_catalogs(self):
        resp_rooms = await self.client.get("/api/v1/rooms")
        self.assertEqual(resp_rooms.status_code, 200)
        rooms = resp_rooms.json()
        self.assertGreaterEqual(len(rooms), 6)
        self.assertEqual(rooms[0]["codigo"], "SALA-A101")

        resp_cat = await self.client.get("/api/v1/rooms/catalogs")
        self.assertEqual(resp_cat.status_code, 200)
        cat = resp_cat.json()
        self.assertTrue(len(cat["pabellones"]) > 0)
        self.assertTrue(len(cat["tipos_sala"]) > 0)
        self.assertTrue(len(cat["estados_sala"]) > 0)

    async def test_05_reservations_crud_and_conflict(self):
        now = datetime.utcnow()
        h_inicio = (now + timedelta(hours=10)).isoformat()
        h_fin = (now + timedelta(hours=11)).isoformat()

        create_payload = {
            "sala_id": 1,
            "cantidad_integrantes": 4,
            "hora_inicio": h_inicio,
            "hora_fin": h_fin,
            "notas": "Sesión de estudio algoritmos",
            "codigo_estudiante": "U20211045"
        }
        resp = await self.client.post("/api/v1/reservations", json=create_payload, headers=self.headers)
        self.assertEqual(resp.status_code, 201)
        res_data = resp.json()
        res_id = res_data["id"]
        self.assertEqual(res_data["sala_id"], 1)

        # Probar conflicto: intentar reservar la misma sala en el mismo horario
        resp_conflict = await self.client.post("/api/v1/reservations", json=create_payload, headers=self.headers)
        self.assertEqual(resp_conflict.status_code, 409)

        # Probar validación de capacidad excedida (sala 1 tiene aforo max 6)
        exceed_payload = create_payload.copy()
        exceed_payload["cantidad_integrantes"] = 15
        exceed_payload["hora_inicio"] = (now + timedelta(hours=12)).isoformat()
        exceed_payload["hora_fin"] = (now + timedelta(hours=13)).isoformat()
        resp_exceed = await self.client.post("/api/v1/reservations", json=exceed_payload, headers=self.headers)
        self.assertEqual(resp_exceed.status_code, 400)

        # Cancelar la reserva creada
        resp_cancel = await self.client.post(f"/api/v1/reservations/{res_id}/cancel", headers=self.headers)
        self.assertEqual(resp_cancel.status_code, 200)

    async def test_06_waiting_list_flow(self):
        payload = {
            "sala_id": 2,
            "cantidad_integrantes": 3,
            "codigo_estudiante": "U20184421"
        }
        resp = await self.client.post("/api/v1/waiting-list", json=payload, headers=self.headers)
        self.assertEqual(resp.status_code, 201)
        wl_id = resp.json()["id"]

        # Consultar lista
        resp_list = await self.client.get("/api/v1/waiting-list", headers=self.headers)
        self.assertEqual(resp_list.status_code, 200)
        self.assertTrue(any(item["id"] == wl_id for item in resp_list.json()))

        # Asignar a sala 2
        resp_assign = await self.client.post(f"/api/v1/waiting-list/{wl_id}/assign", json={"sala_id": 2, "duracion_minutos": 45}, headers=self.headers)
        self.assertEqual(resp_assign.status_code, 200)
        self.assertIn("reserva_id", resp_assign.json())

    async def test_07_users_crud_and_soft_delete(self):
        import random
        num = random.randint(1000, 9999)
        nuevo_user = {
            "codigo_institucional": f"U{num}8877",
            "nombre_completo": "Test User Automático",
            "correo": f"u{num}8877@utp.edu.pe",
            "password": "password123",
            "rol_id": 3, # OPERADOR
            "departamento": "TI Pruebas",
            "telefono": "999888777"
        }
        resp = await self.client.post("/api/v1/users", json=nuevo_user, headers=self.headers)
        self.assertEqual(resp.status_code, 201)
        u_id = resp.json()["id"]

        # Toggle status
        resp_toggle = await self.client.patch(f"/api/v1/users/{u_id}/toggle-status", headers=self.headers)
        self.assertEqual(resp_toggle.status_code, 200)
        self.assertEqual(resp_toggle.json()["esta_activo"], False)

        # Soft delete
        resp_del = await self.client.delete(f"/api/v1/users/{u_id}", headers=self.headers)
        self.assertEqual(resp_del.status_code, 200)

        # Verificar que ya no aparece en get
        resp_get = await self.client.get(f"/api/v1/users/{u_id}", headers=self.headers)
        self.assertEqual(resp_get.status_code, 404)

    async def test_08_alerts_and_resolution(self):
        alert_payload = {
            "sala_id": 1,
            "tipo_alerta_codigo": "COMIDA_PROHIBIDA",
            "descripcion": "Detección de snack en Sala 101"
        }
        resp = await self.client.post("/api/v1/alerts", json=alert_payload, headers=self.headers)
        self.assertEqual(resp.status_code, 201)
        alerta_id = resp.json()["id"]

        # Resolver alerta
        resp_res = await self.client.patch(f"/api/v1/alerts/{alerta_id}/resolve", json={
            "accion": "MANTENER_RESERVA",
            "motivo": "Estudiantes guardaron el alimento"
        }, headers=self.headers)
        self.assertEqual(resp_res.status_code, 200)

    async def test_09_settings_get_and_update(self):
        resp = await self.client.get("/api/v1/settings", headers=self.headers)
        self.assertEqual(resp.status_code, 200)
        settings_list = resp.json()
        self.assertTrue(len(settings_list) > 0)

        update_payload = {
            "configs": {
                "MINUTOS_TOLERANCIA_ABANDONO": "8"
            }
        }
        resp_up = await self.client.put("/api/v1/settings", json=update_payload, headers=self.headers)
        self.assertEqual(resp_up.status_code, 200)

    async def test_10_dashboard_metrics(self):
        resp = await self.client.get("/api/v1/dashboard/metrics", headers=self.headers)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn("total_salas", data)
        self.assertIn("salas_disponibles", data)
        self.assertIn("porcentaje_ocupacion", data)

    async def test_11_simulator_and_integrations(self):
        resp = await self.client.post("/api/v1/integrations/simulator/event", json={
            "tipo_evento": "COMIDA_DETECTADA",
            "sala_id": 3
        }, headers=self.headers)
        self.assertEqual(resp.status_code, 200)
        self.assertIn("alerta_id", resp.json())

if __name__ == "__main__":
    unittest.main()
