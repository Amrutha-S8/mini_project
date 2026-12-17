"""Face model installation: missing, downloaded, corrupted, truncated and wrong files (standard library only).

The real buffalo_l archive is 288 MB, so these tests use a small archive with the same layout and register its files
as the expected ones. The real files were checked separately against the official hashes (app/vision/models.py).
"""

from __future__ import annotations

import hashlib
import io
import sys
import zipfile
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

import download_models  # noqa: E402

from app.vision import models as model_files  # noqa: E402
from app.vision.runtime import load_analyzer  # noqa: E402

CONTENT = {"det_10g.onnx": b"SCRFD" * 4000, "w600k_r50.onnx": b"ArcFace" * 9000}


@pytest.fixture
def fake_pack(tmp_path, monkeypatch):
    """A small buffalo_l-like zip, registered as the official archive and files."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in CONTENT.items():
            z.writestr(f"buffalo_l/{name}", data)
        z.writestr("buffalo_l/genderage.onnx", b"not used")
    raw = buf.getvalue()
    zpath = tmp_path / "buffalo_l.zip"
    zpath.write_bytes(raw)
    expected = {n: (model_files.MODEL_FILES[n][0], len(d), hashlib.sha256(d).hexdigest()) for n, d in CONTENT.items()}
    monkeypatch.setattr(model_files, "MODEL_FILES", expected)
    monkeypatch.setattr(download_models, "MODEL_FILES", expected)
    monkeypatch.setattr(download_models, "ZIP_SIZE", len(raw))
    monkeypatch.setattr(download_models, "ZIP_SHA256", hashlib.sha256(raw).hexdigest())
    monkeypatch.setattr(download_models.time, "sleep", lambda s: None)
    models = tmp_path / "models" / "buffalo_l"
    monkeypatch.setenv("SHS_MODELS_DIR", str(models))
    return zpath, models


def test_real_hashes_are_the_official_buffalo_l_files():
    assert model_files.MODEL_FILES["det_10g.onnx"][1:] == (16_923_827, "5838f7fe053675b1c7a08b633df49e7af5495cee0493c7dcf6697200b85b5b91")
    assert model_files.MODEL_FILES["w600k_r50.onnx"][1:] == (174_383_860, "4c06341c33c2ca1f86781dab0e829f88ad5b64be9fba56e56bc9ebdefc619e43")
    assert model_files.ZIP_URL == "https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_l.zip"


# 1. missing model
def test_missing_models_are_named_and_recognition_is_not_reported_available(settings):
    found = model_files.problems(settings.models_dir)
    assert len(found) == 2 and "det_10g.onnx" in found[0] and "model file missing" in found[0]
    analyzer, reason = load_analyzer(settings)
    assert analyzer is None
    assert reason.startswith("face models could not be loaded: model file missing") and "det_10g.onnx" in reason
    assert "download_models.py" in reason


# 2. successful download
def test_download_installs_and_verifies_both_models(fake_pack, capsys):
    zpath, models = fake_pack
    assert download_models.main(["--check"]) == 1
    assert download_models.main(["--url", zpath.as_uri()]) == 0
    for name, data in CONTENT.items():
        assert (models / name).read_bytes() == data
    assert not list(models.glob("*.part")) and not (models / "genderage.onnx").exists()
    assert download_models.main(["--check"]) == 0
    assert download_models.main([]) == 0 and "already present and verified" in capsys.readouterr().out


# 3. corrupt / truncated model files
def test_corrupted_and_truncated_files_are_detected_and_replaced(fake_pack):
    zpath, models = fake_pack
    assert download_models.main(["--url", zpath.as_uri()]) == 0
    det = models / "det_10g.onnx"
    b = bytearray(det.read_bytes())
    b[100] ^= 0xFF
    det.write_bytes(bytes(b))
    (models / "w600k_r50.onnx").write_bytes(CONTENT["w600k_r50.onnx"][:1000])
    found = model_files.problems(models)
    assert "corrupted" in found[0] and "incomplete or wrong" in found[1]
    with pytest.raises(model_files.ModelFileError):
        model_files.check(models)
    assert download_models.main(["--check"]) == 1
    assert download_models.main(["--url", zpath.as_uri()]) == 0  # repaired
    assert model_files.problems(models) == []


def test_a_different_archive_is_refused_and_nothing_is_installed(fake_pack, tmp_path):
    _, models = fake_pack
    other = tmp_path / "other.zip"
    with zipfile.ZipFile(other, "w") as z:
        z.writestr("buffalo_l/det_10g.onnx", b"something else")
    assert download_models.main(["--url", other.as_uri()]) == 1
    assert not (models / "det_10g.onnx").exists()


def test_a_zip_given_by_hand_with_a_wrong_model_is_refused(fake_pack, tmp_path):
    _, models = fake_pack
    bad = tmp_path / "bad.zip"
    with zipfile.ZipFile(bad, "w") as z:
        z.writestr("buffalo_l/det_10g.onnx", b"tampered")
        z.writestr("buffalo_l/w600k_r50.onnx", CONTENT["w600k_r50.onnx"])
    assert download_models.main(["--zip", str(bad)]) == 1
    assert not (models / "det_10g.onnx").exists()


def test_download_failure_retries_then_explains_the_browser_fallback(fake_pack, tmp_path, capsys):
    missing = (tmp_path / "nope.zip").as_uri()
    assert download_models.main(["--url", missing]) == 1
    err = capsys.readouterr().err
    assert err.count("failed:") == download_models.ATTEMPTS and "--zip" in err
