import React, { useState, useEffect } from 'react'
import { request } from '../api'
import { Link } from 'react-router-dom'

const Dashboard = () => {
  const [status, setStatus] = useState('Checking model status…')
  useEffect(() => {
    let active = true
    request('/').then(data => {
      if (active) setStatus(data?.demo_mode === false ? 'Backend reports trained model loaded — ready to scan' : 'Demo mode — trained model is not loaded')
    }).catch(() => { if (active) setStatus('Backend unavailable — start FastAPI on port 8000') })
    return () => { active = false }
  }, [])
  const features = [
    {
      icon: CameraIcon,
      title: 'AI Disease Detection',
      description: 'Upload tomato leaf photos and get instant AI-powered disease identification with confidence scores.',
      link: '/detection',
      linkText: 'Start Detection'
    },
    {
      icon: InfoIcon,
      title: 'Detailed Analysis',
      description: 'View comprehensive disease information including symptoms, causes, treatments, and prevention tips.',
      link: '/detection',
      linkText: 'Learn More'
    },
    {
      icon: HistoryIcon,
      title: 'Scan History',
      description: 'Track all your previous scans with images, results, and timestamps for future reference.',
      link: '/history',
      linkText: 'View History'
    }
  ]

  return (
    <div className="dashboard">
      {/* Hero Section */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-content">
          <h1 id="hero-title" className="hero-title">Healthy Crops, Better Harvests</h1>
          <p className="hero-subtitle">
            AgriSightAI uses advanced AI to detect tomato leaf diseases instantly.
            Upload a photo and get expert treatment recommendations in seconds.
          </p>
          <div className="hero-actions">
            <Link to="/detection" className="btn btn-primary btn-lg">
              <CameraIcon aria-hidden="true" />
              Start Detection
            </Link>
            <Link to="/history" className="btn btn-secondary btn-lg">
              <HistoryIcon aria-hidden="true" />
              View History
            </Link>
          </div>
          <div className="hero-demo-notice">
            <InfoIcon aria-hidden="true" />
            <span>{status}</span>
          </div>
        </div>
        <div className="hero-image" aria-hidden="true">
          <div className="hero-illustration">
            <LeafLargeIcon />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="features-section" aria-labelledby="features-title">
        <h2 id="features-title" className="section-title">Key Features</h2>
        <div className="grid grid-3 features-grid">
          {features.map((feature, index) => (
            <article key={index} className="card feature-card">
              <div className="feature-icon">
                <feature.icon aria-hidden="true" />
              </div>
              <div className="feature-content">
                <h3 className="feature-title">{feature.title}</h3>
                <p className="feature-description">{feature.description}</p>
                <Link to={feature.link} className="btn btn-outline feature-link">
                  {feature.linkText}
                  <ArrowRightIcon aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* How it Works Section */}
      <section className="how-it-works" aria-labelledby="how-title">
        <h2 id="how-title" className="section-title">How It Works</h2>
        <div className="grid grid-3 steps-grid">
          <div className="step">
            <div className="step-number">1</div>
            <div className="step-icon">
              <UploadIcon aria-hidden="true" />
            </div>
            <h3 className="step-title">Upload Photo</h3>
            <p className="step-description">Take or upload a clear photo of a tomato leaf</p>
          </div>
          <div className="step">
            <div className="step-number">2</div>
            <div className="step-icon">
              <BrainIcon aria-hidden="true" />
            </div>
            <h3 className="step-title">AI Analysis</h3>
            <p className="step-description">Our MobileNetV2 model identifies diseases instantly</p>
          </div>
          <div className="step">
            <div className="step-number">3</div>
            <div className="step-icon">
              <CheckCircleIcon aria-hidden="true" />
            </div>
            <h3 className="step-title">Get Results</h3>
            <p className="step-description">Receive diagnosis, treatment & prevention tips</p>
          </div>
        </div>
      </section>

      {/* Supported Diseases */}
      <section className="diseases-section" aria-labelledby="diseases-title">
        <h2 id="diseases-title" className="section-title">Detectable Diseases</h2>
        <div className="grid grid-3 diseases-grid">
          <div className="card disease-card healthy">
            <div className="disease-icon">
              <LeafCheckIcon aria-hidden="true" />
            </div>
            <h3 className="disease-name">Healthy</h3>
            <p className="disease-description">No disease detected - your tomato plant is healthy!</p>
          </div>
          <div className="card disease-card early-blight">
            <div className="disease-icon">
              <LeafSpotIcon aria-hidden="true" />
            </div>
            <h3 className="disease-name">Early Blight</h3>
            <p className="disease-description">Fungal disease with concentric rings on leaves</p>
          </div>
          <div className="card disease-card late-blight">
            <div className="disease-icon">
              <LeafSpotIcon aria-hidden="true" />
            </div>
            <h3 className="disease-name">Late Blight</h3>
            <p className="disease-description">Severe fungal infection causing dark lesions</p>
          </div>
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

const InfoIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="16" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12.01" y2="8" />
  </svg>
)

const HistoryIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
)

const LeafIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 6.1 17 10.3 17 10.3" />
    <path d="M21.7 18a2.3 2.3 0 0 1-3 0 5 5 0 0 1 0-10 2.3 2.3 0 0 1 3 0 5 5 0 0 1 0 10Z" />
  </svg>
)

const ArrowRightIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
)

const LeafLargeIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" fill="none" stroke="#8BCB77" strokeWidth="2" aria-hidden="true" {...props}>
    <path d="M100 10C150 10 170 50 170 50C190 70 180 120 150 150C120 180 80 170 50 150C20 120 10 70 30 50C50 30 100 10 100 10Z" fill="#F0FDF4" />
    <path d="M100 10L100 150" stroke="#8BCB77" strokeWidth="1.5" />
    <path d="M100 50L140 100" stroke="#8BCB77" strokeWidth="1" opacity="0.5" />
    <path d="M100 50L60 100" stroke="#8BCB77" strokeWidth="1" opacity="0.5" />
    <path d="M100 100L130 140" stroke="#8BCB77" strokeWidth="1" opacity="0.5" />
    <path d="M100 100L70 140" stroke="#8BCB77" strokeWidth="1" opacity="0.5" />
  </svg>
)

const UploadIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
)

const BrainIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M12 5a3 3 0 1 0-3 3c0 1.5 1 2.5 2 3s3 2 3 3 3-1 3-3c0-1.5-1-2.5-2-3a3 3 0 0 0-3-3z" />
    <path d="M9 17c0 2.5 2 4 4 4s4-1.5 4-4" />
    <line x1="9" y1="9" x2="9.01" y2="9" />
    <line x1="15" y1="9" x2="15.01" y2="9" />
  </svg>
)

const CheckCircleIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
    <polyline points="22 4 12 14.01 9 11.01" />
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

export default Dashboard