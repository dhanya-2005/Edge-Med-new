import { useState } from "react";
import { ArrowRight, ChartColumn, FileChartColumn, X } from "lucide-react";
import { Device } from "./Artwork.jsx";
import { Notice } from "./Guide.jsx";

function Confidence({ modality, label, confidence, sample = false }) {
  return <div className="edge-panel edge-score">
    <h2><ChartColumn size={21}/>{sample ? "Illustrative output" : "Model output"}</h2>
    <div className="edge-output">
      <span>{modality} · Predicted class</span>
      <strong>{label}</strong>
    </div>
    <div className="edge-confidence">
      <div>Model confidence <b>{(100 * confidence).toFixed(2)}%</b></div>
      <progress max="1" value={confidence} aria-label="Model confidence" />
      <p>This score describes the model’s confidence in the selected class. It cannot measure an individual’s risk of cancer.</p>
    </div>
    {!sample && <a className="edge-btn outline" href="#analyse">Analyse another image <ArrowRight size={18} /></a>}
  </div>;
}

export default function Results({ result, busy }) {
  const [showSample, setShowSample] = useState(false);
  const example = showSample && !result && !busy;
  return <>
    <div className="edge-heading">
      <div>
        <h1>{example ? "Example result" : "Results"}</h1>
        <p>{example ? "Sample only. No image was submitted for this result." : "Review the most recent analysis in this session."}</p>
      </div>
      {example && <button className="edge-link" onClick={() => setShowSample(false)}><X size={16}/> Close example</button>}
    </div>
    {example ? <div className="edge-grid edge-report">
      <div className="edge-panel cyan sample-picture">
        <Device name="Ultrasound" />
        <h2>Ultrasound example</h2>
        <p>This illustration uses a fixed example score. It does not analyse your file.</p>
      </div>
      <Confidence sample modality="Ultrasound" label="Benign" confidence={0.9929} />
    </div> : !result ? <div className="edge-panel edge-empty">
      <span className="edge-symbol"><FileChartColumn /></span>
      <h2>{busy ? "Analysis in progress" : "No results yet"}</h2>
      <p>{busy ? "Your result will appear here when it’s ready." : "Run an analysis to see the prediction, confidence score and any available heatmap."}</p>
      <div className="edge-actions">
        <a href="#analyse" className="edge-btn">{busy ? "Back to analysis" : "Start analysis"} <ArrowRight size={17} /></a>
        {!busy && <button className="edge-link" onClick={() => setShowSample(true)}>View example result</button>}
      </div>
    </div> : <div className="edge-grid live-report">
      <section className="edge-panel">
        <h2>{result.modality} · Image review</h2>
        <div className="scan-pair">
          <figure><div className="edge-film"><img src={result.original} alt="Original scan" /></div>
            <figcaption>Original scan</figcaption></figure>
          {result.heatmap && <figure>
            <div className="edge-film"><img src={"data:image/png;base64," + result.heatmap} alt={"Activation map for " + result.predicted_class} /></div>
            <figcaption>Lower <span className="cam-scale" /> Higher influence</figcaption>
          </figure>}
        </div>
        <p className="scan-explanation">{result.heatmap
          ? "Warmer colours highlight regions that contributed more to this prediction. The scale is relative to this image. Background or artifacts can also be highlighted. The map cannot identify tumour boundaries."
          : "No distinct activation map is available for this prediction."}</p>
      </section>
      <Confidence modality={result.modality} label={result.predicted_class} confidence={result.confidence} />
    </div>}
    {(example || result) && <Notice />}
  </>;
}
