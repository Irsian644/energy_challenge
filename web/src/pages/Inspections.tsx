import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, type Inspection, type InspectionQueueItem } from '../api'
import { Card, RiskMeter, Spinner } from '../components'
import { useI18n } from '../i18n'

const STATUS_COLOR: Record<string, string> = {
  pending: '#5d6b88',
  assigned: '#4f8cff',
  scheduled: '#4f8cff',
  in_progress: '#ffd23d',
  inspected: '#38e1c6',
  completed: '#39d98a',
}

function InspectionRow({
  item,
  onSave,
}: {
  item: Inspection
  onSave: (id: string, patch: Record<string, string>) => Promise<void>
}) {
  const { t } = useI18n()
  const [status, setStatus] = useState(item.status)
  const [outcome, setOutcome] = useState(item.outcome ?? '')
  const [notes, setNotes] = useState(item.notes)
  const [assigned, setAssigned] = useState(item.assigned_to)
  const [busy, setBusy] = useState(false)

  const save = async (e: React.MouseEvent) => {
    e.stopPropagation()
    setBusy(true)
    try {
      await onSave(item.id, {
        status,
        notes,
        assigned_to: assigned,
        ...(outcome ? { outcome } : {}),
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <td>
        <b>{item.id}</b>
        <div className="muted" style={{ fontSize: 11 }}>
          {item.scheduled_for ?? item.created_at.slice(0, 10)}
        </div>
      </td>
      <td>{item.customer_name}</td>
      <td onClick={(e) => e.stopPropagation()}>
        <div className="inspection-editor">
          <input
            value={assigned}
            onChange={(e) => setAssigned(e.target.value)}
            placeholder={t('inspector')}
          />
        </div>
      </td>
      <td onClick={(e) => e.stopPropagation()}>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="pending">{t('pending')}</option>
          <option value="assigned">{t('assigned')}</option>
          <option value="scheduled">scheduled</option>
          <option value="in_progress">in_progress</option>
          <option value="inspected">{t('inspected')}</option>
          <option value="completed">completed</option>
        </select>
      </td>
      <td onClick={(e) => e.stopPropagation()}>
        <select value={outcome} onChange={(e) => setOutcome(e.target.value)}>
          <option value="">—</option>
          <option value="confirmed_fraud">{t('confirmed_fraud')}</option>
          <option value="false_positive">{t('false_positive')}</option>
          <option value="confirmed">confirmed</option>
          <option value="cleared">cleared</option>
        </select>
      </td>
      <td onClick={(e) => e.stopPropagation()}>
        <div className="inspection-editor">
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('notes')}
          />
          <button type="button" className="btn" disabled={busy} onClick={save}>
            {t('save')}
          </button>
        </div>
      </td>
    </>
  )
}

export default function Inspections() {
  const { t } = useI18n()
  const nav = useNavigate()
  const [items, setItems] = useState<Inspection[] | null>(null)
  const [queue, setQueue] = useState<InspectionQueueItem[] | null>(null)
  const [assigning, setAssigning] = useState<string | null>(null)

  const reload = () => {
    api.inspections().then(setItems).catch(() => setItems([]))
    api.inspectionQueue().then(setQueue).catch(() => setQueue([]))
  }

  useEffect(() => {
    reload()
  }, [])

  const saveInspection = async (id: string, patch: Record<string, string>) => {
    await api.updateInspection(id, patch)
    reload()
  }

  const assignFromQueue = async (q: InspectionQueueItem, e: React.MouseEvent) => {
    e.stopPropagation()
    setAssigning(q.customer_id)
    try {
      await api.createInspection({
        customer_id: q.customer_id,
        assigned_to: 'Field team',
        status: 'assigned',
        scheduled_for: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      })
      reload()
    } finally {
      setAssigning(null)
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('nav_inspections')}</h2>
          <div className="sub">{t('inspection_queue')}</div>
        </div>
      </div>

      <Card title={t('inspection_queue_high')} hint={t('risk_score')} style={{ marginBottom: 18 }}>
        {!queue ? (
          <Spinner />
        ) : queue.length === 0 ? (
          <div className="muted" style={{ padding: 12 }}>{t('no_inspections')}</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('nav_customers')}</th>
                <th>{t('district')}</th>
                <th>{t('why_flagged')}</th>
                <th>{t('status')}</th>
                <th style={{ width: 140 }}>{t('risk_score')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {queue.map((q) => (
                <tr key={q.customer_id} onClick={() => nav(`/customers/${q.customer_id}`)}>
                  <td>
                    <b>{q.customer_name}</b>
                    <div className="muted" style={{ fontSize: 11 }}>{q.customer_id}</div>
                  </td>
                  <td>{q.district}</td>
                  <td className="muted">{q.primary_factor ?? '—'}</td>
                  <td style={{ color: STATUS_COLOR[q.status] ?? '#8a98b5' }}>{q.status}</td>
                  <td>
                    <RiskMeter score={q.risk_score} />
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="btn"
                      disabled={assigning === q.customer_id}
                      onClick={(e) => assignFromQueue(q, e)}
                    >
                      {t('assign_inspection')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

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
                <th>{t('notes')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} onClick={() => nav(`/customers/${i.customer_id}`)}>
                  <InspectionRow item={i} onSave={saveInspection} />
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}
