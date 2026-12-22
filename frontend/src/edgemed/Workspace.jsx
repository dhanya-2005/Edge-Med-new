import { maxFileMB, predict, validScan } from "./prediction.js";
import { useEffect, useRef, useState } from "react";
import {
  Activity, ArrowLeft, ArrowRight, ArrowUpRight, ChartColumn, Check, CircleHelp,
  HeartPulse, House, Info, LoaderCircle, LogOut, Ribbon, Scan, ShieldCheck, UploadCloud, X,
} from "lucide-react";
import { Device, RibbonArt } from "./Artwork.jsx";
import { Awareness, Guide } from "./Guide.jsx";
import Results from "./Results.jsx";
import "./heatmap.css";

const menu = [
  ["home", "Home", House],
  ["analyse", "Analyse", Scan],
  ["results", "Results", ChartColumn],
  ["awareness", "Awareness", Ribbon],
];
const methods = [
  ["Mammography", "Breast X-ray imaging", "blue"],
  ["MRI", "Magnetic resonance scans", "violet"],
  ["Ultrasound", "Sound wave images", "cyan"],
  ["Histopathology", "Microscopic tissue images", "rose"],
];


function currentPage() {
  const page = location.hash.slice(1);
  if (page === "guide") return "awareness";
  return menu.some(([key]) => key === page) ? page : "home";
}

function Home({ name, onChoose, onHelp }) {
  return <>
    <p className="greeting">Welcome{name ? ", " + name : ""}!</p>
    <section className="edge-hero">
      <RibbonArt />
      <div className="edge-hero-copy">
        <span className="edge-kicker"><Activity size={19} /> EdgeMed research workspace</span>
        <h1>Breast image analysis</h1>
        <p>Explore four imaging methods and review AI predictions for your research samples.</p>
        <div className="edge-actions">
          <a className="edge-btn light" href="#analyse"><Scan size={18}/> Start analysis</a>
          <button className="edge-btn glass" onClick={onHelp}><CircleHelp size={18}/> How it works</button>
        </div>
      </div>
    </section>
    <section className="edge-home-methods">
      <h2>Choose an imaging method</h2>
      <div className="edge-devices">
        {methods.map(([method, detail, color]) => <a key={method} href="#analyse"
          className={"edge-device " + color} onClick={() => onChoose(method)}>
          <div className="edge-scenery"><Device name={method} /></div>
          <div className="edge-device-text">
            <div><h3>{method}</h3><p>{detail}</p></div>
            <span><ArrowUpRight size={17}/></span>
          </div>
        </a>)}
      </div>
    </section>
    <a className="edge-learn" href="#awareness">
      <span className="edge-ribbon-badge"><Ribbon size={28}/></span>
      <div><h2>Breast cancer awareness</h2><p>Learn which changes to look for and when to seek care.</p></div>
      <span className="edge-link">Read the guide <ArrowRight size={16}/></span>
    </a>
  </>;
}

function Analyse({ method, setMethod, file, preview, select, busy, message, analyse }) {
  const [dragging, setDragging] = useState(false);
  return <>
    <div className="edge-heading"><div>
      <h1>Analyse an image</h1>
      <p>Choose the imaging method and add one de-identified sample.</p>
    </div></div>
    <div className="edge-grid">
      <section className="edge-panel">
        <h2><span className="edge-step">1</span>Imaging method</h2>
        <div className="edge-modes">
          {methods.map(([name,, color]) => <button key={name} disabled={busy}
            className={"edge-mode " + color} aria-pressed={method === name}
            onClick={() => setMethod(name)}>
            <Device name={name} />{name}
            <i>{method === name && <Check size={14}/>}</i>
          </button>)}
        </div>
        <p className="edge-help"><Info size={17}/> The selected method determines which model processes your image.</p>
      </section>
      <section className="edge-panel edge-upload">
        <h2><span className="edge-step">2</span>Upload image</h2>
        <label className={`edge-drop${file ? " filled" : ""}${dragging ? " dragging" : ""}`}
          onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={event => {
            event.preventDefault();
            setDragging(false);
            if (!busy) select(event.dataTransfer.files[0]);
          }}>
          <input aria-label="Choose scan" type="file" accept=".png,.jpg,.jpeg,.bmp" disabled={busy}
            onChange={event => {
              if (event.target.files.length) select(event.target.files[0]);
              event.target.value = "";
            }}/>
          {file ? <img src={preview} alt="Selected scan"/> : <span className="edge-browse">
            <span className="edge-symbol"><UploadCloud size={25}/></span>
            <strong>Drop an image here</strong><span>or <b>browse files</b> on your device</span>
            <small>PNG, JPEG or BMP · Up to {maxFileMB} MB</small>
          </span>}
        </label>
        {file && <div className="edge-file">
          <span>{file.name}</span><button className="edge-icon" aria-label="Remove scan"
            disabled={busy} onClick={() => select(null)}><X size={18}/></button>
        </div>}
        <p className="edge-help"><ShieldCheck size={17}/> Use only de-identified research samples. The model server receives the image and any embedded metadata. Never upload patient data.</p>
        {message && <p role="alert" className="edge-error">{message}</p>}
        <button className="edge-btn" aria-live="polite" disabled={!file || busy} onClick={analyse}>
          {busy ? <>Analysing image… <LoaderCircle className="edge-spin" size={17}/></> :
            <>Analyse image <ArrowRight size={18}/></>}
        </button>
      </section>
    </div>
  </>;
}

export default function Workspace({ displayName, onSignOut }) {
  const [page, setPage] = useState(currentPage);
  const [method, setMethod] = useState(methods[0][0]);
  const [draft, setDraft] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const dialog = useRef(null);
  const main = useRef(null);
  const pending = useRef(null);
  const help = () => dialog.current.showModal();
  const preview = draft?.preview;
  // The last result owns its own URL so a new upload cannot change the displayed scan.
  const original = result?.original;
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => () => { if (original) URL.revokeObjectURL(original); }, [original]);
  useEffect(() => {
    function navigate() {
      setPage(currentPage());
      main.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", navigate);
    return () => {
      window.removeEventListener("hashchange", navigate);
      pending.current?.abort();
    };
  }, []);

  function choose(name) {
    if (busy || method === name) return;
    setMethod(name);
    setDraft(null);
    setMessage("");
  }

  function select(file) {
    setMessage("");
    setDraft(null);
    if (!file) return;
    if (!validScan(file)) {
      setMessage(`Choose a PNG, JPEG or BMP file up to ${maxFileMB} MB.`);
      return;
    }
    setDraft({ file, preview: URL.createObjectURL(file) });
  }

  async function analyse() {
    if (!draft || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setMessage("");
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(150000)]);
      const data = await predict(draft.file, method, signal);
      if (controller.signal.aborted) return;
      setResult({ ...data, modality: method, original: URL.createObjectURL(draft.file) });
      setDraft(null);
      if (currentPage() === "analyse") location.hash = "results";
    } catch (error) {
      if (!controller.signal.aborted) {
        setMessage(error instanceof TypeError || error.name === "TimeoutError" || error instanceof SyntaxError
          ? "The model server did not respond. Check the connection and try again." : error.message);
        if (currentPage() === "results") location.hash = "analyse";
      }
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }

  return <div className="edge-ui">
    <header className="edge-top">
      <div className="edge-head edge-wrap">
        <a className="edge-brand" href="#home"><span><HeartPulse /></span><b>Edge<span>Med</span></b></a>
        <nav aria-label="Workspace">{menu.map(([key, title, Icon]) =>
          <a key={key} href={"#" + key} aria-current={key === page ? "page" : undefined}>
            <Icon size={17}/>{title}
            {key === "results" && (busy || result) && <span className={busy ? "edge-dot loading" : "edge-dot"}/>}
          </a>)}</nav>
        <div className="edge-tools">
          <button className="edge-icon" aria-label="How it works" title="How it works" onClick={help}><CircleHelp size={19}/></button>
          <button className="edge-logout" onClick={onSignOut}><LogOut size={17}/>Sign out</button>
        </div>
      </div>
    </header>
    <main id="edge-main" tabIndex={-1} className="edge-wrap" ref={main}>
      {page !== "home" && <a className="edge-link edge-back" href="#home"><ArrowLeft size={16}/>Home</a>}
      {page === "home" && <Home name={displayName} onChoose={choose} onHelp={help}/>}
      {page === "analyse" && <Analyse method={method} setMethod={choose} file={draft?.file} preview={preview}
        select={select} busy={busy} message={message} analyse={analyse}/>}
      {page === "results" && <Results result={busy ? null : result} busy={busy}/>}
      {page === "awareness" && <Awareness/>}
    </main>
    <footer className="edge-foot edge-wrap"><span><HeartPulse size={16}/> EdgeMed · Breast imaging research</span>
      <span>Academic prototype · For research use only</span></footer>
    <Guide dialog={dialog}/>
  </div>;
}
