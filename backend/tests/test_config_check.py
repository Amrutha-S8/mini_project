"""Configuration check: finds missing/invalid settings and never prints secret values."""

from __future__ import annotations

import subprocess
import sys
from dataclasses import replace
from pathlib import Path

from app.config_check import check, report

SCRIPTS = Path(__file__).resolve().parent.parent / "scripts"
GOOD = dict(
    admin_token="Zk3s9QpL2mXv7bNw4tYc8rHd6fJg1aE5uKoP0iSx",
    twilio_account_sid="AC" + "a1" * 16, twilio_auth_token="f0" * 16,
    twilio_whatsapp_from="+14155238886", twilio_sms_from="+15005550006", homeowner_phone="+919812345678",
    twilio_whatsapp_content_sid="HX" + "b2" * 16,
    llm_base_url="https://api.openai.com/v1", llm_model="gpt-4o-mini", llm_api_key="sk-proj-SECRETSECRETSECRET",
    public_base_url="https://door.example.net",
)


def levels(items):
    return {(i.name, i.level) for i in items}


def test_complete_configuration_has_no_errors_and_hides_secrets(settings, tmp_path, monkeypatch):
    import hashlib

    from app.vision import models as model_files

    models = tmp_path / "models"
    models.mkdir()
    expected = {}
    for f, (purpose, _, _) in model_files.MODEL_FILES.items():  # small stand-ins registered as the expected files
        data = f.encode() * 1000
        (models / f).write_bytes(data)
        expected[f] = (purpose, len(data), hashlib.sha256(data).hexdigest())
    monkeypatch.setattr(model_files, "MODEL_FILES", expected)
    s = replace(settings, models_dir=models, **GOOD)
    items = check(s, {})
    assert not [i for i in items if i.level == "ERROR"], [i for i in items if i.level == "ERROR"]
    text = report(items)
    for secret in (GOOD["admin_token"], GOOD["twilio_auth_token"], GOOD["twilio_account_sid"], GOOD["llm_api_key"], "9812345678", "4155238886"):
        assert secret not in text, secret
    assert "…78" in text  # phone shown only as its last two digits


def test_each_missing_or_malformed_setting_is_named(settings):
    bad = replace(settings, admin_token="short", twilio_account_sid="SK123", twilio_auth_token=None, twilio_whatsapp_from="whatsapp:+14155238886",
                  twilio_sms_from="5550006", homeowner_phone="09812345678", twilio_whatsapp_content_sid="HXnope",
                  llm_base_url="http://api.example.com/v1", llm_model=None, embed_model="nomic-embed-text")
    items = check(bad, {})
    got = levels(items)
    for name in ("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_WHATSAPP_FROM", "TWILIO_SMS_FROM", "HOMEOWNER_PHONE",
                 "TWILIO_WHATSAPP_CONTENT_SID", "SHS_LLM_BASE_URL", "SHS_LLM_MODEL", "SHS_LLM_API_KEY"):
        assert (name, "ERROR") in got, name
    assert ("SHS_ADMIN_TOKEN", "WARN") in got
    assert "remove the 'whatsapp:' prefix" in report(items)


def test_home_network_settings_are_consistent(settings, tmp_path):
    env = {"SHS_BIND_HOST": "0.0.0.0", "SHS_SSL_CERTFILE": str(tmp_path / "missing.pem"), "SHS_SSL_KEYFILE": str(tmp_path / "k.pem")}
    items = check(settings, env)  # test settings allow "testserver" only
    assert ("SHS_ALLOWED_ORIGINS", "ERROR") in levels(items) and ("SHS_SSL_CERTFILE / SHS_SSL_KEYFILE", "ERROR") in levels(items)
    sys.path.insert(0, str(SCRIPTS))
    import make_cert

    cert, key, _ = make_cert.main(["192.168.1.20"], tmp_path)
    s = replace(settings, allowed_hosts=("127.0.0.1", "localhost", "192.168.1.20"), allowed_origins=("https://192.168.1.20:8000",))
    items = check(s, {"SHS_BIND_HOST": "0.0.0.0", "SHS_SSL_CERTFILE": str(cert), "SHS_SSL_KEYFILE": str(key)})
    assert {("SHS_ALLOWED_HOSTS", "OK"), ("SHS_ALLOWED_ORIGINS", "OK"), ("SHS_SSL_CERTFILE / SHS_SSL_KEYFILE", "OK")} <= levels(items)
    items = check(s, {"SHS_BIND_HOST": "0.0.0.0"})  # LAN over plain http
    assert ("SHS_SSL_CERTFILE / SHS_SSL_KEYFILE", "WARN") in levels(items)


def test_local_ollama_needs_no_key(settings):
    items = check(replace(settings, llm_base_url="http://127.0.0.1:11434/v1", llm_model="llama3.1:8b"), {})
    assert ("SHS_LLM_BASE_URL", "OK") in levels(items) and not any(i.name == "SHS_LLM_API_KEY" for i in items)


def test_command_exit_code_and_no_secret_output(tmp_path):
    env_file = tmp_path / "backend-env"
    import os

    env = {**os.environ, "PYTHONPATH": os.pathsep.join(sys.path), "SHS_ADMIN_TOKEN": GOOD["admin_token"],
           "SHS_DATA_DIR": str(tmp_path), "SHS_MODELS_DIR": str(tmp_path / "no-models"), "TWILIO_AUTH_TOKEN": GOOD["twilio_auth_token"]}
    r = subprocess.run([sys.executable, str(SCRIPTS / "check_config.py")], capture_output=True, text=True, env=env)
    assert r.returncode == 1  # models missing (empty folder on purpose), so there is an ERROR on every machine
    assert GOOD["admin_token"] not in r.stdout and GOOD["twilio_auth_token"] not in r.stdout
    assert "[Admin]" in r.stdout and "OK    SHS_ADMIN_TOKEN" in r.stdout
    assert not env_file.exists()
