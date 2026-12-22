import asyncio
import re
import secrets

import httpx
import pytest

from tools import edgemed_gateway as gateway


ORIGIN = "https://edgemed.vercel.app"


def test_empty_post_checks_auth_without_a_scan():
    async def check():
        code = gateway.session_code(False)
        transport = httpx.ASGITransport(app=gateway.gateway(ORIGIN, code))
        async with httpx.AsyncClient(transport=transport, base_url="http://localhost") as client:
            assert await gateway.verify_gateway(client, ORIGIN, code)
            assert not await gateway.verify_gateway(client, ORIGIN, secrets.token_hex(20))
            assert not await gateway.verify_gateway(client, "https://other.vercel.app", code)
            for _ in range(13):
                assert await gateway.verify_gateway(client, ORIGIN, code)

    asyncio.run(check())


def test_saved_code_can_be_reused_privately(monkeypatch, capsys):
    new = gateway.session_code(False)
    assert re.fullmatch("[0-9a-f]{40}", new)
    for saved in [new, secrets.token_urlsafe(20), "-" + "z" * 25 + "_"]:
        monkeypatch.setattr(gateway.getpass, "getpass", lambda _: saved)
        assert gateway.session_code(True) == saved
    assert capsys.readouterr() == ("", "")


def test_damaged_code_does_not_silently_rotate(monkeypatch):
    monkeypatch.setattr(gateway.getpass, "getpass", lambda _: "incomplete")
    with pytest.raises(SystemExit, match="full generated"):
        gateway.session_code(True)
