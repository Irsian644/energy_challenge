import { NavLink, Route, Routes } from 'react-router-dom'
import { useI18n, type Lang } from './i18n'
import Overview from './pages/Overview'
import RiskMap from './pages/RiskMap'
import Customers from './pages/Customers'
import CaseDetail from './pages/CaseDetail'
import Alerts from './pages/Alerts'
import Inspections from './pages/Inspections'
import Reports from './pages/Reports'
import Neighborhoods from './pages/Neighborhoods'
import DataManagement from './pages/DataManagement'
import DataSourceBanner from './DataSourceBanner'
import Models from './pages/Models'

const NAV = [
  { to: '/', key: 'nav_overview', icon: '◈', end: true },
  { to: '/map', key: 'nav_map', icon: '◉' },
  { to: '/neighborhoods', key: 'nav_neighborhoods', icon: '⬡' },
  { to: '/customers', key: 'nav_customers', icon: '⊞' },
  { to: '/alerts', key: 'nav_alerts', icon: '⚠' },
  { to: '/reports', key: 'nav_reports', icon: '✉' },
  { to: '/inspections', key: 'nav_inspections', icon: '✓' },
  { to: '/data', key: 'nav_data', icon: '⬢' },
  { to: '/models', key: 'nav_models', icon: '⚙' },
] as const

function Sidebar() {
  const { t, lang, setLang } = useI18n()
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="logo">⚡</div>
        <div>
          <h1>{t('app_name')}</h1>
          <p>{t('tagline')}</p>
        </div>
      </div>
      {NAV.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={'end' in n ? n.end : false}
          className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
        >
          <span className="nav-icon">{n.icon}</span>
          {t(n.key as never)}
        </NavLink>
      ))}
      <div className="sidebar-footer">
        <div className="lang-toggle">
          {(['en', 'sq'] as Lang[]).map((l) => (
            <button
              key={l}
              className={lang === l ? 'active' : ''}
              onClick={() => setLang(l)}
            >
              {l === 'en' ? 'English' : 'Shqip'}
            </button>
          ))}
        </div>
        <div className="muted" style={{ fontSize: 11, textAlign: 'center' }}>
          Junction 2026 · Prototype
        </div>
      </div>
    </aside>
  )
}

export default function App() {
  return (
    <div className="app">
      <Sidebar />
      <main className="main">
        <DataSourceBanner />
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/map" element={<RiskMap />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/customers/:id" element={<CaseDetail />} />
          <Route path="/neighborhoods" element={<Neighborhoods />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/inspections" element={<Inspections />} />
          <Route path="/data" element={<DataManagement />} />
          <Route path="/models" element={<Models />} />
        </Routes>
      </main>
    </div>
  )
}
