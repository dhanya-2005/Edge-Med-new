import { useState } from "react";
import {
  Activity, ArrowUpRight, CalendarDays, ChartColumn, ChevronDown, Cpu,
  HeartPulse, Images, Ribbon, Scan, ShieldCheck, SlidersHorizontal, Stethoscope, X,
} from "lucide-react";
import { RibbonArt } from "./Artwork.jsx";

export function Notice() {
  return <div className="edge-warning"><ShieldCheck size={18} />
    <p><strong>Research use only.</strong> EdgeMed cannot confirm or rule out breast cancer. Ask a healthcare professional about any changes you notice.</p>
  </div>;
}

const steps = [
  [Scan, "Choose the image type", "Your choice determines which of the four trained models runs."],
  [Images, "Add an image", "Choose a de-identified sample that matches the imaging method."],
  [SlidersHorizontal, "Prepare the input", "The backend resizes and normalises the scan for the selected model."],
  [Cpu, "Run the model", "The model scores the image for each of its three classes."],
  [ChartColumn, "Review the output", "Check the predicted class, the confidence score and the activation map when available."],
];

export function Guide({ dialog }) {
  return <dialog className="edge-about" ref={dialog} aria-labelledby="help-title">
    <div className="edge-about-head">
      <div><span className="edge-kicker"><Activity size={15} /> About EdgeMed</span>
        <h2 id="help-title">How it works</h2></div>
      <button className="edge-icon" aria-label="Close guide" onClick={() => dialog.current.close()}><X /></button>
    </div>
    <p>EdgeMed uses MONAI and PyTorch to study breast images with four specialised models.</p>
    <ol>{steps.map(([Icon, title, description]) =>
      <li key={title}><span className="edge-symbol"><Icon size={21} /></span>
        <div><strong>{title}</strong><p>{description}</p></div></li>)}</ol>
    <Notice />
  </dialog>;
}

const topics = [
  [Stethoscope, "Changes to look for", <>
    <p>Get familiar with how your breasts usually look and feel. Talk to a healthcare professional if you notice any of these changes.</p>
    <ul>
      <li>A new lump or thickened area in the breast or armpit, even if it doesn’t hurt</li>
      <li>A change in size or shape, or skin that looks red or dimpled</li>
      <li>A nipple that starts to turn inward, or unexpected discharge, especially blood</li>
    </ul>
    <p>Many breast changes have benign causes. A clinician can assess what’s causing the change.</p>
  </>],
  [CalendarDays, "Screening and early detection", <>
    <p>Screening mammograms can find breast cancer before symptoms appear. When to begin and how often to screen depends on your age, risk factors and local guidance.</p>
    <p>Discuss a screening plan with a healthcare professional. If you notice a new change, ask for an assessment even if a recent screening result was normal.</p>
  </>],
  [HeartPulse, "Risk and healthy habits", <>
    <p>Risk can change with age, family history and inherited genetic changes. Talk to a clinician about your family history and any concerns.</p>
    <p>Regular physical activity, limiting alcohol and maintaining a healthy weight can help lower risk. Breast cancer can occur even without a family history.</p>
  </>],
];

const resources = [
  ["WHO · Breast cancer facts", "https://www.who.int/news-room/fact-sheets/detail/breast-cancer"],
  ["CDC · Screening", "https://www.cdc.gov/breast-cancer/screening/index.html"],
  ["CDC · Reducing risk", "https://www.cdc.gov/breast-cancer/prevention/index.html"],
];

export function Awareness() {
  const [active, setActive] = useState(0);
  return <>
    <section className="edge-hero edge-awareness">
      <RibbonArt />
      <div className="edge-hero-copy">
        <span className="edge-kicker"><Ribbon size={17} /> Breast health</span>
        <h1>Breast cancer awareness</h1>
        <p>Know what’s usual for you. If you notice a change, talk with a healthcare professional.</p>
      </div>
    </section>
    <div className="edge-grid edge-guides">
      <div className="edge-panel edge-faq">
        {topics.map(([Icon, title, copy], index) =>
          <section key={title}>
            <h2><button aria-expanded={active === index} aria-controls={"topic-"+index}
              onClick={() => setActive(active === index ? -1 : index)}>
              <Icon size={22} /> {title} <ChevronDown size={19} />
            </button></h2>
            <div id={"topic-"+index} hidden={active !== index}>{copy}</div>
          </section>)}
      </div>
      <aside className="edge-panel edge-resources">
        <h2>Further reading</h2>
        <p>Health guidance from the World Health Organization and the CDC.</p>
        {resources.map(([name, url]) => <a key={name} href={url} rel="noopener noreferrer" target="_blank">
          {name}<ArrowUpRight size={17} /></a>)}
      </aside>
    </div>
    <Notice />
  </>;
}
