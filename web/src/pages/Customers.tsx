import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, type CustomerRow } from '../api'
import { Card, RiskBadge, RiskMeter, Spinner } from '../components'
import { useI18n } from '../i18n'

const DISTRICTS = [
  'Tiranë Qendër', 'Kombinat', 'Kamëz', 'Vorë', 'Durrës Plazh',
  'Shkodër', 'Elbasan', 'Vlorë', 'Fier', 'Korçë',
]
const SEGMENTS = ['residential', 'commercial', 'industrial']

export default function Customers() {
  const { t } = useI18n()
  const nav = useNavigate()
  const [rows, setRows] = useState<CustomerRow[] | null>(null)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [band, setBand] = useState('')
  const [segment, setSegment] = useState('')
  const [district, setDistrict] = useState('')

  useEffect(() => {
    const params = new URLSearchParams({ sort: 'risk_desc', limit: '60' })
    if (search) params.set('search', search)
    if (band) params.set('band', band)
    if (segment) params.set('segment', segment)
    if (district) params.set('district', district)
    const handle = setTimeout(() => {
      setRows(null)
      api.customers(`?${params.toString()}`).then((r) => {
        setRows(r.items)
        setTotal(r.total)
      }).catch(() => {
        setRows([])
        setTotal(0)
      })
    }, 150)
    return () => clearTimeout(handle)
  }, [search, band, segment, district])

  return (
    <>
      <div className="page-head">
        <div>
          <h2>{t('nav_customers')}</h2>
          <div className="sub">{total} {t('customers_word')}</div>
        </div>
      </div>

      <Card>
        <div className="filters" style={{ marginBottom: 16 }}>
          <input
            placeholder={t('search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ minWidth: 220 }}
          />
          <select value={band} onChange={(e) => setBand(e.target.value)}>
            <option value="">{t('all')} · {t('risk_score')}</option>
            <option value="critical">{t('critical')}</option>
            <option value="high">{t('high')}</option>
            <option value="medium">{t('medium')}</option>
            <option value="low">{t('low')}</option>
          </select>
          <select value={segment} onChange={(e) => setSegment(e.target.value)}>
            <option value="">{t('all')} · {t('segment')}</option>
            {SEGMENTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select value={district} onChange={(e) => setDistrict(e.target.value)}>
            <option value="">{t('all')} · {t('district')}</option>
            {DISTRICTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {!rows ? (
          <Spinner />
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('nav_customers')}</th>
                <th>{t('segment')}</th>
                <th>{t('district')}</th>
                <th>{t('why_flagged')}</th>
                <th></th>
                <th style={{ width: 140 }}>{t('risk_score')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} onClick={() => nav(`/customers/${c.id}`)}>
                  <td>
                    <b>{c.name}</b>
                    <div className="muted" style={{ fontSize: 11 }}>
                      {c.id}
                    </div>
                  </td>
                  <td className="muted">{c.segment}</td>
                  <td>{c.district}</td>
                  <td className="muted">{c.primary_factor}</td>
                  <td>
                    <RiskBadge band={c.risk_band} />
                  </td>
                  <td>
                    <RiskMeter score={c.risk_score} />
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
