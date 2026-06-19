import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, type Inspection } from '../api'
import { Card, Spinner } from '../components'
import { useI18n } from '../i18n'

const STATUS_COLOR: Record<string, string> = {
  scheduled: '#4f8cff',
  completed: '#39d98a',
  in_progress: '#ffd23d',
}
const OUTCOME_COLOR: Record<string, string> = {
  confirmed: '#ff3b6b',
  cleared: '#39d98a',
}

export default function Inspections() {
  const { t } = useI18n()
  const nav = useNavigate()
  const [items, setItems] = useState<Inspection[] | null>(null)

  useEffect(() => {
    api.inspections().then(setItems)
  }, [])

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('nav_inspections')}</h2>
          <div className="sub">{t('inspection_queue')}</div>
        </div>
      </div>

      <Card>
        {!items ? (
          <Spinner />
        ) : items.length === 0 ? (
          <div className="muted" style={{ padding: 20 }}>
            {t('no_inspections')}
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('nav_inspections')}</th>
                <th>{t('nav_customers')}</th>
                <th>{t('inspector')}</th>
                <th>{t('status')}</th>
                <th>{t('outcome')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} onClick={() => nav(`/customers/${i.customer_id}`)}>
                  <td>
                    <b>{i.id}</b>
                    <div className="muted" style={{ fontSize: 11 }}>
                      {i.scheduled_for ?? i.created_at.slice(0, 10)}
                    </div>
                  </td>
                  <td>{i.customer_name}</td>
                  <td className="muted">{i.assigned_to}</td>
                  <td style={{ color: STATUS_COLOR[i.status] ?? '#8a98b5' }}>
                    {i.status}
                  </td>
                  <td style={{ color: i.outcome ? OUTCOME_COLOR[i.outcome] : '#5d6b88' }}>
                    {i.outcome ?? '—'}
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
