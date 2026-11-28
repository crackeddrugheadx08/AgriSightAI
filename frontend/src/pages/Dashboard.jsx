import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { request } from '../api'
import './Dashboard.css'

export default function Dashboard() {
  const [state, setState] = useState('checking')
  useEffect(() => {
    let active = true
    request('/').then(data => {
      if (active) setState(data?.demo_mode === false ? 'ready' : 'demo')
    }).catch(() => { if (active) setState('offline') })
    return () => { active = false }
  }, [])
  const status = { checking: 'Checking connection', ready: 'Model connected', demo: 'Model unavailable · demo mode', offline: 'Offline · open the AgriSightAI launcher' }
  return (
    <div className="ag-dashboard">
      <div className="ag-heading"><span className="ag-eyebrow">YOUR CROP COMPANION</span><span className={`ag-status ag-status-${state}`} role="status"><i />{status[state]}</span></div>
      <section className="ag-hero" aria-labelledby="ag-title">
        <div className="ag-copy">
          <span className="ag-tag">TOMATO LEAF ANALYSIS</span>
          <h1 id="ag-title">A closer look.<br /><em>A healthier start.</em></h1>
          <p>Turn a leaf photo into a useful first check. Explore model predictions for healthy tomato leaves, early blight and late blight.</p>
          <div className="ag-actions"><Link className="ag-primary" to="/detection">Analyze a leaf <span aria-hidden="true">↗</span></Link><Link className="ag-secondary" to="/history">View scan history <span aria-hidden="true">→</span></Link></div>
          <span className="ag-formats">JPG / PNG · One clear leaf per photo</span>
        </div>
        <div className="ag-art" aria-hidden="true">
          <span className="ag-art-label">A LITTLE DETAIL. A BIG DIFFERENCE.</span>
          <svg viewBox="0 0 360 360" fill="none">
            <circle cx="180" cy="180" r="145" stroke="#567963" strokeDasharray="3 9" />
            <circle cx="180" cy="180" r="114" stroke="#385c48" />
            <path d="M166 290C98 251 88 194 112 141C131 102 206 90 252 48C273 135 285 226 219 264C202 274 186 278 166 290Z" fill="#a8c883" />
            <path d="M143 316C161 241 193 166 252 48M168 248L125 185M187 205L250 160M205 164L159 135M222 126L261 109" stroke="#214a32" strokeWidth="3" strokeLinecap="round" />
            <path d="M76 100V76H100M260 76H284V100M284 260V284H260M100 284H76V260" stroke="#e1edcb" strokeWidth="2" />
            <circle cx="189" cy="202" r="9" fill="#f6f8e9" /><circle cx="189" cy="202" r="18" stroke="#f6f8e9" strokeOpacity=".5" />
          </svg>
          <div className="ag-art-caption"><span>Observe. Understand. Explore.</span><span>01 / LEAF STUDY</span></div>
        </div>
      </section>
      <section className="ag-workflow" aria-labelledby="ag-how">
        <div className="ag-section-heading"><div><span className="ag-eyebrow">FROM PHOTO TO INSIGHT</span><h2 id="ag-how">Three simple steps.</h2></div><p>A clear photo makes a better starting point.</p></div>
        <div className="ag-steps">{[
          ['01', 'Choose your leaf', 'Photograph one tomato leaf in natural light. Keep it in focus and fill the frame.'],
          ['02', 'Run the analysis', 'Upload your photo to compare it with the three categories the model has learned.'],
          ['03', 'Explore the result', 'Review the prediction, model confidence and information. Revisit saved scans anytime.']
        ].map(([number, title, detail]) => <article className="ag-step" key={number}><span className="ag-step-number">{number}</span><h3>{title}</h3><p>{detail}</p></article>)}</div>
      </section>
      <section className="ag-scope" aria-labelledby="ag-scope-title"><div><span className="ag-eyebrow">CURRENT MODEL SCOPE</span><h2 id="ag-scope-title">One crop. Three categories.</h2></div><div className="ag-pills"><span>Healthy</span><span>Early blight</span><span>Late blight</span></div></section>
      <aside className="ag-note"><strong>A first check, not a confirmed diagnosis.</strong> This student project can make mistakes, including high-confidence ones. Other diseases are outside its three categories. Confirm concerns with an agricultural expert before treatment.</aside>
    </div>
  )
}
