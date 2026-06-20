import { useEffect, useState } from 'react'
import { api, type DataSource } from '../api'
import { Card, Spinner } from '../components'
import { useI18n } from '../i18n'

export default function DataManagement() {
  const { t } = useI18n()
  const [src, setSrc] = useState<(DataSource & { customers: number; days: number }) | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const load = () => api.dataSource().then(setSrc).catch(() => setErr(t('data_unavailable')))
  useEffect(() => {
    load()
  }, [t])

  const upload = async () => {
    if (!file) return
    setBusy(true)
    setMsg('')
    setErr('')
    try {
      const res = await api.uploadCsv(file)
      setMsg(`✓ Merged ${res.customers_matched} customers · ${res.days} days — models retrained.`)
      load()
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Upload failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('nav_data')}</h2>
          <div className="sub">{t('data_sub')}</div>
        </div>
      </div>

      {!src && !err ? (
        <Spinner />
      ) : err ? (
        <Card>
          <div className="muted">{err}</div>
        </Card>
      ) : (
        src && (
          <div className="grid cols-2">
            <Card title={t('current_source')}>
              <div className="stat-line">
                <span className="muted">Mode</span>
                <b>{src.mode}</b>
              </div>
              <div className="stat-line">
                <span className="muted">{t('kpi_customers')}</span>
                <b>{src.customers}</b>
              </div>
              <div className="stat-line">
                <span className="muted">Days</span>
                <b>{src.days}</b>
              </div>
              <div className="stat-line">
                <span className="muted">Production ready</span>
                <b style={{ color: src.production_ready ? '#39d98a' : '#ffd23d' }}>
                  {src.production_ready ? 'Yes' : 'No (synthetic)'}
                </b>
              </div>
              <p className="muted" style={{ marginTop: 12, fontSize: 13, lineHeight: 1.5 }}>
                {src.description}
              </p>
            </Card>

            <Card title={t('upload_csv')} hint="customer_id, date, kwh">
              <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
                {t('upload_hint')}
              </p>
              <input
                type="file"
                accept=".csv"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                style={{ marginBottom: 12 }}
              />
              <button className="btn primary" disabled={!file || busy} onClick={upload}>
                {busy ? t('loading') : t('upload_btn')}
              </button>
              {msg && <p style={{ color: '#39d98a', marginTop: 10, fontSize: 13 }}>{msg}</p>}
              {err && <p style={{ color: '#ff3b6b', marginTop: 10, fontSize: 13 }}>{err}</p>}
            </Card>
          </div>
        )
      )}

      <Card title={t('supported_datasets')} style={{ marginTop: 18 }}>
        <ul className="muted" style={{ fontSize: 13, lineHeight: 1.8, paddingLeft: 18 }}>
          <li>SGCC Electricity Theft Detection Dataset (upload after Kaggle export)</li>
          <li>Smart meter CSV — columns: customer_id, date, kwh</li>
          <li>Internal synthetic generator (default demo, seed=42)</li>
          <li>OpenStreetMap — geographic tiles via live map views</li>
        </ul>
      </Card>
    </>
  )
}
