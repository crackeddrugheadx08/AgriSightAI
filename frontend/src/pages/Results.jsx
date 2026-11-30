import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useParams, Link, useLocation } from 'react-router-dom'
import { request, normalizeScan, imageUrl } from '../api'
import { useLanguage } from '../context/LanguageContext'

const Results = () => {
  const { scanId } = useParams()
  const location = useLocation()
  const { t, getDiseaseDisplayName, getDiseaseInfo, language } = useLanguage()
  const [scan, setScan] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [speaking, setSpeaking] = useState(false)
  const [activeAudio, setActiveAudio] = useState(null) // 'summary', 'details', or null
  const [audioAvailable, setAudioAvailable] = useState(false)
  const utteranceRef = useRef(null)

  // Plant assignment state
  const [plants, setPlants] = useState([])
  const [plantsLoading, setPlantsLoading] = useState(false)
  const [assignModal, setAssignModal] = useState(false)
  const [newPlantName, setNewPlantName] = useState('')
  const [newPlantLocation, setNewPlantLocation] = useState('')
  const [assignSubmitting, setAssignSubmitting] = useState(false)
  const [assignError, setAssignError] = useState(null)
  const [assignedPlantName, setAssignedPlantName] = useState('')

  // Fetch plants list for assignment dropdown
  const fetchPlants = useCallback(async () => {
    setPlantsLoading(true)
    try {
      const data = await request('/plants')
      setPlants(data.plants || [])
    } catch (err) {
      console.error('Failed to fetch plants:', err)
    } finally {
      setPlantsLoading(false)
    }
  }, [])

  // Fetch assigned plant name when scan has plant_id
  const fetchAssignedPlantName = useCallback(async (plantId) => {
    try {
      const plant = await request(`/plants/${plantId}`)
      setAssignedPlantName(plant.name)
    } catch (err) {
      console.error('Failed to fetch plant name:', err)
      setAssignedPlantName(t('common.unknown'))
    }
  }, [t])

  // Load assigned plant name on scan load/change
  useEffect(() => {
    if (scan?.plant_id) {
      fetchAssignedPlantName(scan.plant_id)
    } else {
      setAssignedPlantName('')
    }
  }, [scan?.plant_id, fetchAssignedPlantName])

  // Assign scan to existing plant - use FormData, update plant_id from returned scan
  const handleAssignToPlant = useCallback(async (plantId) => {
    setAssignSubmitting(true)
    setAssignError(null)
    try {
      const formData = new FormData()
      formData.append('plant_id', plantId)
      const data = await request(`/scans/${scanId}/assign`, {
        method: 'POST',
        body: formData
      })
      // data is the updated scan; use its plant_id and fetch plant name
      if (data && data.plant_id !== undefined) {
        setScan(prev => prev ? { ...prev, plant_id: data.plant_id } : null)
        // Find the plant name from the plants list we already fetched
        const selectedPlant = plants.find(p => p.id === plantId)
        if (selectedPlant) {
          setAssignedPlantName(selectedPlant.name)
        } else {
          fetchAssignedPlantName(data.plant_id)
        }
      }
      setAssignModal(false)
      setNewPlantName('')
      setNewPlantLocation('')
    } catch (err) {
      setAssignError(err.message || t('common.error'))
    } finally {
      setAssignSubmitting(false)
    }
  }, [scanId, plants, t, fetchAssignedPlantName])

  // Create new plant and assign scan - use FormData, read data.scan.plant_id
  const handleCreateAndAssign = useCallback(async (e) => {
    e.preventDefault()
    const trimmedName = newPlantName.trim()
    if (!trimmedName) return
    setAssignSubmitting(true)
    setAssignError(null)
    try {
      const formData = new FormData()
      formData.append('name', trimmedName)
      if (newPlantLocation.trim()) {
        formData.append('location', newPlantLocation.trim())
      }
      const data = await request(`/scans/${scanId}/create-and-assign`, {
        method: 'POST',
        body: formData
      })
      // data = { plant, scan }; use scan.plant_id and plant.name to update state immediately
      if (data && data.scan && data.scan.plant_id !== undefined) {
        setScan(prev => prev ? { ...prev, plant_id: data.scan.plant_id } : null)
        if (data.plant && data.plant.name) {
          setAssignedPlantName(data.plant.name)
        }
      }
      setAssignModal(false)
      setNewPlantName('')
      setNewPlantLocation('')
    } catch (err) {
      setAssignError(err.message || t('common.error'))
    } finally {
      setAssignSubmitting(false)
    }
  }, [scanId, newPlantName, newPlantLocation, t])

  // Unassign scan from plant - DELETE, no FormData needed
  const handleUnassign = useCallback(async () => {
    setAssignSubmitting(true)
    setAssignError(null)
    try {
      const data = await request(`/scans/${scanId}/assign`, { method: 'DELETE' })
      // data is the updated scan; use its plant_id (null) to update state immediately
      if (data && data.plant_id !== undefined) {
        setScan(prev => prev ? { ...prev, plant_id: data.plant_id } : null)
        setAssignedPlantName('')
      }
    } catch (err) {
      setAssignError(err.message || t('common.error'))
    } finally {
      setAssignSubmitting(false)
    }
  }, [scanId, t])

  // Load plants when modal opens, clear stale errors
  useEffect(() => {
    if (assignModal) {
      setAssignError(null)
      fetchPlants()
    }
  }, [assignModal, fetchPlants])

  // Voice selection for speech synthesis - exact locale first, then base language
  const getVoice = useCallback(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return null
    const voices = window.speechSynthesis.getVoices()
    if (!voices.length) return null

    const langMap = { en: 'en-IN', hi: 'hi-IN', kn: 'kn-IN' }
    const preferredLang = langMap[language] || 'en-IN'

    // Prefer exact match for regional variant
    let voice = voices.find(v => v.lang === preferredLang)
    // Fallback: any voice for the base language
    if (!voice) voice = voices.find(v => v.lang.startsWith(language))
    return voice
  }, [language])

  // Check if audio is available - recheck on language change and voice list changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return
    const checkVoices = () => {
      const voices = window.speechSynthesis.getVoices()
      const hasVoice = voices.some(v => {
        const langMap = { en: 'en-IN', hi: 'hi-IN', kn: 'kn-IN' }
        const preferredLang = langMap[language] || 'en-IN'
        return v.lang === preferredLang || v.lang.startsWith(language)
      })
      setAudioAvailable(hasVoice)
    }
    checkVoices()
    window.speechSynthesis.onvoiceschanged = checkVoices
    return () => { window.speechSynthesis.onvoiceschanged = null }
  }, [language])

  // Build text to speak
  const buildSpeechText = useCallback(() => {
    if (!scan) return ''
    const diseaseName = getDiseaseDisplayName(scan.disease_name)
    const isHealthy = scan.disease_name === 'Tomato Healthy'

    if (scan.demo_mode) {
      return t('results.demoMode')
    }

    const badgeLabel = isHealthy ? t('results.resultCard.badge.healthy') : t('results.resultCard.badge.disease')
    const confidenceText = t('results.resultCard.confidence.value', { confidence: scan.confidence.toFixed(2) })
    const indicatorText = t('results.resultCard.confidence.indicator')

    return `${t('results.title')}. ${badgeLabel} ${diseaseName}. ${t('results.resultCard.confidence.label')}: ${confidenceText}. ${indicatorText}.`
  }, [scan, language, t, getDiseaseDisplayName])

  // Build text for details speech
  const buildSpeechTextDetails = useCallback(() => {
    if (!scan || scan.demo_mode) return ''
    const isHealthy = scan.disease_name === 'Tomato Healthy'
    const info = getDiseaseInfo(scan.disease_name)
    if (!info || info.type === 'unknown') return ''

    const sections = []

    // Description
    if (info.description) {
      sections.push(`${t('results.details.description')}. ${info.description}`)
    }

    // Symptoms
    if (info.symptoms && info.symptoms.length > 0) {
      const symptomLabel = isHealthy ? t('results.details.symptoms.healthy') : t('results.details.symptoms.disease')
      sections.push(`${symptomLabel}. ${info.symptoms.join('. ')}.`)
    }

    // Causes
    if (info.causes && info.causes.length > 0) {
      const causeLabel = isHealthy ? t('results.details.causes.healthy') : t('results.details.causes.disease')
      sections.push(`${causeLabel}. ${info.causes.join('. ')}.`)
    }

    // Prevention
    if (info.prevention && info.prevention.length > 0) {
      sections.push(`${t('results.details.prevention')}. ${info.prevention.join('. ')}.`)
    }

    return sections.join(' ')
  }, [scan, t, getDiseaseInfo])

  // Stop function - must be declared before speak/speakDetails to avoid TDZ
  const stop = useCallback(() => {
    const wasActive = Boolean(utteranceRef.current)
    utteranceRef.current = null
    if (wasActive) window.speechSynthesis.cancel()
    setSpeaking(false)
    setActiveAudio(null)
  }, [])

  // Speak function
  const speak = useCallback(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return
    if (!scan) return

    const voice = getVoice()
    if (!voice) {
      alert(t('results.audio.unavailable'))
      return
    }

    const text = buildSpeechText()
    if (!text) return

    // Stop any current playback first
    stop()

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = voice.lang
    utterance.rate = 0.95
    utterance.pitch = 1

    const finish = () => {
      if (utteranceRef.current !== utterance) return
      utteranceRef.current = null
      setSpeaking(false)
      setActiveAudio(null)
    }
    utterance.onend = finish
    utterance.onerror = finish
    utteranceRef.current = utterance
    setSpeaking(true)
    setActiveAudio('summary')
    try {
      window.speechSynthesis.speak(utterance)
    } catch {
      finish()
    }
  }, [scan, getVoice, buildSpeechText, t, stop])

  // Speak details function
  const speakDetails = useCallback(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return
    if (!scan) return

    const voice = getVoice()
    if (!voice) {
      alert(t('results.audio.unavailable'))
      return
    }

    const text = buildSpeechTextDetails()
    if (!text) return

    // Stop any current playback first
    stop()

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.voice = voice
    utterance.lang = voice.lang
    utterance.rate = 0.95
    utterance.pitch = 1

    const finish = () => {
      if (utteranceRef.current !== utterance) return
      utteranceRef.current = null
      setSpeaking(false)
      setActiveAudio(null)
    }
    utterance.onend = finish
    utterance.onerror = finish
    utteranceRef.current = utterance
    setSpeaking(true)
    setActiveAudio('details')
    try {
      window.speechSynthesis.speak(utterance)
    } catch {
      finish()
    }
  }, [scan, getVoice, buildSpeechTextDetails, t, stop])

  // Cleanup on unmount, language change, or scan change
  useEffect(() => {
    setSpeaking(false)
    setActiveAudio(null)
    return () => {
      if (!utteranceRef.current) return
      utteranceRef.current = null
      window.speechSynthesis.cancel()
    }
  }, [language, scanId])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    const cached = location.state?.scan
    const load = cached && String(cached.id) === scanId
      ? Promise.resolve(cached)
      : request(`/history/${encodeURIComponent(scanId)}`)
    load.then(data => { if (active) setScan(normalizeScan(data)) })
      .catch(err => { if (active) setError(err.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [scanId, location.state])

  if (loading) {
    return (
      <div className="results-page">
        <div className="loading-overlay">
          <div className="spinner" aria-hidden="true"></div>
          <p>{t('results.loading')}</p>
        </div>
      </div>
    )
  }

  if (error || !scan) {
    return (
      <div className="results-page">
        <div className="card" style={{ maxWidth: '500px', margin: '2rem auto' }}>
          <div className="card-body text-center">
            <ErrorIcon className="error-icon" aria-hidden="true" />
            <h2 className="mt-2">{t('results.error.notFound')}</h2>
            <p className="mt-2" style={{ color: 'var(--text-medium)' }}>
              {error || t('results.error.message')}
            </p>
            <Link to="/detection" className="btn btn-primary mt-3">
              <CameraIcon aria-hidden="true" />
              {t('results.actions.newScan')}
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const info = !scan.demo_mode && getDiseaseInfo(scan.disease_name) || {
    description: t('results.unknownDescription'),
    symptoms: [], causes: [], treatment: t('results.unknownTreatment'), prevention: [], type: 'unknown'
  }
  const isHealthy = scan.disease_name === 'Tomato Healthy'
  const confidence = scan.confidence

  // Format date
  const formatDate = (dateStr) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString({ en: 'en-IN', kn: 'kn-IN', hi: 'hi-IN' }[language], {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  return (
    <div className="results-page">
      <div className="page-header">
        <div className="page-header-actions">
          <Link to="/detection" className="btn btn-outline">
            <CameraIcon aria-hidden="true" />
            {t('results.actions.newScan')}
          </Link>
          <Link to="/history" className="btn btn-outline">
            <HistoryIcon aria-hidden="true" />
            {t('results.actions.history')}
          </Link>
        </div>
        <h1 className="page-title">{t('results.title')}</h1>
        <p className="page-subtitle">{t('results.scannedOn')} {formatDate(scan.created_at)}</p>
      </div>

      {scan.demo_mode && (
        <div className="alert alert-warning mb-3">
          <InfoIcon aria-hidden="true" />
          <strong>{t('results.demoMode')}</strong>
        </div>
      )}

      <div className="grid grid-2 results-grid">
        {/* Image & Prediction Card */}
        <section className="card result-card" aria-labelledby="result-title">
          <div className="card-header">
            <h2 id="result-title" className="card-title">{t('results.resultCard.title')}</h2>
          </div>
          <div className="card-body">
            {/* Uploaded Image */}
            <div className="result-image-container">
              <img
                src={imageUrl(scan)}
                alt={t('results.resultCard.imageAlt', { disease: getDiseaseDisplayName(scan.disease_name) })}
                className="result-image"
                onError={(e) => { e.currentTarget.style.display = 'none' }}
              />
            </div>

            {/* Prediction Badge */}
            <div className={`prediction-badge ${info.type}`}>
              <div className="badge-icon">
                {isHealthy ? <LeafCheckIcon aria-hidden="true" /> : <LeafSpotIcon aria-hidden="true" />}
              </div>
              <div className="badge-content">
                <span className="badge-label">{scan.demo_mode ? t('results.resultCard.badge.demo') : isHealthy ? t('results.resultCard.badge.healthy') : t('results.resultCard.badge.disease')}</span>
                <span className="badge-name">{getDiseaseDisplayName(scan.disease_name)}</span>
              </div>
            </div>

            {/* Confidence Meter */}
            <div className="confidence-section">
              <div className="confidence-header">
                <span className="confidence-label">{t('results.resultCard.confidence.label')}</span>
                <span className="confidence-value">{scan.demo_mode ? t('results.resultCard.confidence.notAvailable') : t('results.resultCard.confidence.value', { confidence: confidence.toFixed(2) })}</span>
              </div>
              <div className="confidence-bar-container">
                <div
                  className="confidence-bar-fill"
                  style={{ width: `${confidence}%` }}
                  role="progressbar"
                  aria-valuenow={confidence}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={t('results.resultCard.confidence.indicator', { confidence: confidence.toFixed(2) })}
                ></div>
              </div>
              <div className="confidence-indicator">
                <span className={confidence >= 90 ? 'high' : confidence >= 70 ? 'medium' : 'low'}>
                  {t('results.resultCard.confidence.indicator')}
                </span>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="result-actions">
              <button className="btn btn-secondary" onClick={() => window.print()}>
                <PrinterIcon aria-hidden="true" />
                {t('results.actions.print')}
              </button>
              {audioAvailable && (
                <>
                  {activeAudio !== 'summary' ? (
                    <button className="btn btn-secondary" onClick={speak} aria-label={t('results.audio.listen')}>
                      <VolumeUpIcon aria-hidden="true" />
                      {t('results.audio.listen')}
                    </button>
                  ) : (
                    <button className="btn btn-secondary" onClick={stop} aria-label={t('results.audio.stop')}>
                      <VolumeOffIcon aria-hidden="true" />
                      {t('results.audio.stop')}
                    </button>
                  )}
                </>
              )}
              {!audioAvailable && (
                <span className="audio-unavailable" style={{ color: 'var(--text-medium)', fontSize: '0.875rem', paddingTop: '0.5rem' }}>
                  {t('results.audio.unavailable')}
                </span>
              )}
              <Link to="/detection" className="btn btn-primary">
                <CameraIcon aria-hidden="true" />
                {t('results.actions.scanAnother')}
              </Link>
            </div>
          </div>
        </section>

        {/* Disease Details Card */}
        <section className="card details-card" aria-labelledby="details-title">
          <div className="card-header">
            <h2 id="details-title" className="card-title">
              {isHealthy ? t('results.details.titleHealthy') : t('results.details.titleDisease')}
            </h2>
            {!scan.demo_mode && info.type !== 'unknown' && audioAvailable && (
              <div className="details-audio-controls">
                {activeAudio !== 'details' ? (
                  <button className="btn btn-secondary btn-sm" onClick={speakDetails} aria-label={t('results.audio.listenDetails')}>
                    <VolumeUpIcon aria-hidden="true" />
                    {t('results.audio.listenDetails')}
                  </button>
                ) : (
                  <button className="btn btn-secondary btn-sm" onClick={stop} aria-label={t('results.audio.stop')}>
                    <VolumeOffIcon aria-hidden="true" />
                    {t('results.audio.stop')}
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="card-body">
            {/* Description */}
            <div className="detail-section">
              <h3 className="detail-title">
                <InfoIcon aria-hidden="true" />
                {t('results.details.description')}
              </h3>
              <p className="detail-text">{info.description}</p>
            </div>

            {/* Symptoms */}
            <div className="detail-section">
              <h3 className="detail-title">
                <SymptomsIcon aria-hidden="true" />
                {isHealthy ? t('results.details.symptoms.healthy') : t('results.details.symptoms.disease')}
              </h3>
              <ul className="detail-list">
                {info.symptoms.map((symptom, i) => (
                  <li key={i}>
                    <CheckIcon aria-hidden="true" />
                    {symptom}
                  </li>
                ))}
              </ul>
            </div>

            {/* Causes */}
            <div className="detail-section">
              <h3 className="detail-title">
                <CauseIcon aria-hidden="true" />
                {isHealthy ? t('results.details.causes.healthy') : t('results.details.causes.disease')}
              </h3>
              <ul className="detail-list">
                {info.causes.map((cause, i) => (
                  <li key={i}>
                    <CheckIcon aria-hidden="true" />
                    {cause}
                  </li>
                ))}
              </ul>
            </div>

            {/* Treatment */}
            <div className="detail-section">
              <h3 className="detail-title">
                {isHealthy ? (
                  <> <MaintenanceIcon aria-hidden="true" /> {t('results.details.treatment.healthy')} </>
                ) : (
                  <> <TreatmentIcon aria-hidden="true" /> {t('results.details.treatment.disease')} </>
                )}
              </h3>
              {!Array.isArray(info.treatment) ? (
                <p className="detail-text">{info.treatment}</p>
              ) : (
                <ul className="detail-list">
                  {info.treatment.map((t, i) => (
                    <li key={i}>
                      <CheckIcon aria-hidden="true" />
                      {t}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Prevention */}
            <div className="detail-section">
              <h3 className="detail-title">
                <ShieldIcon aria-hidden="true" />
                {t('results.details.prevention')}
              </h3>
              <ul className="detail-list">
                {info.prevention.map((tip, i) => (
                  <li key={i}>
                    <CheckIcon aria-hidden="true" />
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {/* Disclaimer */}
      <div className="card disclaimer-card mt-3">
        <div className="card-body">
          <div className="disclaimer-content">
            <InfoIcon aria-hidden="true" />
            <div dangerouslySetInnerHTML={{ __html: t('results.disclaimer') }} />
          </div>
        </div>
      </div>

      {/* Plant Assignment */}
      <section className="card result-card" aria-labelledby="plant-assignment-title" style={{ marginTop: '1.5rem' }}>
        <div className="card-header">
          <h2 id="plant-assignment-title" className="card-title">{t('results.plantAssignment.title')}</h2>
        </div>
        <div className="card-body">
          {scan.plant_id ? (
            // Assigned: show plant nickname + Change plant + Unassign buttons
            <div className="assigned-plant" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
              <div className="assigned-plant-info" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontWeight: 600, color: 'var(--text-dark)' }}>
                  {t('results.plantAssignment.assignedTo')}:{' '}
                </span>
                <span style={{ color: 'var(--primary)', fontWeight: 500 }}>
                  {assignedPlantName || t('common.loading')}
                </span>
                {assignError && !assignModal && (
                  <span className="assign-error" style={{ color: 'var(--error)', fontSize: '0.875rem', marginLeft: '0.5rem' }}>
                    {assignError}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => { setAssignError(null); setAssignModal(true); }}
                  aria-label={t('results.plantAssignment.changePlant')}
                  disabled={assignSubmitting}
                >
                  {t('results.plantAssignment.changePlant')}
                </button>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={handleUnassign}
                  aria-label={t('results.plantAssignment.unassign')}
                  disabled={assignSubmitting}
                >
                  {t('results.plantAssignment.unassign')}
                </button>
              </div>
            </div>
          ) : (
            // Unassigned: show single Assign to plant button
            <button
              className="btn btn-outline"
              onClick={() => { setAssignError(null); setAssignModal(true); }}
              disabled={assignSubmitting || plantsLoading}
              style={{ width: '100%' }}
            >
              {plantsLoading ? t('common.loading') : t('results.plantAssignment.assignToPlant')}
            </button>
          )}

          {/* Assignment Modal */}
          {assignModal && (
            <div className="modal-overlay" style={{
              position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              padding: '24px', zIndex: 200
            }} onClick={() => { setAssignModal(false); setAssignError(null); }}>
              <div className="modal" style={{
                background: '#fff', borderRadius: '16px', padding: '24px',
                width: '100%', maxWidth: '440px', boxShadow: '0 20px 40px rgba(0,0,0,0.15)'
              }} onClick={e => e.stopPropagation()}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                  <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 700, color: '#203a2d' }}>
                    {scan.plant_id ? t('results.plantAssignment.changePlant') : t('results.plantAssignment.assignToPlant')}
                  </h2>
                  <button style={{ background: 'none', border: 'none', padding: '6px', cursor: 'pointer', color: '#8c948c', borderRadius: '8px', display: 'flex' }}
                    onClick={() => { setAssignModal(false); setAssignError(null); }}
                    aria-label={t('common.close')}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ width: 20, height: 20 }}>
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>

                {/* Assign to existing plant */}
                <div style={{ marginBottom: '16px' }}>
                  <label htmlFor="plant-select" style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#203a2d', marginBottom: '6px' }}>
                    {t('results.plantAssignment.existingPlant')}
                  </label>
                  <select
                    id="plant-select"
                    value=""
                    onChange={e => handleAssignToPlant(e.target.value)}
                    disabled={assignSubmitting || plantsLoading}
                    style={{ width: '100%', padding: '12px 14px', border: '1px solid #dce3d8', borderRadius: '10px', fontSize: '15px', color: '#203a2d', background: '#fff', boxSizing: 'border-box' }}
                  >
                    <option value="" disabled>
                      {t('results.plantAssignment.selectPlant')}
                    </option>
                    {plants.map(p => (
                      <option key={p.id} value={p.id}>{p.name}{p.location && ` — ${p.location}`}</option>
                    ))}
                  </select>
                </div>

                <div style={{ borderTop: '1px solid #f0f3f0', paddingTop: '16px', marginTop: '8px' }}>
                  <p style={{ margin: '0 0 12px', fontSize: '13px', color: '#657367' }}>
                    {t('results.plantAssignment.orCreateNew')}
                  </p>

                  {/* Create new plant */}
                  <div style={{ marginBottom: '12px' }}>
                    <label htmlFor="new-plant-name" style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#203a2d', marginBottom: '6px' }}>
                      {t('results.plantAssignment.newPlantName')}
                    </label>
                    <input
                      id="new-plant-name"
                      type="text"
                      value={newPlantName}
                      onChange={e => setNewPlantName(e.target.value)}
                      placeholder={t('results.plantAssignment.newPlantPlaceholder')}
                      maxLength={50}
                      disabled={assignSubmitting}
                      style={{ width: '100%', padding: '12px 14px', border: '1px solid #dce3d8', borderRadius: '10px', fontSize: '15px', color: '#203a2d', background: '#fff', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ marginBottom: '16px' }}>
                    <label htmlFor="new-plant-location" style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#203a2d', marginBottom: '6px' }}>
                      {t('results.plantAssignment.newPlantLocation')}
                    </label>
                    <input
                      id="new-plant-location"
                      type="text"
                      value={newPlantLocation}
                      onChange={e => setNewPlantLocation(e.target.value)}
                      placeholder={t('results.plantAssignment.newPlantLocationPlaceholder')}
                      maxLength={100}
                      disabled={assignSubmitting}
                      style={{ width: '100%', padding: '12px 14px', border: '1px solid #dce3d8', borderRadius: '10px', fontSize: '15px', color: '#203a2d', background: '#fff', boxSizing: 'border-box' }}
                    />
                  </div>

                  {assignError && (
                    <div style={{ color: '#b33a3a', fontSize: '13px', marginBottom: '12px', padding: '8px 12px', background: '#fdf0f0', border: '1px solid #f5c6c6', borderRadius: '8px' }}>
                      {assignError}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                    <button
                      type="button"
                      style={{ padding: '12px 20px', borderRadius: '10px', fontSize: '14px', fontWeight: 650, cursor: 'pointer', background: '#fff', color: '#203a2d', border: '1px solid #dce3d8' }}
                      onClick={() => { setAssignModal(false); setAssignError(null); }}
                      disabled={assignSubmitting}
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="button"
                      style={{ padding: '12px 20px', borderRadius: '10px', fontSize: '14px', fontWeight: 650, cursor: 'pointer', background: '#367642', color: '#fff', border: 'none' }}
                      onClick={handleCreateAndAssign}
                      disabled={assignSubmitting || !newPlantName.trim()}
                    >
                      {assignSubmitting ? t('common.loading') : t('results.plantAssignment.createAndAssign')}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

// Icons
const CameraIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
    <circle cx="12" cy="12" r="4" />
  </svg>
)

const HistoryIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
)

const ErrorIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props} >
    <circle cx="12" cy="12" r="10" />
    <line x1="15" y1="9" x2="9" y2="15" />
    <line x1="9" y1="9" x2="15" y2="15" />
  </svg>
)

const InfoIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="16" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12.01" y2="8" />
  </svg>
)

const CheckIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <polyline points="20 6 9 17 4 12" />
  </svg>
)

const LeafCheckIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 6.1 17 10.3 17 10.3" />
    <path d="M21.7 18a2.3 2.3 0 0 1-3 0 5 5 0 0 1 0-10 2.3 2.3 0 0 1 3 0 5 5 0 0 1 0 10Z" />
    <polyline points="20 6 23 10 17 18" />
  </svg>
)

const LeafSpotIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 6.1 17 10.3 17 10.3" />
    <path d="M21.7 18a2.3 2.3 0 0 1-3 0 5 5 0 0 1 0-10 2.3 2.3 0 0 1 3 0 5 5 0 0 1 0 10Z" />
    <circle cx="14" cy="12" r="2" fill="currentColor" />
    <circle cx="18" cy="15" r="1.5" fill="currentColor" />
    <circle cx="11" cy="16" r="1" fill="currentColor" />
  </svg>
)

const SymptomsIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
    <path d="M12 8v4" />
    <path d="M12 16h.01" />
  </svg>
)

const CauseIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
)

const TreatmentIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
  </svg>
)

const MaintenanceIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M12 20v-9" />
    <path d="M18 20v-4" />
    <path d="M6 20v-6" />
    <path d="M2 16h20" />
    <path d="M10 2.5V5a2.5 2.5 0 0 1-5 0V2.5a2.5 2.5 0 0 1 5 0" />
  </svg>
)

const ShieldIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
)

const PrinterIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <polyline points="6 9 6 2 18 2 18 9" />
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" />
  </svg>
)

const VolumeUpIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
  </svg>
)

const VolumeOffIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <line x1="23" y1="9" x2="17" y2="15" />
    <line x1="17" y1="9" x2="23" y2="15" />
  </svg>
)

export default Results