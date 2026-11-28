import React, { useState, useRef, useCallback, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { request, normalizeScan } from '../api'

const Detection = () => {
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  const dropZoneRef = useRef(null)

  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl) }, [previewUrl])

  // Validate file type
  const validateFile = (file) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png']
    const maxSize = 10 * 1024 * 1024 // 10MB

    if (!allowedTypes.includes(file.type)) {
      return 'Please select a JPG, JPEG, or PNG image file.'
    }

    if (file.size > maxSize) {
      return 'File size must be less than 10MB.'
    }

    return null
  }

  // Handle file selection
  const handleFileSelect = useCallback((file) => {
    const validationError = validateFile(file)
    if (validationError) {
      setError(validationError)
      return
    }

    setError(null)
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
  }, [])

  // Handle drag and drop
  const handleDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    const file = e.dataTransfer.files[0]
    if (file) {
      handleFileSelect(file)
    }
  }

  const handleFileInputChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      handleFileSelect(file)
    }
  }

  const removeFile = () => {
    setSelectedFile(null)
    setPreviewUrl(null)
    setError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // Analyze image
  const handleAnalyze = async () => {
    if (!selectedFile) {
      setError('Please select an image first.')
      return
    }

    setIsAnalyzing(true)
    setError(null)

    try {
      const formData = new FormData()
      formData.append('file', selectedFile)

      const data = normalizeScan(await request('/predict', { method: 'POST', body: formData }))
      if (data.demo_mode) throw new Error('The backend is in demo mode. Your image was not analyzed by the trained model. Check the backend model-loading error.')
      if (data.id == null) throw new Error('The model returned a prediction, but the backend did not return a saved scan ID. Ask the backend to return id from POST /predict.')
      navigate(`/results/${encodeURIComponent(data.id)}`, { state: { scan: data } })
    } catch (err) {
      setError(err.message || 'An error occurred during analysis. Please try again.')
    } finally {
      setIsAnalyzing(false)
    }
  }

  return (
    <div className="detection-page">
      <div className="page-header">
        <h1 className="page-title">Analyze a tomato leaf</h1>
        <p className="page-subtitle">Choose a clear photo. Review a prediction across three trained categories.</p>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <ErrorIcon aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-2 detection-grid">
        {/* Upload Section */}
        <section className="card upload-section" aria-labelledby="upload-title">
          <div className="card-header">
            <h2 id="upload-title" className="card-title">Upload Leaf Image</h2>
          </div>
          <div className="card-body">
            {/* Drop Zone */}
            <div
              ref={dropZoneRef}
              className={`drop-zone ${isDragging ? 'dragging' : ''} ${selectedFile ? 'has-file' : ''}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              aria-label="Drop zone for image upload"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  fileInputRef.current?.click()
                }
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png"
                onChange={handleFileInputChange}
                className="sr-only"
                id="file-input"
                aria-label="Choose image file"
              />

              {!selectedFile ? (
                <div className="drop-zone-content">
                  <UploadCloudIcon aria-hidden="true" />
                  <p className="drop-zone-text">Drag & drop a tomato leaf image here, or click to browse</p>
                  <p className="drop-zone-hint">Supports JPG, JPEG, PNG (max 10MB)</p>
                </div>
              ) : (
                <div className="drop-zone-preview">
                  <img src={previewUrl} alt="Selected tomato leaf" />
                  <button
                    type="button"
                    className="btn btn-danger remove-btn"
                    onClick={(e) => {
                      e.stopPropagation()
                      removeFile()
                    }}
                    aria-label="Remove selected image"
                  >
                    <XIcon aria-hidden="true" />
                    Remove
                  </button>
                </div>
              )}
            </div>

            {/* File info */}
            {selectedFile && (
              <div className="file-info">
                <FileIcon aria-hidden="true" />
                <div className="file-details">
                  <span className="file-name">{selectedFile.name}</span>
                  <span className="file-size">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</span>
                </div>
              </div>
            )}

            {/* Analyze Button */}
            <button
              type="button"
              className="btn btn-primary btn-full analyze-btn"
              onClick={handleAnalyze}
              disabled={!selectedFile || isAnalyzing}
              aria-busy={isAnalyzing}
            >
              {isAnalyzing ? (
                <>
                  <span className="spinner spinner-sm" aria-hidden="true"></span>
                  Analyzing...
                </>
              ) : (
                <>
                  <SearchIcon aria-hidden="true" />
                  Analyze Crop
                </>
              )}
            </button>

            {/* Demo notice */}
            <div className="demo-notice">
              <InfoIcon aria-hidden="true" />
              <span>
                Analysis requires the trained model to be loaded in the backend.
              </span>
            </div>
          </div>
        </section>

        {/* Preview / Instructions Section */}
        <section className="card preview-section" aria-labelledby="preview-title">
          <div className="card-header">
            <h2 id="preview-title" className="card-title">Image Preview & Guidelines</h2>
          </div>
          <div className="card-body">
            {selectedFile && previewUrl ? (
              <div className="preview-container">
                <img src={previewUrl} alt="Tomato leaf preview" className="preview-image" />
                <p className="preview-caption">Selected image ready for analysis</p>
              </div>
            ) : (
              <div className="guidelines">
                <h3 className="guidelines-title">Tips for Best Results</h3>
                <ul className="guidelines-list">
                  <li>
                    <CheckIcon aria-hidden="true" />
                    <span>Use a clear, well-lit photo of a single tomato leaf</span>
                  </li>
                  <li>
                    <CheckIcon aria-hidden="true" />
                    <span>Place leaf on a plain background (white paper works well)</span>
                  </li>
                  <li>
                    <CheckIcon aria-hidden="true" />
                    <span>Capture the entire leaf including edges</span>
                  </li>
                  <li>
                    <CheckIcon aria-hidden="true" />
                    <span>Avoid shadows, glare, or blurry images</span>
                  </li>
                  <li>
                    <CheckIcon aria-hidden="true" />
                    <span>Hold camera parallel to the leaf surface</span>
                  </li>
                </ul>
              </div>
            )}

            {/* Supported diseases info */}
            <div className="supported-diseases">
              <h3 className="guidelines-title">Model categories</h3>
              <div className="disease-tags">
                <span className="disease-tag healthy">
                  <LeafCheckIcon aria-hidden="true" /> Healthy
                </span>
                <span className="disease-tag early-blight">
                  <LeafSpotIcon aria-hidden="true" /> Early Blight
                </span>
                <span className="disease-tag late-blight">
                  <LeafSpotIcon aria-hidden="true" /> Late Blight
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

// Icons
const UploadCloudIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
)

const XIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

const FileIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
  </svg>
)

const SearchIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
)

const ErrorIcon = (props) => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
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

export default Detection