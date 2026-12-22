# EdgeMed frontend

The React dashboard has four pages. Home opens the illustrated method picker and
the **How it works** guide. Analyse accepts one scan. Results shows the latest
completed prediction, its confidence, the original scan and any returned class
activation map. Awareness includes the screening guide and WHO and CDC links.

## Run from VS Code on Windows

If the FastAPI server is already running with all four models ready at
[model status](http://127.0.0.1:8000/models/status), leave it running. Otherwise
follow the [backend setup](../backend/README.md) first.

Open a second PowerShell terminal at the repository root. Use Node.js 24.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open the **Local** URL that Vite prints. The demo login is `demo@edgemed.com`
with password `demo123`. You can also create a browser-local profile with sample
details. This is demo access only. It does not protect a publicly hosted API.

1. Sign in and select **Continue to dashboard**.
2. Before uploading, try **Results → View example result**. The fixed example
   uses an illustration and never sends a scan.
3. Choose an imaging method on Home. Drop or browse for a matching de-identified
   PNG, JPEG or BMP up to 10 MB. Choose **Analyse image**.
4. Open Awareness and return to Results to review the last completed analysis.
   Refreshing or signing out clears the scan and result from the app.

Use research samples only. The file contents and embedded metadata reach the
backend. Confidence and heatmaps cannot confirm a diagnosis.

## How predictions connect

The browser posts fields `modality` and `file` to `/predict` on the same origin.
Vite forwards that route to FastAPI on `http://127.0.0.1:8000` for development and
local build previews. No Cloudflare URL or gateway code belongs in the client.

A static upload alone cannot run inference. A production host needs a protected
server route for `POST /predict`. Vite's local proxy does not ship with the build.

## Checks

From this folder, run `node --test`, `npm.cmd run lint`, and `npm.cmd run build`.
Use `npm.cmd run preview` to check the built UI with the local backend.
