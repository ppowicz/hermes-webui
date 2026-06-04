import importlib
import os
from types import SimpleNamespace


def _auth(monkeypatch):
    monkeypatch.setenv("HERMES_WEBUI_AUTH_MODE", "trusted-proxy")
    import api.auth as auth
    return importlib.reload(auth)


class _Headers(dict):
    def get(self, name, default=None):
        lower = name.lower()
        for key, value in self.items():
            if key.lower() == lower:
                return value
        return default


def _handler(headers):
    return SimpleNamespace(headers=_Headers(headers))


def test_trusted_proxy_user_reads_common_identity_headers(monkeypatch):
    auth = _auth(monkeypatch)
    user = auth.trusted_proxy_user(_handler({
        "X-Forwarded-User": "patryk",
        "X-Forwarded-Email": "patryk@example.test",
        "X-Forwarded-Name": "Patryk Popowicz",
        "X-Forwarded-Groups": "admin, users",
    }))
    assert user == {
        "username": "patryk",
        "email": "patryk@example.test",
        "name": "Patryk Popowicz",
        "groups": ["admin", "users"],
        "auth_source": "trusted-proxy",
    }


def test_trusted_proxy_user_requires_auth_mode(monkeypatch):
    monkeypatch.delenv("HERMES_WEBUI_AUTH_MODE", raising=False)
    import api.auth as auth
    auth = importlib.reload(auth)
    assert auth.trusted_proxy_user(_handler({"X-Forwarded-User": "patryk"})) is None


def test_check_auth_accepts_proxy_identity_and_rejects_missing_identity(monkeypatch):
    auth = _auth(monkeypatch)
    parsed = SimpleNamespace(path="/api/session", query="")
    ok_handler = _handler({"X-Forwarded-User": "patryk"})
    assert auth.check_auth(ok_handler, parsed) is True

    class RejectHandler:
        headers = _Headers({})
        client_address = ("127.0.0.1", 12345)
        def __init__(self):
            self.status = None
            self.headers_sent = []
            self.body = b""
            self.wfile = self
        def send_response(self, status):
            self.status = status
        def send_header(self, key, value):
            self.headers_sent.append((key, value))
        def end_headers(self):
            pass
        def write(self, data):
            self.body += data

    reject = RejectHandler()
    assert auth.check_auth(reject, parsed) is False
    assert reject.status == 401
    assert b"Authentication required" in reject.body
