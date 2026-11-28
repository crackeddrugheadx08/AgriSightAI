import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { request, normalizeScan, imageUrl } from '../api'

const History = () => {
  const [scans, setScans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(null)

  useEffect(() => {
    fetchHistory()
  }, [])

  const fetchHistory = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await request('/history')
      const records = Array.isArray(data) ? data : data?.scans
      if (!Array.isArray(records)) throw new Error('Backend history must return an array or an object with a scans array.')
      setScans(records.map(normalizeScan))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id) => {
    setShowDeleteConfirm(id)
  }

  const confirmDelete = async (id) => {
    setDeletingId(id)
    try {
      await request(`/history/${encodeURIComponent(id)}`, { method: 'DELETE' })
      setScans(current => current.filter(scan => scan.id !== id))
    } catch (err) {
      setError(err.message)
    } finally {
      setDeletingId(null)
      setShowDeleteConfirm(null)
    }
  }

  const formatDate = (dateStr) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getDiseaseType = (diseaseName) => {
    if (diseaseName === 'Tomato Healthy') return 'healthy'
    if (diseaseName.includes('Early')) return 'early-blight'
    if (diseaseName.includes('Late')) return 'late-blight'
    return 'disease'
  }

  const getConfidenceClass = (confidence) => {
    if (confidence >= 90) return 'high'
    if (confidence >= 70) return 'medium'
    return 'low'
  }

  if (loading) {
    return (
      <div className="history-page">
        <div className="page-header">
          <h1 className="page-title">Scan History</h1>
          <p className="page-subtitle">View your previous disease detection scans</p>
        </div>
        <div className="loading-overlay">
          <div className="spinner" aria-hidden="true"></div>
          <p>Loading scan history...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="history-page">
        <div className="page-header">
          <h1 className="page-title">Scan History</h1>
        </div>
        <div className="alert alert-error">
          <ErrorIcon aria-hidden="true" />
          <span>Failed to load history: {error}</span>
        </div>
        <button className="btn btn-primary mt-3" onClick={fetchHistory}>
          <RefreshIcon aria-hidden="true" />
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="history-page">
      <div className="page-header">
        <div className="page-header-actions">
          <Link to="/detection" className="btn btn-primary">
            <CameraIcon aria-hidden="true" />
            New Scan
          </Link>
        </div>
        <h1 className="page-title">Scan History</h1>
        <p className="page-subtitle">
          {scans.length} scan{scans.length !== 1 ? 's' : ''} in your history
        </p>
      </div>

      {scans.length === 0 ? (
        <div className="card empty-state">
          <div className="card-body text-center">
            <HistoryLargeIcon className="empty-icon" aria-hidden="true" />
            <h2 className="mt-2">No Scans Yet</h2>
            <p className="mt-2" style={{ color: 'var(--text-medium)' }}>
              Start by scanning your first tomato leaf to detect diseases.
            </p>
            <Link to="/detection" className="btn btn-primary mt-3">
              <CameraIcon aria-hidden="true" />
              Start Detection
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-2 grid-3 history-grid">
            {scans.map(scan => {
              const diseaseType = getDiseaseType(scan.disease_name)
              const confidenceClass = getConfidenceClass(scan.confidence)
              const isHealthy = scan.disease_name === 'Tomato Healthy'

              return (
                <article key={scan.id} className={`card history-card ${diseaseType}`}>
                  <div className="history-card-image">
                    <img
                      src={imageUrl(scan)}
                      alt={`Tomato leaf - ${scan.disease_name}`}
                      className="history-card-img"
                      onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex' }}
                    />
                    <div className="history-card-placeholder" style={{ display: 'none' }}>
                      {isHealthy ? <LeafCheckIcon aria-hidden="true" /> : <LeafSpotIcon aria-hidden="true" />}
                    </div>
                    <span className={`history-card-badge ${diseaseType}`}>
                      {scan.demo_mode ? 'Demo' : isHealthy ? 'Healthy' : 'Disease'}
                    </span>
                  </div>

                  <div className="history-card-content">
                    <div className="history-card-header">
                      <h3 className="history-card-title">{scan.disease_name}</h3>
                      <span className={`confidence-tag ${confidenceClass}`}>
                        {scan.demo_mode ? 'No AI result' : `Model score: ${scan.confidence.toFixed(2)}%`}
                      </span>
                    </div>

                    <p className="history-card-date">
                      <CalendarIcon aria-hidden="true" />
                      {formatDate(scan.created_at)}
                    </p>

                    <div className="history-card-actions">
                      <Link
                        to={`/results/${scan.id}`}
                        className="btn btn-primary btn-sm"
                      >
                        <EyeIcon aria-hidden="true" />
                        View Details
                      </Link>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(scan.id)}
                        disabled={deletingId === scan.id}
                        aria-label={`Delete scan ${scan.id}`}
                      >
                        {deletingId === scan.id ? (
                          <span className="spinner spinner-sm" aria-hidden="true"></span>
                        ) : (
                          <TrashIcon aria-hidden="true" />
                        )}
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>

          {/* Delete Confirmation Modal */}
          {showDeleteConfirm && (
            <div className="modal-overlay" onClick={() => setShowDeleteConfirm(null)}>
              <div className="modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                  <h3>Delete Scan</h3>
                </div>
                <div className="modal-body">
                  <p>Are you sure you want to delete this scan? This action cannot be undone.</p>
                  <p>This will remove the scan record and the associated image.</p>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowDeleteConfirm(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => confirmDelete(showDeleteConfirm)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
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

const ErrorIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <circle cx="12" cy="12" r="10" />
    <line x1="15" y1="9" x2="9" y2="15" />
    <line x1="9" y1="9" x2="15" y2="15" />
  </svg>
)

const RefreshIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M23 4v6h-6" />
    <path d="M1 20v-6h6" />
    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
  </svg>
)

const CalendarIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
)

const EyeIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

const TrashIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
)

const LeafCheckIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 6.1 17 10.3 17 10.3" />
    <path d="M21.7 18a2.3 2.3 0 0 1-3 0 5 5 0 0 1 0-10 2.3 2.3 0 0 1 3 0 5 5 0 0 1 0 10Z" />
    <polyline points="20 6 23 10 17 18" />
  </svg>
)

const LeafSpotIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 6.1 17 10.3 17 10.3" />
    <path d="M21.7 18a2.3 2.3 0 0 1-3 0 5 5 0 0 1 0-10 2.3 2.3 0 0 1 3 0 5 5 0 0 1 0 10Z" />
    <circle cx="14" cy="12" r="2" fill="currentColor" />
    <circle cx="18" cy="15" r="1.5" fill="currentColor" />
    <circle cx="11" cy="16" r="1" fill="currentColor" />
  </svg>
)

const HistoryLargeIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"  aria-hidden="true" {...props}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
)

export default History