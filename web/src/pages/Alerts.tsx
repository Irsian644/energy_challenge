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

  useEffect(() => {
    setAlerts(null)
    api.alerts(band ? `?band=${band}` : '').then(setAlerts)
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
                <th></th>
                <th style={{ width: 140 }}>{t('risk_score')}</th>
              </tr>
            </thead>
            <tbody>
              {alerts.map((a) => (
                <tr key={a.id} onClick={() => nav(`/customers/${a.customer_id}`)}>
                  <td>
                    <b>{a.id}</b>
                  </td>
                  <td>{a.customer_name}</td>
                  <td>{a.district}</td>
                  <td className="muted">{a.primary_factor}</td>
                  <td>
                    <RiskBadge band={a.risk_band} />
                  </td>
                  <td>
                    <RiskMeter score={a.risk_score} />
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
