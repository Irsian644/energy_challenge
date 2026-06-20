/** Human-friendly copy helpers for field operators. */
import type { Lang } from './i18n'

export function timeGreeting(lang: Lang): string {
  const h = new Date().getHours()
  const sq = lang === 'sq'
  if (h < 12) return sq ? 'Mirëmëngjes' : 'Good morning'
  if (h < 17) return sq ? 'Mirëdita' : 'Good afternoon'
  return sq ? 'Mirëmbrëma' : 'Good evening'
}

export function inspectorBriefing(
  lang: Lang,
  name: string,
  queueCount: number,
  critical: number,
): string {
  const first = name.split(' ')[0] || name
  if (lang === 'sq') {
    if (queueCount === 0) return `${first}, rrjeti duket i qetë sot — vazhdo monitorimin rutinë.`
    if (critical > 0)
      return `${first}, ke ${queueCount} vizita prioritare — ${critical} janë kritike. Fillo me rrezikun më të lartë.`
    return `${first}, ke ${queueCount} adresa që presin inspektim. Rruga e optimizuar të pret te skeda Rruga.`
  }
  if (queueCount === 0) return `${first}, the grid looks quiet today — keep up routine monitoring.`
  if (critical > 0)
    return `${first}, you have ${queueCount} priority visits — ${critical} are critical. Start with the highest risk.`
  return `${first}, ${queueCount} addresses are waiting for a field check. Your optimized route is ready under Route.`
}

export function dataSourceLabel(
  lang: Lang,
  source: 'live' | 'cached' | 'seed',
  mode?: string,
): string {
  const sq = lang === 'sq'
  if (source === 'live') {
    if (mode === 'uploaded') return sq ? 'Të dhëna të ngarkuara · API live' : 'Uploaded data · live API'
    if (mode === 'synthetic') return sq ? 'Dataset demo · API live' : 'Demo dataset · live API'
    return sq ? 'Të dhëna live nga matësit' : 'Live smart-meter data'
  }
  if (source === 'cached') return sq ? 'Të dhëna të ruajtura · jashtë linje' : 'Saved data · offline'
  return sq ? 'Modalitet demo · pa lidhje' : 'Demo mode · offline'
}

export function actionHint(lang: Lang, riskScore: number): string {
  const sq = lang === 'sq'
  if (riskScore >= 75) return sq ? 'Vizitë e rekomanduar brenda 24 orëve.' : 'Site visit recommended within 24 hours.'
  if (riskScore >= 55) return sq ? 'Planifiko inspektim këtë javë.' : 'Schedule inspection this week.'
  return sq ? 'Monitoro — nuk ka urgjencë tani.' : 'Monitor — no urgency right now.'
}

export function citizenCoach(
  lang: Lang,
  name: string,
  ov: { month_kwh: number; change_pct: number; anomaly: boolean; risk_score: number; district: string },
): string {
  const first = name.split(' ')[0] || name
  const sq = lang === 'sq'
  if (ov.anomaly || ov.risk_score >= 55) {
    return sq
      ? `${first}, matësi yt tregon +${ov.change_pct}% krahasuar me muajin e kaluar. Kontrollo bojlerin, ngrohjen dhe pajisjet në gatishmëri — ose pyet asistentin.`
      : `${first}, your meter is up ${ov.change_pct}% vs last month. Check your water heater, heating, and standby devices — or ask the assistant.`
  }
  if (ov.month_kwh > 420) {
    return sq
      ? `${first}, ${ov.month_kwh.toFixed(0)} kWh këtë muaj në ${ov.district} — pak mbi mesataren. Provo oraret me tarifë të ulët për lavatriçen dhe enëlarësen.`
      : `${first}, ${ov.month_kwh.toFixed(0)} kWh this month in ${ov.district} — a bit above average. Try off-peak hours for washer and dishwasher.`
  }
  return sq
    ? `${first}, konsumi yt duket i qëndrueshëm. Vazhdo me LED dhe fik gatishmërinë — kursen deri në 10%.`
    : `${first}, your usage looks steady. Keep LEDs on and cut standby power — saves up to 10%.`
}

export function assistantGreeting(lang: Lang, name: string, ov: { month_kwh: number; change_pct: number; district: string; predicted_bill: number; currency: string }): string {
  const first = name.split(' ')[0] || name
  const sq = lang === 'sq'
  return sq
    ? `Përshëndetje ${first}! Jam asistenti yt i energjisë. Këtë muaj ke ~${ov.month_kwh.toFixed(0)} kWh (${ov.change_pct >= 0 ? '+' : ''}${ov.change_pct}% vs muaji i kaluar). Fatura e parashikuar: ${Math.round(ov.predicted_bill)} ${ov.currency}. Si mund të ndihmoj?`
    : `Hi ${first}! I'm your energy assistant. This month you're at ~${ov.month_kwh.toFixed(0)} kWh (${ov.change_pct >= 0 ? '+' : ''}${ov.change_pct}% vs last month). Predicted bill: ${Math.round(ov.predicted_bill)} ${ov.currency}. How can I help?`
}

export function offlineCaseBriefing(
  lang: Lang,
  c: { id: string; name: string; district: string; segment: string; risk_score: number; primary_factor: string; fraud_probability: number },
): { explanations: string[]; peer: string; area: string } {
  const sq = lang === 'sq'
  const band = c.risk_score >= 75 ? (sq ? 'kritik' : 'critical') : c.risk_score >= 55 ? (sq ? 'i lartë' : 'high') : sq ? 'mesatar' : 'medium'
  const factor = c.primary_factor || (sq ? 'Konsum i pazakontë krahasuar me historikun.' : 'Consumption pattern differs from history.')
  const action =
    c.risk_score >= 75
      ? sq ? 'Rekomandohet vizitë brenda 24 orëve.' : 'Site visit recommended within 24 hours.'
      : c.risk_score >= 55
        ? sq ? 'Planifiko inspektim këtë javë.' : 'Schedule inspection this week.'
        : sq ? 'Monitoro — pa urgjencë.' : 'Monitor — no urgency.'

  return {
    explanations: [
      factor,
      sq
        ? `${c.name} (${c.id}) — rrezik ${Math.round(c.risk_score)}/100 (${band}), devijim ${(c.fraud_probability * 100).toFixed(0)}%.`
        : `${c.name} (${c.id}) — risk ${Math.round(c.risk_score)}/100 (${band}), deviation ${(c.fraud_probability * 100).toFixed(0)}%.`,
      sq ? `Segment: ${c.segment}. ${action}` : `Segment: ${c.segment}. ${action}`,
    ],
    peer: sq
      ? 'Krahasuar me fqinjët e ngushtë — konsumi devijon nga mesatarja e grupit.'
      : 'Compared to immediate neighbours — consumption deviates from peer average.',
    area: sq
      ? `${c.district} — zonë me monitorim aktiv; ${c.risk_score >= 55 ? 'histori inspektimesh në rajon.' : 'profil i qëndrueshëm në rajon.'}`
      : `${c.district} — actively monitored; ${c.risk_score >= 55 ? 'inspection history in area.' : 'stable area profile.'}`,
  }
}
