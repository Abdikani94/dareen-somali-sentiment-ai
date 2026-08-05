"use client";
import { useState } from "react";

type Sentiment="positive"|"neutral"|"negative";
type Analysis={sentiment:Sentiment;confidence:number;language:"Somali"|"English";topic:string;explanation:string;signals:string[];mode:"ai"|"demo"};
const examples=[
  {label:"Wanaagsan",tone:"positive",text:"Adeeggu aad buu u fiicnaa, shaqaaluhuna si wanaagsan ayay ii caawiyeen."},
  {label:"Dhexdhexaad",tone:"neutral",text:"Dalabkaygu wuxuu yimid maanta duhurkii, wuxuuna watay saddex shey."},
  {label:"Aan wanaagsanayn",tone:"negative",text:"Adeegga ma wanaagsaneeyn, shaqaalahana caawimaad kama helin."},
];
const labels={positive:"TOGAN",neutral:"DHEXDHEXAAD",negative:"TABAN"};

export default function Home(){
  const [text,setText]=useState(examples[2].text);const [analysis,setAnalysis]=useState<Analysis|null>(null);const [loading,setLoading]=useState(false);const [error,setError]=useState("");
  const ready=text.trim().length>=8&&!loading;
  async function analyze(){if(!ready)return;setLoading(true);setError("");try{const response=await fetch("/api/analyze",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text})});const data=await response.json() as Analysis&{error?:string};if(!response.ok)throw new Error(data.error||"Analysis failed");setAnalysis(data);}catch(cause){setError(cause instanceof Error?cause.message:"Something went wrong");}finally{setLoading(false);}}
  const tone=analysis?.sentiment??"idle";
  return <main className={`site tone-${tone}`}>
    <div className="grain"/>
    <nav>
      <a className="logo" href="#top"><span>DA</span><b>DAREEN</b></a>
      <div className="live"><i/> SOMALI LANGUAGE LAB <em>V.02</em></div>
      <a className="byline" href="https://github.com/Abdikani94" target="_blank" rel="noreferrer">BY ABDIKANI ↗</a>
    </nav>

    <header id="top">
      <div className="kicker"><span>AI-POWERED</span> SOMALI SENTIMENT INTELLIGENCE</div>
      <h1>Faham dareenka<br/><em>ka dambeeya erayada.</em></h1>
      <p>Context-aware analysis for Somali and English feedback. Built to understand negation, spelling variation, and the meaning of the full sentence.</p>
      <div className="trust-row"><span>Somali-first</span><span>Context-aware</span><span>Instant analysis</span></div>
    </header>

    <section className="analyzer" aria-label="Somali sentiment analyzer">
      <div className="editor">
        <div className="editor-head"><span>QORAALKAAGA</span><small>{text.length.toString().padStart(3,"0")} / 1000</small></div>
        <label className="sr-only" htmlFor="feedback">Qoraal Soomaali ama English</label>
        <textarea id="feedback" value={text} maxLength={1000} onChange={event=>{setText(event.target.value);setAnalysis(null)}} placeholder="Halkan ku qor fikirkaaga…"/>
        <div className="quick"><span>Tijaabi</span>{examples.map(example=><button key={example.tone} onClick={()=>{setText(example.text);setAnalysis(null)}}><i className={example.tone}/>{example.label}</button>)}</div>
        <button className="analyze" disabled={!ready} onClick={analyze}><span>{loading?"Dareenka ayaan akhrinayaa…":"Falanqee dareenka"}</span><b><i/> <i/> <i/></b></button>
        {error&&<p className="error" role="alert">{error}</p>}
      </div>

      <div className="stage" aria-live="polite">
        {!analysis?<div className="idle-state"><div className="voiceprint">{Array.from({length:23},(_,index)=><i key={index}/>)}</div><span>AWAITING SIGNAL</span><h2>Qoraalka geli,<br/>dareenka arag.</h2><p>Negation, context, and Somali word forms are checked together.</p></div>:
        <div className="result-view">
          <div className="result-index">02 / NATIIJADA</div>
          <div className="verdict"><span>{analysis.language}</span><h2>{labels[analysis.sentiment]}</h2><small>{analysis.sentiment}</small></div>
          <div className="confidence"><div className="confidence-line"><span>Kalsoonida</span><strong>{analysis.confidence}%</strong></div><div className="spectrum"><i style={{left:`${analysis.confidence}%`}}/><span/><span/><span/></div></div>
          <div className="reading"><small>WAXA LA FAHMAY</small><p>{analysis.explanation}</p></div>
          <div className="meta"><div><small>MAWDUUCA</small><b>{analysis.topic}</b></div><div><small>HABKA</small><b>{analysis.mode==="ai"?"AI Context":"Context engine"}</b></div></div>
          <div className="evidence"><small>CALAAMADAHA</small>{analysis.signals.map(signal=><span key={signal}>{signal}</span>)}</div>
        </div>}
      </div>
    </section>

    <footer><div className="logo mini"><span>DA</span><b>DAREEN</b></div><p>Somali words. Human context. Clear signal.</p><span>Built by Abdikani Mohamed · © 2026</span></footer>
  </main>
}
