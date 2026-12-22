
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  Upload,
  LogOut,
  Microscope,
  ScanSearch,
  Check,
  ShieldCheck,
  FileImage,
  X,
  Info,
  ArrowRight,
  HeartPulse,
} from "lucide-react";

import "./heatmap.css";

const modalities = [
  { name: "Mammography", detail: "Breast X-ray imaging", icon: FileImage },
  { name: "MRI", detail: "Magnetic resonance imaging", icon: ScanSearch },
  { name: "Ultrasound", detail: "Ultrasound scan", icon: Activity },
  { name: "Histopathology", detail: "Tissue microscopy", icon: Microscope },
];

export default function Workspace({ displayName, onSignOut }) {
  const [modality, setModality] = useState("Mammography");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null);

  const [busy, setBusy] = useState(false);
  const results = useRef(null);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);
  useEffect(() => {
    if (result) results.current?.focus();
  }, [result]);

  const request = useRef(0);

  function resetAnalysis() {
    request.current += 1;
    setResult(null);
    setBusy(false);
    setMessage("");
  }

  function handleFile(selected) {
    if (!selected) return;

    if (!/\.(png|jpe?g|bmp)$/i.test(selected.name) || selected.size > 10 * 1024 * 1024) {
      setMessage("Choose a JPG, PNG or BMP file up to 10 MB.");
      return;
    }

    setFile(selected);
    setPreview(URL.createObjectURL(selected));
    resetAnalysis();
  }

  async function handleAnalyze() {
    if (!file) {
      setMessage("Please upload an image first.");
      return;
    }

    const id = ++request.current;
    setBusy(true);
    setMessage("");
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("modality", modality.toLowerCase());
      formData.append("file", file);

      const response = await fetch(
        "http://127.0.0.1:8000/predict",
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();

      if (id !== request.current) return;
      if (!response.ok) {
        throw new Error(
          data.detail || "Prediction failed. Please try again."
        );
      }

      setResult(data);

    } catch (error) {
      if (id !== request.current) return;
      console.error("EdgeMed prediction error:", error);
      setMessage(
        error.message ||
          "Could not connect to the backend. Check that FastAPI is running."
      );
    } finally {
      if (id === request.current) setBusy(false);
    }
  }

  return (
    <div className="edge-ui">
      <header className="edge-top">
        <div className="edge-head edge-wrap">
          <a className="edge-brand" href="#edge-main">
            <span><HeartPulse /></span><b>Edge<span>Med</span></b>
          </a>
          <nav aria-label="Workspace">
            <a href="#edge-main">Analysis</a>
            {result && <a href="#results">Results</a>}
            <a href="#guide">Breast health</a>
          </nav>
          <div className="edge-tools">
            <button className="edge-logout" title={displayName} onClick={onSignOut}><LogOut size={18} /> Sign out</button>
          </div>
        </div>
      </header>
      <main id="edge-main" className="edge-wrap">
        <div className="edge-heading">
          <div>
            <h1>Breast image analysis</h1>
            <p>Choose the imaging method and upload one de-identified test image.</p>
          </div>
        </div>
        <div className="edge-grid">
          <section className="edge-panel">
            <h2><span className="edge-step">1</span>Select imaging method</h2>
            <div className="edge-modes">
              {modalities.map(({ name, detail, icon: Icon }, i) => (
                <button key={name} className={`edge-mode ${["blue","violet","cyan","rose"][i]}`}
                  aria-pressed={name === modality} onClick={() => {
                    if (name !== modality) resetAnalysis();
                    setModality(name);
                  }}>
                  <Icon size={44} color="var(--ink-art)" strokeWidth={1.5} />
                  {name}<small>{detail}</small>
                  <i>{name === modality && <Check size={14} />}</i>
                </button>
              ))}
            </div>
            <p className="edge-help"><Info size={18} />Each method uses its own model. Check that your image matches the selected method.</p>
          </section>
          <section className="edge-panel edge-upload">
            <h2><span className="edge-step">2</span>Upload a scan</h2>
            <label className={`edge-drop ${preview ? "filled" : ""}`}
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files[0]); }}>
              <input aria-label="Choose scan" type="file" accept=".png,.jpg,.jpeg,.bmp"
                onChange={e => { handleFile(e.target.files[0]); e.target.value = ""; }} />
              {preview ? <img src={preview} alt="Selected scan" /> :
                <span className="edge-browse">
                  <span className="edge-symbol"><Upload /></span>
                  <b>Drop an image or <strong>browse files</strong></b>
                  <small>JPG, PNG or BMP · Up to 10 MB</small>
                </span>}
            </label>
            {file && <div className="edge-file"><span>{file.name}</span>
              <button className="edge-icon" aria-label="Remove scan" onClick={() => {
                setPreview(""); setFile(null); resetAnalysis();
              }}><X /></button></div>}
            {message && <p role="alert" className="edge-error">{message}</p>}
            <button className="edge-btn" disabled={!file || busy} onClick={handleAnalyze}>
              {busy ? "Analyzing…" : "Analyze image"} <ArrowRight size={18} />
            </button>
          </section>
        </div>
        {result && (
          <section id="results" className="edge-panel cam-results" ref={results} tabIndex={-1}>
            <h2>{modality} · {result.predicted_class}</h2>
            <p>Model confidence {(result.confidence * 100).toFixed(2)}%</p>
            <div className="edge-grid">
              <figure><div className="edge-film"><img src={preview} alt="Original scan" /></div><figcaption>Original scan</figcaption></figure>
              {result.heatmap ?
                <figure>
                  <div className="edge-film"><img src={`data:image/png;base64,${result.heatmap}`} alt={`Activation map for ${result.predicted_class}`} /></div>
                  <figcaption>Lower <span className="cam-scale" /> Higher influence</figcaption>
                </figure> :
                <p>No distinct activation map is available for this prediction.</p>}
            </div>
            {result.heatmap && <p>Warmer colors highlight regions that contributed more to this prediction. The scale is relative to this image. Background or artifacts may also be highlighted.</p>}
            <div className="edge-warning"><ShieldCheck /><p>Research use only. The prediction and heatmap cannot confirm or rule out disease or identify exact tumor boundaries.</p></div>
          </section>
        )}
        <section id="guide" className="edge-panel cam-guide">
          <h2>Breast health</h2>
          <p>Speak with a healthcare professional about new lumps, skin changes or nipple discharge, even if a model predicts a healthy scan.</p>
          <details><summary>How does the analysis work?</summary>
            <p>The selected model scores three classes. A class activation map uses the winning class’s weights to highlight positive contributions from the last spatial features. Confidence describes the model’s score and cannot estimate your personal cancer risk.</p>
          </details>
        </section>
      </main>
      <footer className="edge-foot edge-wrap"><span><ShieldCheck />EdgeMed · Research prototype</span></footer>
    </div>
  );
}
