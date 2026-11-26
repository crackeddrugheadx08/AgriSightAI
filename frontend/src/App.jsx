import React from 'react'
import { Routes, Route, Link, useLocation } from 'react-router-dom'
import './App.css'

// Pages
import Dashboard from './pages/Dashboard'
import Detection from './pages/Detection'
import Results from './pages/Results'
import History from './pages/History'

// Components
import Navbar from './components/Navbar'
import Footer from './components/Footer'

function App() {
  const location = useLocation()

  return (
    <div className="app">
      <Navbar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/detection" element={<Detection />} />
          <Route path="/results/:scanId" element={<Results />} />
          <Route path="/history" element={<History />} />
        </Routes>
      </main>
      <Footer />
    </div>
  )
}

export default App