import { localDemo } from "../mode.js";

export const maxFileMB = localDemo ? 10 : 4;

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
  if (!response.ok) throw new Error("Analysis is unavailable. Check that the backend and selected model are running.");

  const data = await response.json();
  const { predicted_class, confidence, heatmap } = data ?? {};
  if (data?.modality !== modality || typeof predicted_class !== "string" || !predicted_class.trim() ||
      !Number.isFinite(confidence) || confidence < 0 || confidence > 1 ||
      (heatmap != null && typeof heatmap !== "string")) {
    throw new Error("The model returned an unexpected result. Please retry.");
  }
  return { predicted_class, confidence, heatmap };
}
