import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, type Report } from '../api'
import { Card, Spinner } from '../components'
import { useI18n } from '../i18n'

const STATUS_COLOR: Record<string, string> = {
  new: '#4f8cff',
  investigating: '#ffd23d',
  resolved: '#39d98a',
}

const TYPE_LABEL: Record<string, string> = {
  tampering: 'Meter tampering',
  illegal_connection: 'Illegal connection',
  bypass: 'Meter bypass',
  meter_fault: 'Meter fault',
  other: 'Other',
}

const STATUSES = ['new', 'investigating', 'resolved']

export default function Reports() {
  const { t } = useI18n()
  const nav = useNavigate()
  const [items, setItems] = useState<Report[] | null>(null)
  const [filter, setFilter] = useState<string>('all')

  const load = () => api.reports().then(setItems).catch(() => setItems([]))
  useEffect(() => {
    load()
  }, [])

  const setStatus = async (r: Report, status: string) => {
    await api.updateReport(r.id, { status })
    load()
  }

  const shown = (items ?? []).filter((r) => filter === 'all' || r.status === filter)
  const counts = STATUSES.map((s) => ({
    s,
    n: (items ?? []).filter((r) => r.status === s).length,
  }))

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('nav_reports')}</h2>
          <div className="sub">{t('reports_sub')}</div>
        </div>
        <div className="seg">
          <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
            {t('all')} · {items?.length ?? 0}
          </button>
          {counts.map(({ s, n }) => (
            <button key={s} className={filter === s ? 'active' : ''} onClick={() => setFilter(s)}>
              {t(s as never)} · {n}
            </button>
          ))}
        </div>
      </div>

      <Card>
        {!items ? (
          <Spinner />
        ) : shown.length === 0 ? (
          <div className="muted" style={{ padding: 20 }}>
            {t('no_reports')}
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>{t('report_type')}</th>
                <th>{t('description')}</th>
                <th>{t('district')}</th>
                <th>{t('evidence')}</th>
                <th>{t('status')}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>
                    <b>{r.id}</b>
                    <div className="muted" style={{ fontSize: 11 }}>
                      {r.created_at.slice(0, 10)}
                    </div>
                  </td>
                  <td>{TYPE_LABEL[r.type] ?? r.type}</td>
                  <td style={{ maxWidth: 280 }}>
                    {r.description || '—'}
                    {r.customer_id && (
                      <button
                        className="link-btn"
                        onClick={() => nav(`/customers/${r.customer_id}`)}
                        style={{ marginLeft: 8 }}
                      >
                        {t('view_case')} →
                      </button>
                    )}
                  </td>
                  <td className="muted">{r.district ?? '—'}</td>
                  <td className="muted">{r.media.length ? `📎 ${r.media.length}` : '—'}</td>
                  <td>
                    <select
                      value={r.status}
                      onChange={(e) => setStatus(r, e.target.value)}
                      className="status-select"
                      style={{ color: STATUS_COLOR[r.status] ?? '#8a98b5', borderColor: (STATUS_COLOR[r.status] ?? '#8a98b5') + '55' }}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s} style={{ color: '#fff', background: '#161c2e' }}>
                          {t(s as never)}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}
