import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { request } from '../api'
import { useLanguage } from '../context/LanguageContext'
import './MyPlants.css'

export default function MyPlants() {
  const { t } = useLanguage()
  const [plants, setPlants] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [showModal, setShowModal] = useState(false)
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const fetchPlants = async () => {
    setError(null)
    try {
      const data = await request('/plants')
      setPlants(data.plants || [])
    } catch (err) {
      setError(err.message || t('myPlants.error'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPlants()
  }, [])

  const handleCreate = async (e) => {
    e.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) return
    setSubmitting(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.set('name', trimmedName)
      if (location.trim()) formData.set('location', location.trim())
      await request('/plants', {
        method: 'POST',
        body: formData
      })
      setShowModal(false)
      setName('')
      setLocation('')
      await fetchPlants()
    } catch (err) {
      setError(err.message || t('common.error'))
    } finally {
      setSubmitting(false)
    }
  }

  const openModal = () => setShowModal(true)
  const closeModal = () => { setShowModal(false); setName(''); setLocation('') }

  if (loading) return <div className="mp-loading" role="status">{t('common.loading')}</div>

  return (
    <div className="mp-page">
      <header className="mp-header">
        <h1>{t('myPlants.title')}</h1>
        <p className="mp-subtitle">{t('myPlants.subtitle')}</p>
      </header>

      {plants.length === 0 ? (
        <div className="mp-empty">
          <div className="mp-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22c-4.97 0-9-3.53-9-8s4.03-8 9-8 9 3.53 9 8-4.03 8-9 8z" />
              <path d="M12 14v-6" />
              <path d="M9 11h6" />
              <path d="M12 6V4" />
              <path d="M12 18v2" />
            </svg>
          </div>
          <h2>{t('myPlants.emptyTitle')}</h2>
          <p>{t('myPlants.emptyDescription')}</p>
          <button className="mp-primary" onClick={openModal}>{t('myPlants.createButton')}</button>
        </div>
      ) : (
        <div className="mp-grid" role="list">
          {plants.map(plant => (
            <article key={plant.id} className="mp-card" role="listitem">
              <div className="mp-card-header">
                <h3>{plant.name}</h3>
                {plant.location && <span className="mp-location">{plant.location}</span>}
              </div>
              <p className="mp-card-meta">
                {plant.scans_count != null && (
                  <span>{t('myPlants.plantCard.scansCount', { count: plant.scans_count })}</span>
                )}
                <span>{new Date(plant.created_at).toLocaleDateString()}</span>
              </p>
              <Link to={`/my-plants/${plant.id}`} className="mp-secondary">
                {t('myPlants.plantCard.viewTimeline')}
              </Link>
            </article>
          ))}
        </div>
      )}

      <button className="mp-fab" onClick={openModal} aria-label={t('myPlants.createButton')}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      </button>

      {showModal && (
        <div className="mp-modal-overlay" onClick={closeModal} role="dialog" aria-modal="true" aria-labelledby="mp-modal-title">
          <div className="mp-modal" onClick={e => e.stopPropagation()}>
            <header>
              <h2 id="mp-modal-title">{t('myPlants.modal.title')}</h2>
              <button className="mp-modal-close" onClick={closeModal} aria-label={t('common.close')}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </header>
            <form onSubmit={handleCreate}>
              <div className="mp-field">
                <label htmlFor="mp-name">{t('myPlants.modal.nameLabel')}</label>
                <input
                  id="mp-name"
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder={t('myPlants.modal.namePlaceholder')}
                  required
                  maxLength={50}
                  autoFocus
                />
              </div>
              <div className="mp-field">
                <label htmlFor="mp-location">{t('myPlants.modal.locationLabel')}</label>
                <input
                  id="mp-location"
                  type="text"
                  value={location}
                  onChange={e => setLocation(e.target.value)}
                  placeholder={t('myPlants.modal.locationPlaceholder')}
                  maxLength={100}
                />
              </div>
              <div className="mp-modal-actions">
                <button type="button" className="mp-secondary" onClick={closeModal}>{t('myPlants.modal.cancel')}</button>
                <button type="submit" className="mp-primary" disabled={submitting || !name.trim()}>
                  {submitting ? t('common.loading') : t('myPlants.modal.create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {error && (
        <div className="mp-toast" role="alert">{error}</div>
      )}
    </div>
  )
}
