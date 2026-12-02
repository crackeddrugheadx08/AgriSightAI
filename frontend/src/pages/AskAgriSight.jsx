import React, { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import catalog from '../../../backend/ask_sources.json'
import { request } from '../api'
import { useLanguage } from '../context/LanguageContext'
import './AskAgriSight.css'

const failures = {
  missing_key: 'missingKey', quota: 'quota', timeout: 'timeout',
  invalid_output: 'invalidOutput', invalid_citation: 'invalidCitation',
}
const statuses = {
  needs_location: 'needsLocation', no_local_guidance: 'noMatch', verified_match: 'match',
  search_unavailable: 'searchOffline', request_failed: 'requestFailed', unavailable: 'unavailable',
}

function statusText(answer, t, prediction) {
  const key = failures[answer.reason] && answer.status === 'unavailable'
    ? failures[answer.reason] : statuses[answer.status]
  return key ? t('ask.' + key, {
    prediction, formulation: answer.treatment?.formulation ?? '',
    region: answer.location?.region ?? '', country: answer.location?.country ?? '',
  }) : ''
}

function replyText(answer, t, prediction) {
  return [statusText(answer, t, prediction), ...answer.advice.map(p => p.text), answer.follow_up]
    .filter(Boolean).join('\n\n')
}

function SourceList({ sources, title }) {
  if (!sources?.length) return null
  return <div className="ask-sources"><h5>{title}</h5><ul>{sources.map(s =>
    <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>
      {s.publisher && <small> · {s.publisher}</small>}</li>)}</ul></div>
}

function Reply({ turn, t, prediction, tools, children, retry }) {
  const a = turn.answer
  return <article className="ask-answer" data-status={a?.status ?? 'pending'}>
    <h3 className="ask-submitted-question">{turn.question}</h3>
    {!a ? <p role="status">{t('common.loading')}</p> : <>
      <div role="status">
        {a.advice.map((s, i) => <div className="ask-section" key={i}>
          <Markdown remarkPlugins={[remarkGfm]} skipHtml disallowedElements={['a', 'img']} unwrapDisallowed>{s.text}</Markdown>
          {s.id ? <a className="ask-citation" href={s.url} target="_blank" rel="noopener noreferrer" title={s.title}>{s.publisher}</a>
            : (i === 0 || a.advice[i - 1].id) && <small className="ask-citation">{t('ask.general')}</small>}
        </div>)}
        {a.follow_up && <p>{a.follow_up}</p>}
        {statusText(a, t, prediction) && <p>{statusText(a, t, prediction)}</p>}
        {a.search_status === 'unavailable' && <p>{t('ask.researchOffline')}</p>}
      </div>
      {children}
      {tools}
      {retry && ['unavailable', 'search_unavailable', 'request_failed'].includes(a.status) && a.reason !== 'missing_key' &&
        <button className="btn btn-secondary btn-sm" onClick={retry}>{t('ask.retry')}</button>}
      {a.reason && a.request_id && <small>{t('ask.requestId', { id: a.request_id })}</small>}
      <SourceList title={t('ask.retrieved')} sources={[...(a.retrieved || []), ...(a.treatment?.sources || [])]} />
      <SourceList title={t('ask.leads')} sources={a.treatment?.leads} />
      <SourceList title={t('ask.sources')} sources={[...a.official, ...(a.treatment?.expert ? [a.treatment.expert] : [])]} />
      {!!a.community?.length && <details><summary>{t('ask.community')}</summary><SourceList sources={a.community} /></details>}
    </>}
  </article>
}

export default function AskAgriSight({ scan, audioAvailable, listening, onListen, onStop }) {
  const { t, language, getDiseaseDisplayName } = useLanguage()
  const [draft, setDraft] = useState('')
  const [turns, setTurns] = useState([])
  const [location, setLocation] = useState(null)
  const [country, setCountry] = useState('')
  const [region, setRegion] = useState('')
  const [copied, setCopied] = useState(null)
  const latest = useRef(0)
  const transcript = useRef(null)
  const last = turns.at(-1)
  const pending = last && !last.answer
  const prediction = getDiseaseDisplayName(scan.disease_name)
  useEffect(() => () => { ++latest.current }, [])
  useEffect(() => {
    const log = transcript.current
    const item = log?.lastElementChild
    if (item) log.scrollTop = item.offsetTop - log.offsetTop
  }, [turns])

  function edit(value) {
    setDraft(value)
    if (pending) {
      ++latest.current
      setTurns(turns.slice(0, -1))
    }
  }

  async function ask(value, place = location, replace = false) {
    if (!value.trim()) return
    const id = ++latest.current
    if (listening) onStop()
    const previous = pending || replace ? turns.slice(0, -1) : turns
    const turn = { id, question: value, place }
    const history = previous.filter(x => x.answer && !['unavailable', 'request_failed'].includes(x.answer.status))
      .slice(-6).map(x => ({ question: x.question, reply: replyText(x.answer, t, prediction).slice(0, 6000) }))
    setTurns([...previous, turn])
    setDraft(value)
    let answer
    try {
      answer = await request('/scans/' + encodeURIComponent(scan.id) + '/ask', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: value, language, location: place, history }),
      })
      if (!answer?.request_id || !Array.isArray(answer.advice)) throw Error('Invalid reply')
    } catch {
      const ids = catalog.photo_topic.subjects.some(term => value.toLowerCase().includes(term))
        ? catalog.photo_topic.source_ids : catalog.by_prediction[scan.disease_name] || []
      answer = { status: 'request_failed', advice: [], official: ids.map(id => catalog.official[id]), community: [] }
    }
    if (id !== latest.current) return
    if (answer.location) {
      setLocation(answer.location)
      setCountry(answer.location.country)
      setRegion(answer.location.region)
    }
    setTurns([...previous, { ...turn, answer }])
    if (!['unavailable', 'request_failed', 'search_unavailable'].includes(answer.status)) setDraft('')
  }

  async function copy(turn) {
    const place = turn.answer.location || turn.place
    const text = [t('ask.expertText', { date: new Date(scan.created_at).toLocaleString(language),
      prediction, question: turn.question }), place && t('ask.expertLocation', place),
      t('ask.expertReply', { reply: replyText(turn.answer, t, prediction) }),
      ...[...(turn.answer.treatment?.sources || []), ...(turn.answer.retrieved || []), ...turn.answer.official].map(s => s.url)]
    try {
      await navigator.clipboard.writeText(text.filter(Boolean).join('\n'))
      setCopied({ id: turn.id, message: t('ask.copied') })
    } catch { setCopied({ id: turn.id, message: t('ask.copyFailed') }) }
  }

  return <details className="ask-card" onToggle={e => { if (!e.currentTarget.open && listening) onStop() }}>
    <summary id="ask-title">{t('ask.title')}</summary>
    <div className="ask-panel">
      <div className="ask-transcript" ref={transcript}>
        {turns.map(turn => <Reply key={turn.id} turn={turn} t={t} prediction={prediction}
          retry={turn === last ? () => ask(turn.question, turn.place, true) : null}
          tools={<div className="ask-actions">
            {audioAvailable && <button type="button" className="btn btn-secondary btn-sm"
              onClick={listening ? onStop : () => onListen(turn.question + '. ' + replyText(turn.answer, t, prediction))}>
              {t(listening ? 'results.audio.stop' : 'results.audio.listen')}</button>}
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => copy(turn)}>{t('ask.copy')}</button>
            {copied?.id === turn.id && <small role="status">{copied.message}</small>}
          </div>}>
          {turn === last && turn.answer?.status === 'needs_location' && <form className="ask-location"
            onSubmit={e => { e.preventDefault(); ask(turn.question, { country, region }, true) }}>
            <label>{t('ask.country')}<input required maxLength={80} value={country} onChange={e => setCountry(e.target.value)} /></label>
            <label>{t('ask.region')}<input required maxLength={80} value={region} onChange={e => setRegion(e.target.value)} /></label>
            <button className="btn btn-primary btn-sm" disabled={!country.trim() || !region.trim()}>{t('ask.checkLocation')}</button>
          </form>}
        </Reply>)}
      </div>
      <form className="ask-composer" onSubmit={e => { e.preventDefault(); ask(draft) }}>
        {!turns.length && <div className="ask-actions">{['starterCheck', 'starterCare'].map(key =>
          <button type="button" key={key} className="btn btn-secondary btn-sm" onClick={() => ask(t('ask.' + key))}>{t('ask.' + key)}</button>)}</div>}
        <label htmlFor="ask-question">{t('ask.question')}</label>
        <textarea id="ask-question" required rows={2} maxLength={2400} value={draft}
          aria-describedby="ask-privacy" onChange={e => edit(e.target.value)} />
        <div className="ask-send"><small id="ask-privacy">{t('ask.privacy')}</small>
          <button type="submit" className="btn btn-primary" disabled={!draft.trim() || pending}>{t('ask.send')}</button></div>
      </form>
    </div>
  </details>
}
