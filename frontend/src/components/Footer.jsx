import React from 'react'

const Footer = () => {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="footer" role="contentinfo">
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <p>
          &copy; {currentYear} AgriSightAI - Empowering farmers with AI-powered crop disease detection
        </p>
        <p style={{ marginTop: '0.5rem', fontSize: '0.8125rem' }}>
          Built with React, FastAPI, TensorFlow & MobileNetV2
        </p>
      </div>
    </footer>
  )
}

export default Footer