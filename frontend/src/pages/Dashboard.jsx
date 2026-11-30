import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { request } from '../api'
import { useLanguage } from '../context/LanguageContext'
import './Dashboard.css'

export default function Dashboard() {
  const { t } = useLanguage()
  const [state, setState] = useState('checking')
  useEffect(() => {
    let active = true
    request('/').then(data => {
      if (active) setState(data?.demo_mode === false ? 'ready' : 'demo')
    }).catch(() => { if (active) setState('offline') })
    return () => { active = false }
  }, [])
  const status = {
    checking: t('dashboard.checkingConnection'),
    ready: t('dashboard.modelConnected'),
    demo: t('dashboard.modelUnavailableDemo'),
    offline: t('dashboard.offline')
  }
  return (
    <div className="ag-dashboard">
      <div className="ag-heading"><span className="ag-eyebrow">{t('dashboard.yourCropCompanion')}</span><span className={`ag-status ag-status-${state}`} role="status"><i />{status[state]}</span></div>
      <section className="ag-hero" aria-labelledby="ag-title">
        <div className="ag-copy">
          <span className="ag-tag">{t('dashboard.tomatoLeafAnalysis')}</span>
          <h1 id="ag-title">{t('dashboard.closerLook')}<br /><em>{t('dashboard.healthierStart')}</em></h1>
          <p>{t('dashboard.turnLeafPhoto')}</p>
          <div className="ag-actions"><Link className="ag-primary" to="/detection">{t('dashboard.analyzeLeaf')} <span aria-hidden="true">↗</span></Link><Link className="ag-secondary" to="/history">{t('dashboard.viewScanHistory')} <span aria-hidden="true">→</span></Link></div>
          <span className="ag-formats">{t('dashboard.jpgPng')}</span>
        </div>
        <div className="ag-art" aria-hidden="true">
          <span className="ag-art-label">{t('dashboard.littleDetailBigDifference')}</span>
          <svg viewBox="0 0 360 360" fill="none">
            <circle cx="180" cy="180" r="145" stroke="#567963" strokeDasharray="3 9" />
            <circle cx="180" cy="180" r="114" stroke="#385c48" />
            <path d="M166 290C98 251 88 194 112 141C131 102 206 90 252 48C273 135 285 226 219 264C202 274 186 278 166 290Z" fill="#a8c883" />
            <path d="M143 316C161 241 193 166 252 48M168 248L125 185M187 205L250 160M205 164L159 135M222 126L261 109" stroke="#214a32" strokeWidth="3" strokeLinecap="round" />
            <path d="M76 100V76H100M260 76H284V100M284 260V284H260M100 284H76V260" stroke="#e1edcb" strokeWidth="2" />
            <circle cx="189" cy="202" r="9" fill="#f6f8e9" /><circle cx="189" cy="202" r="18" stroke="#f6f8e9" strokeOpacity=".5" />
          </svg>
          <div className="ag-art-caption"><span>{t('dashboard.observeUnderstandExplore')}</span><span>{t('dashboard.leafStudy')}</span></div>
        </div>
      </section>
      <section className="ag-workflow" aria-labelledby="ag-how">
        <div className="ag-section-heading"><div><span className="ag-eyebrow">{t('dashboard.fromPhotoToInsight')}</span><h2 id="ag-how">{t('dashboard.threeSimpleSteps')}</h2></div><p>{t('dashboard.clearPhotoBetter')}</p></div>
        <div className="ag-steps">{[
          ['01', t('dashboard.step1.title'), t('dashboard.step1.detail')],
          ['02', t('dashboard.step2.title'), t('dashboard.step2.detail')],
          ['03', t('dashboard.step3.title'), t('dashboard.step3.detail')]
        ].map(([number, title, detail]) => <article className="ag-step" key={number}><span className="ag-step-number">{number}</span><h3>{title}</h3><p>{detail}</p></article>)}</div>
      </section>
      <section className="ag-scope" aria-labelledby="ag-scope-title"><div><span className="ag-eyebrow">{t('dashboard.currentModelScope')}</span><h2 id="ag-scope-title">{t('dashboard.oneCropThreeCategories')}</h2></div><div className="ag-pills"><span>{t('diseases.healthy')}</span><span>{t('diseases.earlyBlight')}</span><span>{t('diseases.lateBlight')}</span></div></section>
      <aside className="ag-note"><strong>{t('dashboard.firstCheckNotDiagnosis')}</strong> {t('dashboard.studentProjectCanMistake')}</aside>
    </div>
  )
}
