"""Run beside EdgeMed's local Uvicorn server. Expose only port 8001."""
import argparse
import asyncio
import getpass
import re
import secrets
import time
from collections import deque

import httpx
import uvicorn
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware

LOCAL = "http://127.0.0.1:8000"
LIMIT = 11 * 1024 * 1024


def gateway(origin, code):
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    app.add_middleware(CORSMiddleware, allow_origins=[origin],
                       allow_methods=["POST"], allow_headers=["Authorization", "Content-Type"])
    active = asyncio.Lock()
    recent = deque()

    @app.post("/predict")
    async def predict(request: Request):
        if request.headers.get("origin") != origin:
            return Response(status_code=403)
        auth = request.headers.get("authorization", "").encode()
        if not secrets.compare_digest(auth, ("Bearer " + code).encode()):
            return Response(status_code=401)
        kind = request.headers.get("content-type", "")
        if not kind.lower().startswith("multipart/form-data;"):
            return Response(status_code=415)
        now = time.monotonic()
        while recent and recent[0] < now - 60:
            recent.popleft()
        if active.locked() or len(recent) >= 12:
            return Response(status_code=429)
        recent.append(now)
        async with active:
            body = bytearray()
            try:
                async with asyncio.timeout(45):
                    async for chunk in request.stream():
                        if len(body) + len(chunk) > LIMIT:
                            return Response(status_code=413)
                        body.extend(chunk)
                async with httpx.AsyncClient(timeout=120, trust_env=False) as client:
                    result = await client.post(LOCAL + "/predict", content=bytes(body),
                                               headers={"Content-Type": kind})
            except (TimeoutError, httpx.HTTPError):
                return Response(status_code=503)
            if result.status_code != 200:
                return Response(status_code=result.status_code)
            return Response(result.content, media_type="application/json",
                            headers={"Cache-Control": "no-store"})

    return app


def session_code(reuse):
    if not reuse:
        return secrets.token_hex(20)
    code = getpass.getpass("Paste the saved private gateway code (hidden): ").strip()
    if not re.fullmatch(r"[A-Za-z0-9_-]{27}|[a-f0-9]{40}", code):
        raise SystemExit("Use the full generated gateway code, including any - or _ characters.")
    return code


async def verify_gateway(client, origin, code):
    # No image is sent. A valid code reaches the media-type check.
    headers = {"Origin": origin}
    rejected = await client.post("/predict", headers=headers)
    headers["Authorization"] = "Bearer " + code
    accepted = await client.post("/predict", headers=headers)
    return rejected.status_code == 401 and accepted.status_code == 415


def run_gateway(origin, reuse=False):
    origin = origin.strip().rstrip("/")
    if not re.fullmatch(r"https://[a-z0-9-]+[.]vercel[.]app", origin):
        raise SystemExit("Use the exact https://....vercel.app address without a path.")
    try:
        status = httpx.get(LOCAL + "/models/status", timeout=15, trust_env=False).json()["models"]
        ready = len(status) == 4 and all(m["ready"] for m in status.values())
    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        ready = False
    if not ready:
        raise SystemExit("Start all four models on port 8000 first.")
    code = session_code(reuse)

    class CheckedServer(uvicorn.Server):
        async def startup(self, sockets=None):
            # Bind first. Never send the code to a process already on this port.
            await super().startup(sockets=sockets)
            if not self.started or self.should_exit:
                return
            try:
                async with httpx.AsyncClient(base_url="http://127.0.0.1:8001",
                                             trust_env=False, timeout=8) as client:
                    ok = await verify_gateway(client, origin, code)
            except httpx.HTTPError:
                ok = False
            if not ok:
                self.should_exit = True
                print("Gateway check failed. Stopping this gateway.", flush=True)
                return
            print("Local gateway verified on port 8001.", flush=True)
            if not reuse:
                print("New private code for EDGEMED_SESSION_CODE only:", flush=True)
                print(code, flush=True)

    config = uvicorn.Config(gateway(origin, code), host="127.0.0.1", port=8001, access_log=False)
    CheckedServer(config).run()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", help="Production website address, without a path")
    parser.add_argument("--reuse-code", action="store_true",
                        help="Prompt privately for an existing generated gateway code")
    args = parser.parse_args()
    run_gateway(args.origin or input("Paste your deployed Vercel website URL: "), args.reuse_code)
