import { localDemo } from "../mode.js";

export const maxFileMB = localDemo ? 10 : 4;

const errors = new Map([
  ["gateway_code", "The gateway rejected the session code. Ask the site owner to update it in Vercel and redeploy."],
  ["gateway_denied", "The gateway blocked this site. Check the website address in the gateway terminal and the tunnel access settings."],
  ["gateway_address", "The tunnel address is unavailable. Check the running tunnel against the address saved in Vercel."],
  ["gateway_dns", "The tunnel address could not be found. Check the address saved in Vercel and retry shortly."],
  ["gateway_offline", "The tunnel cannot reach the gateway. Check that the gateway is running on port 8001."],
  ["model_unavailable", "The model service is unavailable. Check the model status on the backend laptop."],
  ["model_error", "The model could not finish this analysis. Check the backend terminal for errors."],
  ["timeout", "The model server took too long to respond. Wait a minute and try again."],
  ["connection", "The connection to the gateway failed. Check that the tunnel is running and retry."],
  ["invalid_result", "The server returned an unexpected prediction. Check the backend version."],
]);

export function validScan(file) {
  return /\.(png|jpe?g|bmp)$/i.test(file.name) && file.size > 0 &&
    file.size <= maxFileMB * 1024 * 1024;
}

export async function predict(file, method, signal) {
  const form = new FormData();
  const modality = method.toLowerCase();
  form.set("modality", modality);
  // The original name may contain identifying details. Metadata in the file remains.
  form.set("file", file, "scan." + file.name.split(".").pop().toLowerCase());
  const response = await fetch(localDemo ? "/predict" : "/api/predict", {
    method: "POST",
    body: form,
    redirect: "error",
    signal,
  });
  if (response.status === 401) throw new Error("Your session has expired. Sign out and sign in again.");
  if (response.status === 429) throw new Error("The model is busy. Try again in a minute.");
  if (response.status === 413) throw new Error(`Choose an image up to ${maxFileMB} MB.`);
  if ([400, 415, 422].includes(response.status)) {
    throw new Error("This image could not be read. Choose a valid PNG, JPEG or BMP file.");
  }
  if (!response.ok) {
    const failure = await response.json().catch(() => null);
    throw new Error(errors.get(failure?.reason) || "Analysis is unavailable. Check that the backend and selected model are running.");
  }

  const data = await response.json();
  const { predicted_class, confidence, heatmap } = data ?? {};
  if (data?.modality !== modality || typeof predicted_class !== "string" || !predicted_class.trim() ||
      !Number.isFinite(confidence) || confidence < 0 || confidence > 1 ||
      (heatmap != null && typeof heatmap !== "string")) {
    throw new Error("The model returned an unexpected result. Please retry.");
  }
  return { predicted_class, confidence, heatmap };
}
