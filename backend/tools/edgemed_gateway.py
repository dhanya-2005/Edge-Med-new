"""Run beside EdgeMed's local Uvicorn server. Expose only port 8001."""
import asyncio
import secrets
import time
from collections import deque
from urllib.parse import urlsplit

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
        now = time.monotonic()
        while recent and recent[0] < now - 60:
            recent.popleft()
        if active.locked() or len(recent) >= 12:
            return Response(status_code=429)
        recent.append(now)
        kind = request.headers.get("content-type", "")
        if not kind.lower().startswith("multipart/form-data;"):
            return Response(status_code=415)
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


if __name__ == "__main__":
    status = httpx.get(LOCAL + "/models/status", timeout=15, trust_env=False).json()["models"]
    if len(status) != 4 or not all(m["ready"] for m in status.values()):
        raise SystemExit("Start all four models on port 8000 first.")
    origin = input("Paste your deployed Vercel website URL: ").strip().rstrip("/")
    url = urlsplit(origin)
    if not (url.scheme == "https" and url.netloc.endswith(".vercel.app")
            and url.hostname == url.netloc and origin == "https://" + url.netloc):
        raise SystemExit("Use the exact https://....vercel.app address without a path.")
    code = secrets.token_urlsafe(20)
    print("Private session code (enter in Vercel settings only):", code, flush=True)
    uvicorn.run(gateway(origin, code), host="127.0.0.1", port=8001, access_log=False)
