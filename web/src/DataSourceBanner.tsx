import { useEffect, useState } from 'react'
import { api, type DataSource } from './api'

/** Shows transparent data provenance — never hides synthetic vs uploaded mode. */
export default function DataSourceBanner() {
  const [src, setSrc] = useState<(DataSource & { customers?: number; days?: number }) | null>(null)
  const [err, setErr] = useState(false)

  useEffect(() => {
    api
      .dataSource()
      .then(setSrc)
      .catch(() => setErr(true))
  }, [])

  if (err) {
    return (
      <div className="data-banner warn">
        <strong>Data source unavailable</strong> — connect the FastAPI backend to load live metrics.
      </div>
    )
  }
  if (!src) return null

  const synthetic = src.mode === 'synthetic' || !src.production_ready
  return (
    <div className={`data-banner${synthetic ? ' demo' : ' live'}`}>
      <div>
        <strong>{src.label}</strong>
        <span className="muted" style={{ marginLeft: 8, fontSize: 12 }}>
          {src.mode === 'uploaded' ? 'Production data' : 'Demo / synthetic mode'}
        </span>
      </div>
      <p style={{ margin: '4px 0 0', fontSize: 12, opacity: 0.85 }}>{src.description}</p>
      {synthetic && (
        <p style={{ margin: '6px 0 0', fontSize: 11, opacity: 0.75 }}>
          Risk scores are computed from this dataset by IsolationForest + GradientBoosting — not hardcoded.
          Upload real CSV under Data Sources to switch modes.
        </p>
      )}
    </div>
  )
}
