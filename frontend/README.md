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

## Deploy the team demo on Vercel

Use the existing project and set its root to `frontend` when importing this
repository. When using the CLI, link and deploy from inside `frontend` with
the project root set to the current directory. Use Node.js 24 and the Vite
preset. The built site relies on the two Node.js functions under `api/`.
Uploading the static output alone omits both functions.

### Model laptop

1. Check all four models at the status link above. Leave FastAPI on loopback.
2. In another PowerShell terminal starting at the repository root, run
   `Set-Location backend` and then
   `.\.venv\Scripts\python.exe tools\edgemed_gateway.py` (Python 3.11+).
   Enter the exact production HTTPS origin from the project's Domains tab,
   ending in .vercel.app, without a path. Keep the generated code private.
   The launcher prints a new code only once the local gateway is verified.
   If port 8001 is occupied, check for an existing gateway before continuing.
3. In a third terminal run `cloudflared tunnel --url http://127.0.0.1:8001`.
   Only expose the protected gateway. Leave all three processes running and
   the model laptop awake for predictions. Restart the gateway and tunnel if
   their details were previously shared or recorded.

### Production environment

In the Vercel project's Settings → Environment Variables, add the following
for Production only. Mark them sensitive. Keep them out of Git and chat.
Never prefix these keys with VITE_.

| Key | Value |
| --- | --- |
| EDGEMED_TUNNEL_URL | Current HTTPS origin ending in .trycloudflare.com |
| EDGEMED_SESSION_CODE | Current gateway code from the model laptop |
| EDGEMED_DEMO_PASSWORD | Unique random team password from a password manager, 16–256 characters, different from the gateway code |

If the project already stores the gateway code as `EDGEMED_SESSION_KEY`,
update that existing variable. Sign-in and analysis both use it when
`EDGEMED_SESSION_CODE` is absent. Keep only one of these names configured.

Deploy after saving. To update a previously manual project from PowerShell,
run these commands **inside frontend** and link to your existing project.
Decline downloading environment variables. Verify the project name before
the last command, which updates production.

```powershell
npx.cmd vercel@latest login
npx.cmd vercel@latest link
npx.cmd vercel@latest --prod
```

Sign in on the production domain with `demo@edgemed.com` and the new team
password. The public local password only works in local mode. Invited users
can sign up with the team password and create a browser-local profile.
Profiles created before this change require the team login or a new profile.
Production sessions expire after eight hours. Changing the team password
invalidates old profile invitations.

Use a de-identified test image up to 4 MB for the hosted demo. Vercel and
Cloudflare handle the upload in transit. The frontend calls the same-origin
`/api/predict` function. It authenticates the session, forwards the scan to the
gateway and returns the model's result. Keep patient information out of this
prototype. The example result alone does not verify the backend connection.

A Quick Tunnel restart changes the URL. By default, restarting the gateway
also generates a fresh code. Update any changed settings and redeploy.

If you still have a private copy of the exact generated code saved in
Production, you can restart only the gateway with that code. Keep the
backend and the tunnel open. Stop the old gateway with Ctrl+C. From
`backend`, run the following and enter the saved code at the hidden prompt.

```powershell
.\.venv\Scripts\python.exe tools\edgemed_gateway.py --origin https://edgemed.vercel.app --reuse-code
```

Use your actual Vercel origin. Reuse only a generated code that has remained
private. Never put the code in a shell command or a source file.
The startup check confirms local authentication. Verify the Vercel connection
by running an analysis with a de-identified test image.

## Check the connection

A POST to the gateway's `/predict` with the correct website Origin and no
authorization should return 401. That confirms reachability only. An accepted
prediction will also appear as a POST in the FastAPI terminal on port 8000.

For an optional check during a production deployment, set the build command
for that deployment to
`npm run build && node scripts/check-gateway.js https://edgemed.vercel.app`.
Use your own production origin if it differs. This sends a synthetic colour
pattern through the configured gateway to Histopathology. It logs only a
status such as `ok_with_heatmap`, `gateway_dns` or `gateway_code`. A failed
check leaves the site available. Normal builds do not send a test image.

- For `gateway_dns` or `gateway_address`, compare the current Quick Tunnel
  address with the Production setting and redeploy if it changed.
- For `gateway_code`, save the code from the running gateway in Production,
  redeploy and sign in again.
- For `gateway_denied`, check the exact website origin supplied when starting
  the gateway and any Cloudflare access restrictions.
- For `gateway_offline`, keep the gateway running on 8001 and check that
  cloudflared forwards to that port.

## Checks

Run `npm.cmd test` to build and test production, then `npm.cmd run lint`.
`npm.cmd run preview` builds the local demo in a separate folder and uses
the same FastAPI proxy as the development server.
