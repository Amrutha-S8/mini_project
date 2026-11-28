"""Create a self-signed HTTPS certificate for local and home-network use, with only the Python standard library.

    python scripts/make_cert.py                     # localhost, 127.0.0.1 and this laptop's LAN address(es)
    python scripts/make_cert.py 192.168.1.20        # add more names or IP addresses

Writes backend/certs/shs-cert.pem and backend/certs/shs-key.pem (2048-bit RSA, SHA-256, valid 397 days).
Browsers show a warning for a self-signed certificate until you trust it. For phones, mkcert is easier
(see docs/windows-setup.md, "HTTPS on the home network"). Keep shs-key.pem private; it is git-ignored.
"""

from __future__ import annotations

import base64
import datetime as dt
import hashlib
import ipaddress
import secrets
import socket
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "certs"


# ------------------------------------------------------------------ RSA
def _probable_prime(bits: int) -> int:
    small = [p for p in range(3, 2000, 2) if all(p % q for q in range(3, int(p ** 0.5) + 1, 2))]
    while True:
        n = secrets.randbits(bits) | (1 << (bits - 1)) | (1 << (bits - 2)) | 1
        if any(n % p == 0 for p in small):
            continue
        d, r = n - 1, 0
        while d % 2 == 0:
            d //= 2
            r += 1
        for _ in range(40):  # Miller-Rabin
            a = secrets.randbelow(n - 3) + 2
            x = pow(a, d, n)
            if x in (1, n - 1):
                continue
            for _ in range(r - 1):
                x = pow(x, 2, n)
                if x == n - 1:
                    break
            else:
                break
        else:
            return n


def rsa_key(bits: int = 2048) -> dict:
    e = 65537
    while True:
        p, q = _probable_prime(bits // 2), _probable_prime(bits // 2)
        phi = (p - 1) * (q - 1)
        if p != q and phi % e and (p * q).bit_length() == bits:
            d = pow(e, -1, phi)
            return {"n": p * q, "e": e, "d": d, "p": p, "q": q, "dp": d % (p - 1), "dq": d % (q - 1), "qi": pow(q, -1, p)}


# ------------------------------------------------------------------ DER
def _len(n: int) -> bytes:
    if n < 0x80:
        return bytes([n])
    b = n.to_bytes((n.bit_length() + 7) // 8, "big")
    return bytes([0x80 | len(b)]) + b


def tlv(tag: int, body: bytes) -> bytes:
    return bytes([tag]) + _len(len(body)) + body


def seq(*parts: bytes) -> bytes:
    return tlv(0x30, b"".join(parts))


def integer(v: int) -> bytes:
    b = v.to_bytes(max(1, (v.bit_length() + 8) // 8), "big")  # leading zero keeps it positive
    return tlv(0x02, b)


def oid(dotted: str) -> bytes:
    nums = [int(x) for x in dotted.split(".")]
    out = bytes([40 * nums[0] + nums[1]])
    for n in nums[2:]:
        chunk = [n & 0x7F]
        n >>= 7
        while n:
            chunk.append(0x80 | (n & 0x7F))
            n >>= 7
        out += bytes(reversed(chunk))
    return tlv(0x06, out)


NULL = b"\x05\x00"


def name(cn: str) -> bytes:
    return seq(tlv(0x31, seq(oid("2.5.4.3"), tlv(0x0C, cn.encode()))))


def utc(t: dt.datetime) -> bytes:
    return tlv(0x17, t.strftime("%y%m%d%H%M%SZ").encode())


def pem(label: str, der: bytes) -> str:
    b = base64.b64encode(der).decode()
    return f"-----BEGIN {label}-----\n" + "\n".join(b[i:i + 64] for i in range(0, len(b), 64)) + f"\n-----END {label}-----\n"


def certificate(key: dict, names: list[str], cn: str = "Smart Home Security (local)") -> bytes:
    sig_alg = seq(oid("1.2.840.113549.1.1.11"), NULL)  # sha256WithRSAEncryption
    spki = seq(seq(oid("1.2.840.113549.1.1.1"), NULL), tlv(0x03, b"\x00" + seq(integer(key["n"]), integer(key["e"]))))
    alt = b""
    for n in names:
        try:
            alt += tlv(0x87, ipaddress.ip_address(n).packed)  # iPAddress
        except ValueError:
            alt += tlv(0x82, n.encode())  # dNSName
    exts = seq(
        seq(oid("2.5.29.17"), tlv(0x04, seq(alt))),  # subjectAltName
        seq(oid("2.5.29.19"), tlv(0x01, b"\xff"), tlv(0x04, seq())),  # basicConstraints critical, CA:false
        seq(oid("2.5.29.15"), tlv(0x01, b"\xff"), tlv(0x04, tlv(0x03, b"\x05\xa0"))),  # keyUsage: digitalSignature, keyEncipherment
        seq(oid("2.5.29.37"), tlv(0x04, seq(oid("1.3.6.1.5.5.7.3.1")))),  # extKeyUsage serverAuth
    )
    now = dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    tbs = seq(
        tlv(0xA0, integer(2)), integer(secrets.randbits(63)), sig_alg, name(cn),
        seq(utc(now - dt.timedelta(minutes=5)), utc(now + dt.timedelta(days=397))), name(cn), spki, tlv(0xA3, exts),
    )
    digest_info = seq(seq(oid("2.16.840.1.101.3.4.2.1"), NULL), tlv(0x04, hashlib.sha256(tbs).digest()))
    k = (key["n"].bit_length() + 7) // 8
    em = b"\x00\x01" + b"\xff" * (k - 3 - len(digest_info)) + b"\x00" + digest_info  # PKCS#1 v1.5
    sig = pow(int.from_bytes(em, "big"), key["d"], key["n"]).to_bytes(k, "big")
    return seq(tbs, sig_alg, tlv(0x03, b"\x00" + sig))


def private_key_der(key: dict) -> bytes:
    return seq(*(integer(key[k]) if k else integer(0) for k in (None, "n", "e", "d", "p", "q", "dp", "dq", "qi")))


def lan_addresses() -> list[str]:
    found = set()
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            if not info[4][0].startswith("127."):
                found.add(info[4][0])
    except OSError:
        pass
    try:  # the address used for the default route (no packet is sent)
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("192.0.2.1", 9))
            if not s.getsockname()[0].startswith("127."):
                found.add(s.getsockname()[0])
    except OSError:
        pass
    return sorted(found)


def main(extra: list[str], out: Path = OUT) -> tuple[Path, Path, list[str]]:
    names = list(dict.fromkeys(["localhost", "127.0.0.1", *lan_addresses(), *extra]))
    key = rsa_key()
    out.mkdir(parents=True, exist_ok=True)
    cert_p, key_p = out / "shs-cert.pem", out / "shs-key.pem"
    cert_p.write_text(pem("CERTIFICATE", certificate(key, names)))
    key_p.write_text(pem("RSA PRIVATE KEY", private_key_der(key)))
    try:
        key_p.chmod(0o600)
    except OSError:
        pass
    return cert_p, key_p, names


if __name__ == "__main__":
    c, k, n = main(sys.argv[1:])
    print(f"certificate: {c}\nprivate key: {k}\nvalid for: {', '.join(n)}")
    print("In backend/.env set:\n  SHS_SSL_CERTFILE=certs/shs-cert.pem\n  SHS_SSL_KEYFILE=certs/shs-key.pem")
