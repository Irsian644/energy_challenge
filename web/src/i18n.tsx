import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type Lang = 'en' | 'sq'

type Dict = Record<string, { en: string; sq: string }>

// Bilingual strings: English + Albanian (Shqip).
const STRINGS: Dict = {
  app_name: { en: 'VoltGuard AI', sq: 'VoltGuard AI' },
  tagline: {
    en: 'Non-technical loss detection for electricity distribution',
    sq: 'Zbulimi i humbjeve jo-teknike për shpërndarjen e energjisë',
  },
  nav_overview: { en: 'Overview', sq: 'Përmbledhje' },
  nav_map: { en: 'Risk Map', sq: 'Harta e Rrezikut' },
  nav_customers: { en: 'Customers', sq: 'Klientët' },
  nav_alerts: { en: 'Alerts', sq: 'Sinjalizimet' },
  nav_inspections: { en: 'Inspections', sq: 'Inspektimet' },
  nav_models: { en: 'AI Models', sq: 'Modelet AI' },
  kpi_customers: { en: 'Monitored customers', sq: 'Klientë të monitoruar' },
  kpi_alerts: { en: 'Open alerts', sq: 'Sinjalizime aktive' },
  kpi_highrisk: { en: 'High-risk cases', sq: 'Raste me rrezik të lartë' },
  kpi_loss: { en: 'Est. annual loss exposure', sq: 'Humbje vjetore e vlerësuar' },
  kpi_avgrisk: { en: 'Average risk score', sq: 'Mesatarja e pikëve të rrezikut' },
  risk_distribution: { en: 'Risk distribution', sq: 'Shpërndarja e rrezikut' },
  top_cases: { en: 'Highest-risk cases', sq: 'Rastet me rrezik më të lartë' },
  regional_risk: { en: 'Regional risk ranking', sq: 'Renditja rajonale e rrezikut' },
  consumption_clusters: { en: 'Consumption clusters', sq: 'Grupet e konsumit' },
  model_performance: { en: 'Model performance', sq: 'Performanca e modelit' },
  critical: { en: 'Critical', sq: 'Kritik' },
  high: { en: 'High', sq: 'I lartë' },
  medium: { en: 'Medium', sq: 'Mesatar' },
  low: { en: 'Low', sq: 'I ulët' },
  risk_score: { en: 'Risk score', sq: 'Pikët e rrezikut' },
  district: { en: 'District', sq: 'Rajoni' },
  segment: { en: 'Segment', sq: 'Segmenti' },
  search: { en: 'Search name or ID…', sq: 'Kërko emër ose ID…' },
  all: { en: 'All', sq: 'Të gjitha' },
  consumption: { en: 'Consumption (kWh)', sq: 'Konsumi (kWh)' },
  peer_benchmark: { en: 'Peer benchmark', sq: 'Mesatarja e grupit' },
  why_flagged: { en: 'Why this case was flagged', sq: 'Pse u sinjalizua ky rast' },
  explainability: { en: 'Explainable AI breakdown', sq: 'Shpjegimi i AI' },
  schedule_inspection: { en: 'Schedule inspection', sq: 'Cakto inspektim' },
  confirm_theft: { en: 'Confirm theft', sq: 'Konfirmo vjedhjen' },
  clear_case: { en: 'Clear case', sq: 'Pastro rastin' },
  inspector: { en: 'Inspector', sq: 'Inspektori' },
  status: { en: 'Status', sq: 'Statusi' },
  outcome: { en: 'Outcome', sq: 'Rezultati' },
  notes: { en: 'Notes', sq: 'Shënime' },
  optimize_route: { en: 'Optimize field route', sq: 'Optimizo rrugën në terren' },
  total_distance: { en: 'Total distance', sq: 'Distanca totale' },
  precision: { en: 'Precision', sq: 'Saktësia' },
  recall: { en: 'Recall', sq: 'Rikujtesa' },
  f1: { en: 'F1 score', sq: 'Pikët F1' },
  auc: { en: 'ROC-AUC', sq: 'ROC-AUC' },
  model_stack: { en: 'Hybrid model stack', sq: 'Grupi hibrid i modeleve' },
  retrain_note: {
    en: 'Confirming or clearing cases retrains the models (adaptive learning).',
    sq: 'Konfirmimi ose pastrimi i rasteve ritrajnon modelet (mësim adaptiv).',
  },
  back: { en: 'Back', sq: 'Kthehu' },
  contract: { en: 'Contract', sq: 'Kontrata' },
  feeder: { en: 'Feeder', sq: 'Linja' },
  no_alerts: { en: 'No alerts match the filters.', sq: 'Asnjë sinjalizim s\'përputhet.' },
  loading: { en: 'Loading…', sq: 'Duke u ngarkuar…' },
  cluster: { en: 'Cluster', sq: 'Grupi' },
  customers_word: { en: 'customers', sq: 'klientë' },
  theft_rate: { en: 'theft rate', sq: 'shkalla e vjedhjes' },
  fraud_prob: { en: 'Fraud probability', sq: 'Probabiliteti i mashtrimit' },
  anomaly: { en: 'Anomaly score', sq: 'Pikët e anomalisë' },
  view_case: { en: 'View case', sq: 'Shiko rastin' },
  high_risk_only: { en: 'High-risk only', sq: 'Vetëm rrezik i lartë' },
  inspection_queue: { en: 'Inspection queue', sq: 'Radha e inspektimeve' },
  no_inspections: { en: 'No inspections yet.', sq: 'Ende asnjë inspektim.' },
  nav_reports: { en: 'Citizen Reports', sq: 'Raportet e Qytetarëve' },
  nav_neighborhoods: { en: 'Neighborhoods', sq: 'Lagjet' },
  reports_sub: { en: 'Theft reports submitted by citizens', sq: 'Raporte vjedhjeje nga qytetarët' },
  no_reports: { en: 'No reports yet.', sq: 'Ende asnjë raport.' },
  report_type: { en: 'Type', sq: 'Lloji' },
  description: { en: 'Description', sq: 'Përshkrimi' },
  reporter: { en: 'Reporter', sq: 'Raportuesi' },
  assign: { en: 'Assign', sq: 'Cakto' },
  evidence: { en: 'Evidence', sq: 'Provat' },
  hoods_sub: {
    en: 'Dynamic Neighborhood Risk Score (0-100) for inspection prioritisation',
    sq: 'Pikët dinamike të rrezikut të lagjes (0-100) për prioritizim',
  },
  risk_score_word: { en: 'Risk Score', sq: 'Pikët e Rrezikut' },
  level: { en: 'Level', sq: 'Niveli' },
  ai_risk: { en: 'AI risk', sq: 'Rreziku AI' },
  reports_word: { en: 'Reports', sq: 'Raporte' },
  confirmed_word: { en: 'Confirmed', sq: 'Konfirmuar' },
  priority_inspect: { en: '⚑ Priority area — recommend inspection', sq: '⚑ Zonë prioritare — rekomandohet inspektim' },
  new: { en: 'New', sq: 'I ri' },
  investigating: { en: 'Investigating', sq: 'Në hetim' },
  resolved: { en: 'Resolved', sq: 'Zgjidhur' },
  nav_data: { en: 'Data Sources', sq: 'Burimet e të dhënave' },
  data_sub: { en: 'Upload consumption data or view dataset provenance', sq: 'Ngarko të dhëna konsumi ose shiko burimin' },
  current_source: { en: 'Current data source', sq: 'Burimi aktual' },
  upload_csv: { en: 'Upload consumption CSV', sq: 'Ngarko CSV konsumi' },
  upload_hint: {
    en: 'CSV columns: customer_id, date, kwh. Merged with customer registry; models retrain automatically.',
    sq: 'Kolonat CSV: customer_id, date, kwh. Bashkohet me regjistrin; modelet ritrajnohen automatikisht.',
  },
  upload_btn: { en: 'Upload & retrain', sq: 'Ngarko dhe ritrajno' },
  supported_datasets: { en: 'Supported data sources', sq: 'Burime të mbështetura' },
  data_unavailable: { en: 'Data source unavailable — start the backend API.', sq: 'Burimi i të dhënave nuk disponohet.' },
  historical_analysis: { en: 'Historical analysis', sq: 'Analiza historike' },
  alert_explanations: { en: 'Why flagged', sq: 'Pse u sinjalizua' },
  inspection_queue_high: { en: 'High-risk inspection queue', sq: 'Radha e inspektimeve me rrezik' },
  assign_inspection: { en: 'Assign inspection', sq: 'Cakto inspektim' },
  save: { en: 'Save', sq: 'Ruaj' },
  pending: { en: 'Pending', sq: 'Në pritje' },
  assigned: { en: 'Assigned', sq: 'Caktuar' },
  inspected: { en: 'Inspected', sq: 'Inspektuar' },
  confirmed_fraud: { en: 'Confirmed fraud', sq: 'Mashtrim i konfirmuar' },
  false_positive: { en: 'False positive', sq: 'Fals positive' },
  monthly_trend: { en: 'Monthly trend', sq: 'Tendenca mujore' },
  detected_events: { en: 'Detected events', sq: 'Ngjarje të zbuluara' },
  peer_area: { en: 'Peer & area context', sq: 'Krahasim me grupin dhe zonën' },
  results: { en: 'results', sq: 'rezultate' },
}

interface I18n {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: keyof typeof STRINGS) => string
}

const Ctx = createContext<I18n | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(
    (localStorage.getItem('vg_lang') as Lang) || 'en',
  )
  useEffect(() => {
    localStorage.setItem('vg_lang', lang)
  }, [lang])

  const t = (key: keyof typeof STRINGS) => STRINGS[key]?.[lang] ?? String(key)
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>
}

export function useI18n() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}
