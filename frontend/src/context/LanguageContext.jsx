import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import translations from './translations.json'

// Hindi/Kannada wording is a draft for review by fluent speakers.
const LanguageContext = createContext(null)
const supported = ['en', 'kn', 'hi']
const validLanguage = lang => supported.includes(lang) ? lang : 'en'
const lookup = (object, path) => path.split('.').reduce((value, key) => value?.[key], object)
const diseaseKeys = {
  'Tomato Healthy': 'healthy',
  'Tomato Early Blight': 'earlyBlight',
  'Tomato Late Blight': 'lateBlight',
}

export const useLanguage = () => {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useLanguage must be used within a LanguageProvider')
  return context
}

export const LanguageProvider = ({ children }) => {
  const [language, setLanguageState] = useState(() => {
    try {
      return validLanguage(window.localStorage.getItem('agrisightai-language'))
    } catch {
      return 'en'
    }
  })
  const setLanguage = useCallback(lang => setLanguageState(validLanguage(lang)), [])
  useEffect(() => {
    document.documentElement.lang = language
    try { window.localStorage.setItem('agrisightai-language', language) } catch { /* Storage is optional. */ }
  }, [language])

  const t = useCallback((key, params = {}) => {
    const result = lookup(translations[language], key) ?? lookup(translations.en, key)
    if (typeof result === 'string') {
      return result.replace(/\{(\w+)\}/g, (match, name) => params[name] == null ? match : String(params[name]))
    }
    return result ?? translations[language].common.error
  }, [language])

  const getDiseaseDisplayName = useCallback(name =>
    translations[language].diseaseNames[name] ?? translations.en.diseaseNames[name] ?? name,
  [language])

  const getDiseaseInfo = useCallback(name => {
    const key = diseaseKeys[name]
    if (!key) return null
    const english = translations.en.diseaseDetails[key]
    const local = translations[language].diseaseDetails?.[key] ?? {}
    return {
      ...english,
      ...Object.fromEntries(Object.entries(local).filter(([, value]) => value != null)),
      type: key === 'healthy' ? 'healthy' : 'disease',
    }
  }, [language])

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, getDiseaseDisplayName, getDiseaseInfo,
      availableLanguages: [
        { code: 'en', name: 'English', nativeName: 'English' },
        { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
        { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
      ],
    }}>
      {children}
    </LanguageContext.Provider>
  )
}
