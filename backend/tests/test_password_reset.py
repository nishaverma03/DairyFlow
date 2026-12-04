import json
import os
from pathlib import Path
import re
import tempfile
import time
import unittest
from unittest.mock import patch

# Isolated local database and fake credentials. No production mail or data is used.
from pwdlib import PasswordHash
os.environ.update(ADMIN_EMAIL="admin@example.test", JWT_SECRET="local-test-secret-" * 4,
                  ADMIN_PASSWORD_HASH=PasswordHash.recommended().hash("InitialPassword123!"),
                  BREVO_API_KEY="test-only", REPORT_SENDER_EMAIL="sender@example.test",
                  REPORT_ADMIN_EMAIL="reports@example.test")
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session
from app.main import app
from app.auth import AdminCredential
from app.database import get_engine
from app.models import Base
from app.password_reset import reset_digest


class RecoveryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(self.temp.name) / "reset.sqlite3")
        get_engine.cache_clear()
        Base.metadata.create_all(get_engine())
        self.client = TestClient(app)
        self.sent = []
        def send(request, **_):
            self.sent.append(json.loads(request.data))
            class Reply:
                def __enter__(self): return self
                def __exit__(self, *_): pass
                def read(self): return b'{"messageId":"fake-id"}'
            return Reply()
        self.mail = patch("app.password_reset.urlopen", side_effect=send)
        self.mail.start()

    def tearDown(self):
        self.mail.stop()
        self.client.close()
        get_engine().dispose()
        get_engine.cache_clear()
        self.temp.cleanup()

    def login(self, password="InitialPassword123!"):
        return self.client.post("/api/session", json={"email":"admin@example.test", "password":password})

    def request_token(self):
        response = self.client.post("/api/password/forgot", json={})
        self.assertEqual(response.status_code, 202)
        return re.search(r"#reset-password=([\w-]+)", self.sent[-1]["textContent"])[1]

    def reset(self, token, password="ReplacementPassword456!"):
        return self.client.post("/api/password/reset", json={"token":token,"password":password,"confirm_password":password})

    def test_complete_recovery_revokes_old_sessions_and_survives_restart(self):
        old = self.login().json()["token"]
        token = self.request_token()
        self.assertEqual(self.sent[0]["to"], [{"email":"reports@example.test"}])
        with Session(get_engine()) as db:
            self.assertEqual(db.get(AdminCredential,"admin@example.test").reset_digest, reset_digest(token,"reports@example.test"))
        self.assertEqual(self.reset(token).status_code,200)
        self.assertEqual(self.login().status_code,401)
        self.assertEqual(self.client.get("/api/customers",headers={"Authorization":"Bearer " + old}).status_code,401)
        self.assertEqual(self.reset(token).status_code,400)
        get_engine().dispose()
        get_engine.cache_clear()
        self.assertEqual(self.login("ReplacementPassword456!").status_code,200)

    def test_fixed_recipient_cannot_be_overridden_and_mail_cooldown(self):
        response = self.client.post("/api/password/forgot",json={"email":"attacker@example.test"})
        self.assertEqual(response.status_code,202)
        self.assertEqual(self.sent[0]["to"],[{"email":"reports@example.test"}])
        token=re.search(r"#reset-password=([\w-]+)",self.sent[0]["textContent"])[1]
        self.client.post("/api/password/forgot")
        self.assertEqual(len(self.sent),1)
        self.assertNotIn("reports@example.test",response.text)
        self.assertEqual(self.reset(token).status_code,200)

    def test_railway_recipient_change_invalidates_old_links(self):
        old_token=self.request_token()
        with Session(get_engine()) as db:
            row=db.get(AdminCredential,"admin@example.test")
            row.last_sent=0
            db.commit()
        with patch.dict(os.environ,{"REPORT_ADMIN_EMAIL":"new-admin@example.test"}):
            self.assertEqual(self.reset(old_token).status_code,400)
            new_token=self.request_token()
            self.assertEqual(self.sent[-1]["to"],[{"email":"new-admin@example.test"}])
            self.assertEqual(self.reset(new_token).status_code,200)

    def test_missing_recipient_never_falls_back_to_login_email(self):
        with patch.dict(os.environ,{"REPORT_ADMIN_EMAIL":""}):
            self.assertEqual(self.client.post("/api/password/forgot").status_code,202)
        self.assertEqual(self.sent,[])
        self.assertEqual(self.login().status_code,200)

    def test_expiry_replacement_and_password_validation(self):
        token = self.request_token()
        mismatch = self.client.post("/api/password/reset",json={"token":token,"password":"ReplacementPassword456!","confirm_password":"NotMatchingPassword123!"})
        self.assertEqual(mismatch.status_code,400)
        self.assertEqual(self.reset(token,"short").status_code,422)
        with Session(get_engine()) as db:
            row=db.get(AdminCredential,"admin@example.test")
            row.reset_expires=int(time.time())-1
            row.last_sent=0
            db.commit()
        self.assertEqual(self.reset(token).status_code,400)
        next_token=self.request_token()
        self.assertEqual(self.reset(token).status_code,400)
        self.assertEqual(self.reset(next_token).status_code,200)

    def test_recovery_request_limit(self):
        for _ in range(30):
            self.assertEqual(self.client.post("/api/password/forgot",json={}).status_code,202)
        self.assertEqual(self.client.post("/api/password/forgot",json={}).status_code,429)
        self.assertEqual(len(self.sent),1)

    def test_emergency_bootstrap_change_invalidates_reset_link_and_sessions(self):
        token = self.request_token()
        old = self.login().json()["token"]
        replacement = PasswordHash.recommended().hash("EmergencyPassword789!")
        with patch.dict(os.environ, {"ADMIN_PASSWORD_HASH":replacement}):
            self.assertEqual(self.reset(token).status_code,400)
            self.assertEqual(self.login().status_code,401)
            self.assertEqual(self.login("EmergencyPassword789!").status_code,200)
            self.assertEqual(self.client.get("/api/customers",headers={"Authorization":"Bearer " + old}).status_code,401)

    def test_mail_failure_does_not_change_password_or_leak_provider_details(self):
        with patch("app.password_reset.urlopen",side_effect=OSError("private-provider-details")):
            response=self.client.post("/api/password/forgot",json={})
        self.assertEqual(response.status_code,202)
        self.assertNotIn("private-provider-details",response.text)
        self.assertEqual(self.login().status_code,200)

    def test_parallel_reset_only_one_succeeds(self):
        from concurrent.futures import ThreadPoolExecutor
        token=self.request_token()
        with ThreadPoolExecutor(max_workers=2) as workers:
            results=list(workers.map(lambda _:self.reset(token).status_code,range(2)))
        self.assertEqual(sorted(results),[200,400])


if __name__ == "__main__":
    unittest.main()
