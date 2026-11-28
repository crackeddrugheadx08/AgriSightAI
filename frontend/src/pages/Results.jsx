import React, { useState, useEffect } from 'react'
import { useParams, Link, useLocation } from 'react-router-dom'
import { request, normalizeScan, imageUrl } from '../api'

const Results = () => {
  const { scanId } = useParams()
  const location = useLocation()
  const [scan, setScan] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Disease information database
  const diseaseInfo = {
    'Tomato Healthy': {
      description: 'The model predicts a healthy tomato leaf. This does not rule out other diseases or problems.',
      symptoms: ['Green, vibrant leaves', 'No spots or lesions', 'Normal leaf texture', 'Healthy growth pattern'],
      causes: ['Proper watering and drainage', 'Adequate sunlight', 'Good air circulation', 'Balanced nutrition', 'Disease-free seeds/seedlings'],
      treatment: 'Continue routine care and monitor the plant. A healthy prediction does not rule out disease or other problems.',
      prevention: [
        'Water at the base of plants, avoiding wet leaves',
        'Provide 6-8 hours of direct sunlight daily',
        'Space plants properly for air circulation',
        'Use mulch to prevent soil splash',
        'Rotate crops yearly',
        'Remove plant debris after harvest',
        'Monitor regularly for early signs of disease'
      ],
      type: 'healthy'
    },
    'Tomato Early Blight': {
      description: 'Early blight is a common fungal disease caused by Alternaria solani. It typically affects older leaves first, creating distinctive concentric ring patterns.',
      symptoms: [
        'Dark brown spots with concentric rings (target-like appearance)',
        'Yellowing around spots',
        'Leaves may turn yellow and drop',
        'Spots may appear on stems and fruit',
        'Usually starts on lower/older leaves'
      ],
      causes: [
        'Warm, humid weather (75-85°F / 24-29°C)',
        'Extended leaf wetness from rain or irrigation',
        'Poor air circulation',
        'Overhead watering',
        'Infected plant debris in soil',
        'Contaminated seeds or transplants'
      ],
      treatment: [
        'Remove and destroy infected leaves immediately',
        'Apply copper-based fungicide or chlorothalonil',
        'Use neem oil as organic alternative',
        'Improve air circulation around plants',
        'Water at soil level, not on leaves',
        'Apply mulch to prevent soil splash'
      ],
      prevention: [
        'Rotate crops (avoid planting tomatoes in same spot for 3+ years)',
        'Use disease-resistant tomato varieties',
        'Space plants 24-36 inches apart',
        'Stake or cage plants to improve airflow',
        'Water early in the day so leaves dry quickly',
        'Remove plant debris at end of season',
        'Avoid working with wet plants'
      ],
      type: 'disease'
    },
    'Tomato Late Blight': {
      description: 'Late blight is a devastating disease caused by Phytophthora infestans (a water mold). It spreads rapidly in cool, wet conditions and can destroy entire crops within days.',
      symptoms: [
        'Large, dark brown/black lesions on leaves',
        'White fuzzy growth on underside of leaves (in humid conditions)',
        'Rapid leaf death and plant collapse',
        'Dark, firm lesions on fruit',
        'Stems develop dark brown lesions',
        'Entire plant can die within 7-10 days'
      ],
      causes: [
        'Cool, wet weather (60-70°F / 15-21°C with high humidity)',
        'Rain, fog, or heavy dew',
        'Infected potato/tomato plants nearby',
        'Contaminated seeds or transplants',
        'Volunteer potato plants',
        'Wind-borne spores traveling long distances'
      ],
      treatment: [
        'IMMEDIATELY remove and destroy severely infected plants',
        'Apply fungicides with chlorothalonil, mancozeb, or copper',
        'Organic: copper-based fungicides (limited effectiveness)',
        'Do not compost infected plants - bag and dispose',
        'Disinfect tools after handling infected plants'
      ],
      prevention: [
        'Plant resistant varieties (e.g., "Defiant", "Mountain Magic", "Plum Regal")',
        'Avoid overhead irrigation completely',
        'Ensure excellent air circulation',
        'Remove volunteer potato/tomato plants',
        'Monitor weather - act fast during cool, wet periods',
        'Apply preventive fungicides before symptoms appear',
        'Do not save seeds from infected plants'
      ],
      type: 'disease'
    }
  }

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
          <p>Loading results...</p>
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
            <h2 className="mt-2">Scan Not Found</h2>
            <p className="mt-2" style={{ color: 'var(--text-medium)' }}>
              {error || 'The scan could not be loaded.'}
            </p>
            <Link to="/detection" className="btn btn-primary mt-3">
              <CameraIcon aria-hidden="true" />
              New Scan
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const info = !scan.demo_mode && diseaseInfo[scan.disease_name] || {
    description: 'No verified disease analysis is available for this record.',
    symptoms: [], causes: [], treatment: 'No treatment recommendation is available.', prevention: [], type: 'unknown'
  }
  const isHealthy = scan.disease_name === 'Tomato Healthy'
  const confidence = scan.confidence

  // Format date
  const formatDate = (dateStr) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('en-US', {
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
            New Scan
          </Link>
          <Link to="/history" className="btn btn-outline">
            <HistoryIcon aria-hidden="true" />
            History
          </Link>
        </div>
        <h1 className="page-title">Analysis Results</h1>
        <p className="page-subtitle">Scanned on {formatDate(scan.created_at)}</p>
      </div>

      {scan.demo_mode && (
        <div className="alert alert-warning mb-3">
          <InfoIcon aria-hidden="true" />
          <strong>Demo Mode:</strong> No AI diagnosis was made for this record.
        </div>
      )}

      <div className="grid grid-2 results-grid">
        {/* Image & Prediction Card */}
        <section className="card result-card" aria-labelledby="result-title">
          <div className="card-header">
            <h2 id="result-title" className="card-title">Detection Result</h2>
          </div>
          <div className="card-body">
            {/* Uploaded Image */}
            <div className="result-image-container">
              <img
                src={imageUrl(scan)}
                alt={`Tomato leaf - ${scan.disease_name}`}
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
                <span className="badge-label">{scan.demo_mode ? 'Demo record' : isHealthy ? 'Predicted Healthy' : 'Predicted Disease'}</span>
                <span className="badge-name">{scan.disease_name}</span>
              </div>
            </div>

            {/* Confidence Meter */}
            <div className="confidence-section">
              <div className="confidence-header">
                <span className="confidence-label">Model confidence</span>
                <span className="confidence-value">{scan.demo_mode ? 'Not available' : `${confidence.toFixed(2)}%`}</span>
              </div>
              <div className="confidence-bar-container">
                <div
                  className="confidence-bar-fill"
                  style={{ width: `${confidence}%` }}
                  role="progressbar"
                  aria-valuenow={confidence}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Confidence: ${confidence}%`}
                ></div>
              </div>
              <div className="confidence-indicator">
                <span className={confidence >= 90 ? 'high' : confidence >= 70 ? 'medium' : 'low'}>
                  Model score, not a guarantee of correctness. Confirm concerns before treatment.
                </span>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="result-actions">
              <button className="btn btn-secondary" onClick={() => window.print()}>
                <PrinterIcon aria-hidden="true" />
                Print Report
              </button>
              <Link to="/detection" className="btn btn-primary">
                <CameraIcon aria-hidden="true" />
                Scan Another
              </Link>
            </div>
          </div>
        </section>

        {/* Disease Details Card */}
        <section className="card details-card" aria-labelledby="details-title">
          <div className="card-header">
            <h2 id="details-title" className="card-title">
              {isHealthy ? 'Plant Health Assessment' : 'Disease Information'}
            </h2>
          </div>
          <div className="card-body">
            {/* Description */}
            <div className="detail-section">
              <h3 className="detail-title">
                <InfoIcon aria-hidden="true" />
                Description
              </h3>
              <p className="detail-text">{info.description}</p>
            </div>

            {/* Symptoms */}
            <div className="detail-section">
              <h3 className="detail-title">
                <SymptomsIcon aria-hidden="true" />
                {isHealthy ? 'Typical healthy appearance' : 'Common symptoms'}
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
                {isHealthy ? 'General growing conditions' : 'Possible causes'}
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
                  <> <MaintenanceIcon aria-hidden="true" /> Crop Maintenance </>
                ) : (
                  <> <TreatmentIcon aria-hidden="true" /> Recommended Treatment </>
                )}
              </h3>
              {isHealthy ? (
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
                Prevention Tips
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
            <div>
              <strong>Important Disclaimer:</strong> This AI tool provides preliminary analysis only.
              For accurate diagnosis and treatment planning, consult with a local agricultural extension
              officer, plant pathologist, or certified crop advisor. Disease management should follow
              integrated pest management (IPM) principles and local regulations.
            </div>
          </div>
        </div>
      </div>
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

export default Results