import React, { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { request } from '../api'
import { useLanguage } from '../context/LanguageContext'
import './PlantDetail.css'

export default function PlantDetail() {
  const { plantId } = useParams()
  const { t } = useLanguage()
  const [plant, setPlant] = useState(null)
  const [scans, setScans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const fetchData = async () => {
    try {
      const [plantData, scansData] = await Promise.all([
        request(`/plants/${plantId}`),
        request(`/plants/${plantId}/scans`)
      ])
      setPlant(plantData)
      setScans(scansData.scans || [])
    } catch (err) {
      setError(err.message || t('plantDetail.error'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [plantId])

  const handleUnassign = async (scanId) => {
    try {
      await request(`/scans/${scanId}/assign`, { method: 'DELETE' })
      setScans(prev => prev.filter(s => s.id !== scanId))
    } catch (err) {
      setError(err.message || t('common.error'))
    }
  }

  if (loading) return <div className="pd-loading" role="status">{t('common.loading')}</div>
  if (error && !plant) return <div className="pd-error" role="alert">{error}</div>
  if (!plant) return null

  return (
    <div className="pd-page">
      <header className="pd-header">
        <Link to="/my-plants" className="pd-back" aria-label={t('common.back')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
          <span>{t('plantDetail.backToPlants')}</span>
        </Link>
        <div className="pd-title-group">
          <h1>{plant.name}</h1>
          {plant.location && <span className="pd-location">{plant.location}</span>}
        </div>
      </header>

      {scans.length === 0 ? (
        <div className="pd-empty">
          <div className="pd-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22c-4.97 0-9-3.53-9-8s4.03-8 9-8 9 3.53 9 8-4.03 8-9 8z" />
              <path d="M12 14v-6" />
              <path d="M9 11h6" />
              <path d="M12 6V4" />
              <path d="M12 18v2" />
            </svg>
          </div>
          <h2>{t('plantDetail.noScans')}</h2>
          <p>{t('plantDetail.noScansDescription')}</p>
          <Link to="/detection" className="pd-primary">
            {t('plantDetail.analyzeLeaf')}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="5" y1="12" x2="19" y2="12" />
              <polyline points="12 5 19 12 12 19" />
            </svg>
          </Link>
        </div>
      ) : (
        <div className="pd-timeline" role="list" aria-label={t('plantDetail.timeline')}>
          {scans.map(scan => (
            <article key={scan.id} className="pd-timeline-item" role="listitem">
              <div className="pd-timeline-marker" aria-hidden="true">
                <span className="pd-timeline-dot"></span>
              </div>
              <div className="pd-timeline-content">
                <div className="pd-scan-header">
                  <div className="pd-scan-disease">
                    <span className={`pd-badge pd-badge-${scan.disease_name?.toLowerCase().replace(' ', '-') || 'healthy'}`}>
                      {t(`diseases.${scan.disease_name?.toLowerCase().replace(' ', '_')}`) || scan.disease_name}
                    </span>
                  </div>
                  <div className="pd-scan-meta">
                    <span className="pd-confidence">
                      {scan.confidence !== null ? `${Math.round(scan.confidence * 100)}%` : t('common.unknown')}
                    </span>
                    <time dateTime={scan.created_at}>
                      {new Date(scan.created_at).toLocaleString()}
                    </time>
                  </div>
                </div>
                {scan.image_path && (
                  <img
                    src={`/uploads/${scan.image_path}`}
                    alt={`${scan.disease_name} - ${new Date(scan.created_at).toLocaleDateString()}`}
                    className="pd-scan-image"
                    loading="lazy"
                  />
                )}
                <div className="pd-scan-actions">
                  <button
                    className="pd-unassign"
                    onClick={() => handleUnassign(scan.id)}
                    aria-label={t('plantDetail.unassignScan')}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                    <span>{t('plantDetail.unassign')}</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}