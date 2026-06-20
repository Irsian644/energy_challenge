import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, type Alert } from '../api'
import { Card, RiskBadge, RiskMeter, Spinner } from '../components'
import { useI18n } from '../i18n'

export default function Alerts() {
  const { t } = useI18n()
  const nav = useNavigate()
  const [alerts, setAlerts] = useState<Alert[] | null>(null)
  const [band, setBand] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    setAlerts(null)
    api.alerts(band ? `?band=${band}` : '').then(setAlerts).catch(() => setAlerts([]))
  }, [band])

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('nav_alerts')}</h2>
          <div className="sub">{alerts?.length ?? 0} {t('kpi_alerts').toLowerCase()}</div>
        </div>
        <div className="filters">
          <select value={band} onChange={(e) => setBand(e.target.value)}>
            <option value="">{t('all')}</option>
            <option value="critical">{t('critical')}</option>
            <option value="high">{t('high')}</option>
            <option value="medium">{t('medium')}</option>
          </select>
        </div>
      </div>

      <Card>
        {!alerts ? (
          <Spinner />
        ) : alerts.length === 0 ? (
          <div className="muted" style={{ padding: 20 }}>
            {t('no_alerts')}
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('nav_alerts')}</th>
                <th>{t('nav_customers')}</th>
                <th>{t('district')}</th>
                <th>{t('why_flagged')}</th>
                <th>{t('alert_explanations')}</th>
                <th></th>
                <th style={{ width: 140 }}>{t('risk_score')}</th>
              </tr>
            </thead>
            <tbody>
              {alerts.map((a) => {
                const expl = a.explanations?.length ? a.explanations : null
                const open = expanded === a.id
                return (
                  <tr key={a.id} onClick={() => nav(`/customers/${a.customer_id}`)}>
                    <td>
                      <b>{a.id}</b>
                    </td>
                    <td>{a.customer_name}</td>
                    <td>{a.district}</td>
                    <td className="muted">{a.primary_factor}</td>
                    <td
                      onClick={(e) => {
                        if (expl) {
                          e.stopPropagation()
                          setExpanded(open ? null : a.id)
                        }
                      }}
                    >
                      {expl ? (
                        <>
                          <span className="muted" style={{ fontSize: 12 }}>
                            {expl[0]}
                          </span>
                          {expl.length > 1 && (
                            <button
                              type="button"
                              className="btn ghost"
                              style={{ fontSize: 11, padding: '2px 6px', marginLeft: 6 }}
                              onClick={(e) => {
                                e.stopPropagation()
                                setExpanded(open ? null : a.id)
                              }}
                            >
                              {open ? '−' : `+${expl.length - 1}`}
                            </button>
                          )}
                          {open && expl.length > 1 && (
                            <ul className="explanation-list" style={{ marginTop: 6 }}>
                              {expl.slice(1).map((line, i) => (
                                <li key={i}>{line}</li>
                              ))}
                            </ul>
                          )}
                        </>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>
                      <RiskBadge band={a.risk_band} />
                    </td>
                    <td>
                      <RiskMeter score={a.risk_score} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}
