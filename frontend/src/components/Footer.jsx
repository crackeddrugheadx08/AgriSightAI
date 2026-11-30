import React from 'react'
import { useLanguage } from '../context/LanguageContext'

const Footer = () => {
  const { t } = useLanguage()
  const currentYear = new Date().getFullYear()

  return (
    <footer className="footer" role="contentinfo">
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <p>
          &copy; {currentYear} AgriSightAI - {t('footer.empoweringFarmers')}
        </p>
        <p style={{ marginTop: '0.5rem', fontSize: '0.8125rem' }}>
          {t('footer.builtWith')}
        </p>
      </div>
    </footer>
  )
}

export default Footer