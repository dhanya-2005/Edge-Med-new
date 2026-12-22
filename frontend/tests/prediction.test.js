import test from "node:test";
import assert from "node:assert/strict";
import { predict, validScan } from "../src/edgemed/prediction.js";

const scan = new File(["example image bytes"], "private-name.PNG", { type: "image/png" });

test("uploads require an image extension and a non-empty file up to 10 MB", () => {
  assert.ok(validScan(scan));
  assert.ok(validScan({ name: "scan.jpeg", size: 10 * 1024 * 1024 }));
  assert.ok(!validScan({ name: "scan.jpg", size: 10 * 1024 * 1024 + 1 }));
  assert.ok(!validScan({ name: "scan.bmp", size: 0 }));
  assert.ok(!validScan({ name: "scan.png.exe", size: 1 }));
});

test("all four methods send only a modality and an anonymised filename", async (t) => {
  const result = { predicted_class: "Benign", confidence: 0.8, heatmap: "example" };
  for (const method of ["Mammography", "Ultrasound", "MRI", "Histopathology"]) {
    const modality = method.toLowerCase();
    const controller = new AbortController();
    const request = t.mock.method(globalThis, "fetch", async (url, options) => {
      assert.equal(url, "/predict");
      assert.equal(options.method, "POST");
      assert.equal(options.signal, controller.signal);
      assert.equal(options.redirect, "error");
      assert.deepEqual([...options.body.keys()], ["modality", "file"]);
      assert.equal(options.body.get("file").name, "scan.png");
      assert.equal(options.body.get("modality"), modality);
      return Response.json({ modality, ...result });
    });
    assert.deepEqual(await predict(scan, method, controller.signal), result);
    assert.equal(request.mock.callCount(), 1);
    request.mock.restore();
  }
});

test("a model can return a valid class without a distinct heatmap", async (t) => {
  const result = { predicted_class: "Healthy", confidence: 0.72, heatmap: null };
  t.mock.method(globalThis, "fetch", async () => Response.json({ modality: "mri", ...result }));
  assert.deepEqual(await predict(scan, "MRI"), result);
});

test("mismatched modality and invalid scores cannot be displayed as results", async (t) => {
  const data = { modality: "mri", predicted_class: "Healthy", confidence: 0.5, heatmap: null };
  t.mock.method(globalThis, "fetch", async () => Response.json(data));
  await assert.rejects(predict(scan, "Mammography"), /unexpected result/);
  data.confidence = 1.1;
  await assert.rejects(predict(scan, "MRI"), /unexpected result/);
});

test("an unavailable model produces a user-facing message without raw backend details", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("internal details", { status: 503 }));
  await assert.rejects(predict(scan, "MRI"), /Analysis is unavailable/);
});

test("an upstream failure only displays a known, actionable message", async (t) => {
  const request = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ reason: "gateway_code", detail: "secret" }, { status: 502 }));
  await assert.rejects(predict(scan, "MRI"), /gateway rejected the session code/);
  request.mock.mockImplementation(async () => Response.json({ reason: "gateway_dns" }, { status: 502 }));
  await assert.rejects(predict(scan, "MRI"), /tunnel address could not be found/);
  request.mock.mockImplementation(async () => Response.json({ reason: "secret" }, { status: 502 }));
  await assert.rejects(predict(scan, "MRI"), /Analysis is unavailable/);
});
