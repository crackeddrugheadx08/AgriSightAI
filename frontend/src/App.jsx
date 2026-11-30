import React from 'react'
import { Routes, Route, Link, useLocation } from 'react-router-dom'
import './App.css'

// Pages
import Dashboard from './pages/Dashboard'
import Detection from './pages/Detection'
import Results from './pages/Results'
import History from './pages/History'
import MyPlants from './pages/MyPlants'
import PlantDetail from './pages/PlantDetail'

// Components
import Navbar from './components/Navbar'
import Footer from './components/Footer'

// Language Context
import { LanguageProvider } from './context/LanguageContext'

function App() {
  const location = useLocation()

  return (
    <LanguageProvider>
      <div className="app">
        <Navbar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/detection" element={<Detection />} />
            <Route path="/results/:scanId" element={<Results />} />
            <Route path="/history" element={<History />} />
            <Route path="/my-plants" element={<MyPlants />} />
            <Route path="/my-plants/:plantId" element={<PlantDetail />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </LanguageProvider>
  )
}

export default App