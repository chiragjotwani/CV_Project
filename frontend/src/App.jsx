import React, { useState, useEffect, useRef } from 'react';
import './App.css';

function App() {
  const [activeSection, setActiveSection] = useState('detect');
  const [history, setHistory] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewSrc, setPreviewSrc] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [resultEntry, setResultEntry] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [toasts, setToasts] = useState([]);
  const fileInputRef = useRef(null);

  useEffect(() => { fetchHistory(); }, []);

  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/history');
      const data = await res.json();
      setHistory(data.history || []);
    } catch (e) { console.error('Failed to load history', e); }
  };

  const showToast = (title, message, type = 'info') => {
    const id = Date.now().toString() + Math.random().toString();
    setToasts(prev => [{ id, title, message, type }, ...prev]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  };

  const handleFileSelect = (file) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/bmp'];
    if (!allowed.includes(file.type)) {
      showToast('Invalid File', 'Please upload PNG, JPG, JPEG, WebP, or BMP.', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('File Too Large', 'Maximum file size is 10MB.', 'error');
      return;
    }
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = (e) => { setPreviewSrc(e.target.result); setResultEntry(null); };
    reader.readAsDataURL(file);
  };

  const onDragOver = (e) => { e.preventDefault(); setIsDragOver(true); };
  const onDragLeave = (e) => { e.preventDefault(); setIsDragOver(false); };
  const onDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFileSelect(e.dataTransfer.files[0]);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) { showToast('No Image', 'Please select an image first.', 'warning'); return; }
    setIsAnalyzing(true);
    const formData = new FormData();
    formData.append('image', selectedFile);
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (data.success) {
        setResultEntry(data.entry);
        setPreviewSrc('/uploads/' + data.entry.filename);
        setSelectedFile(null);
        showToast('Analysis Complete', 'Detected: ' + data.entry.prediction.disease, 'success');
        fetchHistory();
      } else {
        showToast('Error', data.error || 'Analysis failed', 'error');
      }
    } catch (e) {
      showToast('Network Error', 'Could not connect to the server.', 'error');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const resetUpload = () => {
    setSelectedFile(null);
    setPreviewSrc('');
    setResultEntry(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClearHistory = async () => {
    if (!window.confirm('Clear all history and uploaded images?')) return;
    try {
      const res = await fetch('/api/history/clear', { method: 'DELETE' });
      const data = await res.json();
      if (data.success) { showToast('Cleared', 'All history has been cleared', 'info'); fetchHistory(); }
    } catch (e) { showToast('Error', 'Failed to clear history', 'error'); }
  };

  const handleDeleteEntry = async (id, e) => {
    e.stopPropagation();
    try {
      const res = await fetch('/api/history/' + id, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) { showToast('Deleted', 'Entry removed from history', 'info'); fetchHistory(); }
    } catch (err) { showToast('Error', 'Network error', 'error'); }
  };

  const handleReanalyzeEntry = async (id, e) => {
    e.stopPropagation();
    setIsAnalyzing(true);
    try {
      const res = await fetch('/api/reanalyze/' + id, { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        showToast('Re-analyzed', 'Updated: ' + data.entry.prediction.disease, 'success');
        fetchHistory();
        if (resultEntry && resultEntry.id === id) setResultEntry(data.entry);
      }
    } catch (err) { showToast('Error', 'Network error during re-analysis', 'error'); }
    finally { setIsAnalyzing(false); }
  };

  const viewHistoryEntry = (entry) => {
    setActiveSection('detect');
    setSelectedFile(null);
    setPreviewSrc('/uploads/' + entry.filename);
    setResultEntry(entry);
  };

  const formatTime = (isoString) => {
    if (!isoString) return '';
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffMs = now - date;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return diffMins + 'm ago';
      if (diffHours < 24) return diffHours + 'h ago';
      if (diffDays < 7) return diffDays + 'd ago';
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch { return ''; }
  };

  const hexToRgba = (hex, alpha) => {
    if (!hex || !hex.startsWith('#')) return 'rgba(52, 211, 153, ' + alpha + ')';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
  };

  const ResultCard = ({ entry }) => {
    const pred = entry.prediction;
    const bgColor = pred.color || '#34d399';
    const resultBg = hexToRgba(bgColor, 0.1);
    const resultBorder = hexToRgba(bgColor, 0.25);
    let sevTag = 'Unknown';
    if (pred.severity === 'none') sevTag = 'Healthy';
    else if (pred.severity === 'critical') sevTag = 'Critical';
    else if (pred.severity === 'high') sevTag = 'High Severity';
    else if (pred.severity === 'moderate') sevTag = 'Moderate';

    return (
      <div className="result-card glass-card">
        <div className="result-header">
          <h3>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
            </svg>
            Analysis Results
          </h3>
          {pred.is_demo && <span className="demo-badge">DEMO MODE</span>}
        </div>
        <div className="result-main">
          <div style={{ background: resultBg, border: '1px solid ' + resultBorder, borderRadius: '12px', padding: '1.5rem' }}>
            <div className="result-icon">{pred.icon || '🔍'}</div>
            <div className="result-plant">{pred.plant || 'Unknown'}</div>
            <div className="result-disease" style={{ color: bgColor }}>{pred.disease || pred.predicted_class}</div>
            <div className="result-description">{pred.description || ''}</div>
            <div className="confidence-bar-wrap">
              <div className="confidence-label">
                <span>Confidence</span>
                <span>{pred.confidence}%</span>
              </div>
              <div className="confidence-bar">
                <div className="confidence-bar-fill" style={{ width: pred.confidence + '%', background: 'linear-gradient(90deg, ' + bgColor + ', ' + bgColor + 'cc)' }}></div>
              </div>
            </div>
            <div className={'severity-tag severity-' + (pred.severity || 'unknown')} style={{ marginTop: '0.75rem' }}>
              ● {sevTag}
            </div>
          </div>
        </div>
        {pred.top_predictions && pred.top_predictions.length > 0 && (
          <div className="result-predictions">
            <h4>Top Predictions</h4>
            <div className="predictions-list">
              {pred.top_predictions.map((p, i) => (
                <div className="prediction-item" key={i}>
                  <div className="prediction-rank">#{i + 1}</div>
                  <div className="prediction-info">
                    <div className="prediction-name">{p.icon || '🔍'} {p.disease || p.class}</div>
                    <div className="prediction-plant-label">{p.plant || ''}</div>
                  </div>
                  <div className="prediction-conf">{p.confidence}%</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <div className="bg-animation">
        <div className="bg-gradient"></div>
        <div className="bg-grid"></div>
        <div className="floating-leaf leaf-1">🍃</div>
        <div className="floating-leaf leaf-2">🌿</div>
        <div className="floating-leaf leaf-3">🍂</div>
        <div className="floating-leaf leaf-4">🌱</div>
      </div>

      <header id="app-header">
        <div className="header-content">
          <div className="logo" onClick={() => setActiveSection('detect')}>
            <div className="logo-icon">
              <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M20 4C20 4 8 12 8 24C8 30.627 13.373 36 20 36C26.627 36 32 30.627 32 24C32 12 20 4 20 4Z" fill="url(#leaf-grad)" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5"/>
                <path d="M20 10V30M14 18C14 18 17 22 20 22C23 22 26 18 26 18" stroke="rgba(255,255,255,0.6)" strokeWidth="1.5" strokeLinecap="round"/>
                <defs>
                  <linearGradient id="leaf-grad" x1="8" y1="4" x2="32" y2="36">
                    <stop stopColor="#34d399"/>
                    <stop offset="1" stopColor="#059669"/>
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div className="logo-text">
              <h1>LeafGuard <span className="accent">AI</span></h1>
              <p className="tagline">Plant Disease Detection</p>
            </div>
          </div>
          <nav className="header-nav">
            <button className={'nav-btn ' + (activeSection === 'detect' ? 'active' : '')} onClick={() => setActiveSection('detect')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
              Detect
            </button>
            <button className={'nav-btn ' + (activeSection === 'history' ? 'active' : '')} onClick={() => setActiveSection('history')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              History
              {history.length > 0 && <span className="history-badge">{history.length}</span>}
            </button>
          </nav>
        </div>
      </header>

      <main id="app-main">
        {/* DETECT SECTION */}
        <section className={'section ' + (activeSection === 'detect' ? 'active' : '')}>
          <div className="container">

            {/* Upload Card */}
            {!selectedFile && !resultEntry && (
              <div className="upload-card glass-card">
                <div
                  className={'upload-zone ' + (isDragOver ? 'dragover' : '')}
                  onClick={() => fileInputRef.current && fileInputRef.current.click()}
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  onDrop={onDrop}
                >
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".png,.jpg,.jpeg,.webp,.bmp"
                    style={{ display: 'none' }}
                    onChange={e => e.target.files && handleFileSelect(e.target.files[0])}
                  />
                  <div className="upload-icon">
                    <svg viewBox="0 0 80 80" fill="none">
                      <rect x="10" y="25" width="60" height="45" rx="8" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" opacity="0.4"/>
                      <path d="M40 15V50M28 27L40 15L52 27" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                      <circle cx="28" cy="42" r="4" stroke="currentColor" strokeWidth="1.5" opacity="0.4"/>
                      <path d="M18 58L30 46L42 54L52 44L62 54" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.4"/>
                    </svg>
                  </div>
                  <h2 className="upload-title">Upload a Leaf Image</h2>
                  <p className="upload-subtitle">Drag &amp; drop or click to browse</p>
                  <p className="upload-hint">Supports PNG, JPG, JPEG, WebP, BMP</p>
                  <button className="btn btn-primary upload-btn" onClick={e => { e.stopPropagation(); fileInputRef.current && fileInputRef.current.click(); }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                    Choose Image
                  </button>
                </div>
              </div>
            )}

            {/* Preview + Results */}
            {(selectedFile || resultEntry) && (
              <div className="results-area" style={{ display: 'grid' }}>
                <div className="preview-card glass-card">
                  <div className="preview-header">
                    <h3>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                      Image Preview
                    </h3>
                    <button className="btn btn-ghost btn-sm" onClick={resetUpload}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
                      New Upload
                    </button>
                  </div>
                  <div className="preview-image-wrap">
                    <img src={previewSrc} alt="Uploaded leaf image preview" />
                  </div>
                  <div className="preview-info">
                    <span className="file-name">{selectedFile ? selectedFile.name : (resultEntry && resultEntry.original_name) || 'Analysis Entry'}</span>
                  </div>
                  {!resultEntry && (
                    <button className="btn btn-primary btn-analyze" onClick={handleAnalyze}>
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
                      Analyze Leaf
                    </button>
                  )}
                </div>

                {resultEntry && <ResultCard entry={resultEntry} />}
              </div>
            )}

            {/* Info Section */}
            {!selectedFile && !resultEntry && (
              <div className="info-section">
                <h3 className="info-title">Supported Plants &amp; Diseases</h3>
                <div className="plant-grid">
                  {[['🍎','Apple'],['🫐','Blueberry'],['🍒','Cherry'],['🌽','Corn'],['🍇','Grape'],['🍊','Orange'],['🍑','Peach'],['🫑','Pepper'],['🥔','Potato'],['🫐','Raspberry'],['🫘','Soybean'],['🎃','Squash'],['🍓','Strawberry'],['🍅','Tomato']].map(([icon, name]) => (
                    <div className="plant-chip" key={name}><span className="plant-icon">{icon}</span> {name}</div>
                  ))}
                </div>
                <p className="info-stat">Detects <strong>39 classes</strong> across <strong>14 plant species</strong> with up to <strong>90%+ accuracy</strong></p>
              </div>
            )}
          </div>
        </section>

        {/* HISTORY SECTION */}
        <section className={'section ' + (activeSection === 'history' ? 'active' : '')}>
          <div className="container">
            <div className="history-header">
              <h2>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                Analysis History
              </h2>
              {history.length > 0 && (
                <button className="btn btn-danger btn-sm" onClick={handleClearHistory}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  Clear All
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="history-empty">
                <div className="empty-icon">📋</div>
                <h3>No analyses yet</h3>
                <p>Upload a leaf image to get started with disease detection</p>
                <button className="btn btn-primary" onClick={() => setActiveSection('detect')}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
                  Start Detecting
                </button>
              </div>
            ) : (
              <div className="history-grid" style={{ display: 'grid' }}>
                {history.map(entry => {
                  const pred = entry.prediction || {};
                  return (
                    <div className="history-item" key={entry.id} onClick={() => viewHistoryEntry(entry)}>
                      <div className="history-item-image">
                        <img src={'/uploads/' + entry.filename} alt={pred.disease || 'Leaf'} loading="lazy" />
                      </div>
                      <div className="history-item-content">
                        <div className="history-item-result">
                          <div className="history-item-icon">{pred.icon || '🔍'}</div>
                          <div className="history-item-details">
                            <div className="history-item-disease">{pred.disease || 'Unknown'}</div>
                            <div className="history-item-plant">{pred.plant || ''}</div>
                          </div>
                        </div>
                        <div className="history-item-footer">
                          <div>
                            <div className="history-item-conf">{pred.confidence || 0}%</div>
                            <div className="history-item-time">{formatTime(entry.timestamp)}</div>
                          </div>
                          <div className="history-item-actions">
                            <button className="history-action-btn reanalyze" title="Re-analyze" onClick={e => handleReanalyzeEntry(entry.id, e)}>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
                            </button>
                            <button className="history-action-btn delete" title="Delete" onClick={e => handleDeleteEntry(entry.id, e)}>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Loading Overlay */}
      {isAnalyzing && (
        <div className="loading-overlay">
          <div className="loading-card glass-card">
            <div className="loading-spinner">
              <div className="spinner-leaf">🍃</div>
            </div>
            <h3>Analyzing leaf...</h3>
            <p>Running AI disease detection model</p>
            <div className="loading-bar">
              <div className="loading-bar-fill"></div>
            </div>
          </div>
        </div>
      )}

      {/* Toasts */}
      <div className="toast-container">
        {toasts.map(t => {
          const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
          return (
            <div className={'toast ' + t.type} key={t.id}>
              <div className="toast-icon">{icons[t.type] || '📌'}</div>
              <div className="toast-content">
                <div className="toast-title">{t.title}</div>
                <div className="toast-message">{t.message}</div>
              </div>
              <button className="toast-close" onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}

export default App;
