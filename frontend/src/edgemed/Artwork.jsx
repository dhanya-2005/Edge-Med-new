import { useId } from "react";

export function RibbonArt() {
  const key = useId();
  return <div className="hero-artwork" aria-hidden="true">
    <span className="hero-orbit" />
    <svg className="hero-waves" viewBox="0 0 600 300" preserveAspectRatio="none">
      {[[245,54,6],[525,198,8],[312,247,5],[505,49,4],[187,178,4]].map(([x,y,s]) =>
        <path key={x} d={`M${x-s} ${y}h${s*2} M${x} ${y-s}v${s*2}`} stroke="currentColor" strokeWidth="1.5" opacity=".8" />)}
      {Array.from({length:7}, (_,i) =>
        <path key={i} d={`M0 ${190+i*7} Q140 94 280 ${193+i*5} T605 ${113+i*8}`} fill="none" stroke="currentColor" opacity=".14"/>)}
    </svg>
    <svg viewBox="0 0 240 250" className="ribbon">
      <defs>
        <linearGradient id={key+"inner"} x2="0" y2="1">
          <stop stopColor="#ff659b"/><stop offset="1" stopColor="#a30951"/>
        </linearGradient>
        <linearGradient id={key+"back"} x1=".82" y1="0" x2=".12" y2="1">
          <stop stopColor="#ffe2ec"/><stop offset=".22" stopColor="#fa719e"/>
          <stop offset=".52" stopColor="#a60549"/><stop offset=".83" stopColor="#ff81ac"/><stop offset="1" stopColor="#ffc3d8"/>
        </linearGradient>
        <linearGradient id={key+"front"} x1=".05" y1=".08" x2=".9" y2=".94">
          <stop stopColor="#ffe3f1"/><stop offset=".28" stopColor="#ff8eb3"/>
          <stop offset=".68" stopColor="#f64480"/><stop offset="1" stopColor="#ffc0d7"/>
        </linearGradient>
      </defs>
      <path d="M63 49Q74 10 120 10T177 49L181 91C166 41 74 41 59 91Z" fill={`url(#${key}inner)`}/>
      <path d="M160 23C205 74 82 159 16 184L58 223C135 181 215 96 174 39Q168 29 160 23Z" fill={`url(#${key}back)`}/>
      <path d="M80 23C32 73 162 170 222 204L163 231C97 179 24 94 66 39Q72 29 80 23Z" fill={`url(#${key}front)`}/>
      <path d="M77 27C41 78 162 173 219 204" fill="none" stroke="#fff" strokeOpacity=".36" strokeWidth="2"/>
    </svg>
  </div>;
}

// Reuse the same four drawings on the dashboard, selector and example result.
const equipment = {
  Mammography: <>
    <path fill="var(--mid)" d="m32 100 54-14 49 11-52 17z"/>
    <path fill="var(--side)" d="M32 100v6l51 14v-6z"/>
    <path fill="var(--ink)" d="m83 114 52-17v6l-52 17z"/>
    <path fill="var(--mid)" d="M61 14 80 9l16 4v85L78 104l-17-5z"/>
    <path fill="white" d="m61 14 19-5 16 4-18 6z"/>
    <path fill="var(--side)" d="m78 19 18-6v85l-18 6z"/>
    <path fill="var(--ink)" d="m83 24 7-2v56l-7 2zM40 33l25 6v9l-25-6zM24 64l31-8 25 7-33 10z"/>
    <path fill="white" d="m33 27 24-6 16 5-24 7zM33 27l16 6v16l-16-5z"/>
    <path fill="var(--side)" d="m49 33 24-7v16l-24 7zM24 64l23 9v5l-23-9zM47 73l33-10v5l-33 10z"/>
    <path d="M41 51v7l17 4M117 40v57m-11 2 22-4" stroke="var(--ink)" strokeWidth="4"/>
    <path d="m105 19 26 6v22l-26-6z" fill="var(--ink)"/>
    <path d="m112 29 13 3m-13 3 9 2" stroke="#bdeaff" strokeWidth="2"/>
  </>,
  MRI: <>
    <path fill="var(--side)" d="M57 17 83 11q40 0 40 39v33l-21 9z"/>
    <path fill="white" d="M18 58q0-42 42-42t44 42v29q0 6-8 6H26q-8 0-8-6z"/>
    <path fill="var(--mid)" d="M20 60q0-38 41-38t41 38v31H20z"/>
    <circle cx="61" cy="59" r="32" fill="var(--side)"/>
    <circle cx="61" cy="59" r="27" fill="var(--ink)"/>
    <circle cx="57" cy="61" r="23" fill="#233661"/>
    <path d="M47 21h21" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round"/>
    <rect x="95" y="48" width="5" height="12" rx="2" fill="var(--ink)"/>
    <path d="m74 96 31-8 40 14-35 13z" fill="var(--side)"/>
    <path d="m92 83 17 6v19l-17-6z" fill="var(--mid)"/>
    <path d="m109 89 15-4v18l-15 5z" fill="var(--ink)"/>
    <path d="m48 70 27-6 75 23-31 10-71-21z" fill="var(--side)"/>
    <path d="m48 70 28-8 74 21-31 10z" fill="white"/>
    <path d="m58 69 17-5 67 19-23 6z" fill="var(--mid)"/>
  </>,
  Ultrasound: <>
    <path d="M41 55C9 55 10 114 60 85M114 52c36-4 18 59-4 40q-10-10-1-22" fill="none" stroke="var(--ink)" strokeWidth="3"/>
    <path fill="var(--side)" d="M55 95 84 88l32 10-34 13z"/>
    <path fill="white" d="m51 92 34-8 31 10-34 11z"/>
    <path fill="var(--side)" d="M73 49h19v47H73z"/>
    <path fill="var(--mid)" d="M70 54h12v43H70zM42 16l70 5v40l-70-5z"/>
    <path d="M41 11l68 5v43l-68-6z" fill="white"/>
    <path d="M45 14l60 5v35l-60-5z" fill="#163854"/>
    <path d="M75 21l-18 20q19 11 37 2z" fill="var(--side)"/>
    <path d="M65 34q10 7 20 1M61 38q13 9 28 2" fill="none" stroke="white" strokeWidth="1.6"/>
    <path fill="var(--side)" d="m45 60 73 7v6L98 84l-67-9v-6z"/>
    <path fill="white" d="m50 58 68 9-20 12-67-10z"/>
    <path fill="var(--mid)" d="m53 61 46 6-12 7-45-6z"/>
    <path d="m52 64 34 5M27 51l12 7m80-2 10-8" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round"/>
    <ellipse cx="101" cy="71" rx="6" ry="3" fill="var(--ink)"/>
  </>,
  Histopathology: <>
    <path d="M77 31C141 28 144 96 96 101" stroke="var(--side)" strokeWidth="16" fill="none"/>
    <path d="M80 25C142 26 149 87 102 98" stroke="white" strokeWidth="6" fill="none"/>
    <path d="m42 93 61 4 10 13-77-4z" fill="var(--ink)"/>
    <path d="m45 88 53 4 8 12-71-4z" fill="white"/>
    <path d="m50 75 8 18h25L74 75zM34 68h58v7H34z" fill="var(--ink)"/>
    <g transform="rotate(-38 61 35)">
      <rect x="52" y="3" width="18" height="17" rx="2" fill="#493454"/>
      <rect x="49" y="14" width="24" height="34" rx="4" fill="var(--mid)"/>
      <path d="M64 15h6v31h-6z" fill="var(--side)"/>
    </g>
    <path d="M63 43 54 57m19-9-5 13m15-14v12" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round"/>
    <circle cx="107" cy="86" r="11" fill="var(--ink)"/>
    <circle cx="107" cy="86" r="6" fill="white"/>
  </>,
};

export function Device({ name }) {
  return <svg className="device" viewBox="0 0 160 125" aria-hidden="true" strokeLinejoin="round">
    <ellipse cx="80" cy="112" rx="55" ry="6" fill="var(--ink)" opacity=".10" />
    {equipment[name]}
  </svg>;
}
