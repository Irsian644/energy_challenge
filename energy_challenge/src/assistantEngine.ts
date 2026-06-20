/**
 * VoltGuard citizen assistant — data-driven, bilingual, works offline.
 * Uses the user's real meter overview for every answer.
 */
import type { CitizenOverview } from './api'
import type { Lang } from './i18n'

export type AssistantIntent =
  | 'greeting'
  | 'bill'
  | 'savings'
  | 'usage'
  | 'theft'
  | 'co2'
  | 'heating'
  | 'cooling'
  | 'live_power'
  | 'compare'
  | 'tariff'
  | 'breakdown'
  | 'district'
  | 'help'
  | 'thanks'
  | 'unknown'

const TARIFF = 14

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

function has(text: string, ...words: string[]): boolean {
  const n = norm(text)
  return words.some((w) => n.includes(norm(w)))
}

export function detectIntent(message: string): AssistantIntent {
  const q = norm(message)
  if (!q) return 'unknown'
  if (has(q, 'hello', 'hi', 'hey', 'pershendetje', 'tung', 'ckemi', 'mire', 'mirë')) return 'greeting'
  if (has(q, 'faleminderit', 'thanks', 'thank you', 'rrofsh')) return 'thanks'
  if (has(q, 'help', 'ndihm', 'cfare', 'çfarë', 'what can', 'si funksion')) return 'help'
  if (has(q, 'theft', 'steal', 'vjedh', 'raport', 'tamper', 'manipulim', 'ilegal', 'bypass', 'matës', 'mates')) return 'theft'
  if (has(q, 'co2', 'carbon', 'karbon', 'mjedis', 'environment', 'green')) return 'co2'
  if (has(q, 'heat', 'ngroh', 'boiler', 'bojler', 'radiator', 'furre')) return 'heating'
  if (has(q, 'cool', 'ac', 'kondicion', 'ftoh', 'air con')) return 'cooling'
  if (has(q, 'live', 'now', 'tani', 'power', 'fuqi', 'kw', 'kilowatt')) return 'live_power'
  if (has(q, 'compare', 'krahas', 'vs', 'last month', 'muajin e kaluar', 'me pare')) return 'compare'
  if (has(q, 'tariff', 'price', 'cmim', 'çmim', 'lek', 'all/kwh', 'per kwh')) return 'tariff'
  if (has(q, 'breakdown', 'category', 'ku shkon', 'pajis', 'appliance', 'ndricim', 'ndriçim')) return 'breakdown'
  if (has(q, 'district', 'zone', 'zon', 'fqinj', 'neighbour', 'area', 'raj')) return 'district'
  if (has(q, 'bill', 'fatur', 'cost', 'kosto', 'pay', 'pages', 'invoice')) return 'bill'
  if (has(q, 'save', 'kurs', 'reduce', 'lower', 'ul', 'efficien', 'efikas')) return 'savings'
  if (has(q, 'normal', 'high', 'usage', 'konsum', 'anomaly', 'spike', 'lart', 'larte', ' abnormal')) return 'usage'
  return 'unknown'
}

function fmtBill(ov: CitizenOverview): string {
  return `${Math.round(ov.predicted_bill).toLocaleString()} ${ov.currency}`
}

function changeLabel(ov: CitizenOverview, sq: boolean): string {
  const sign = ov.change_pct >= 0 ? '+' : ''
  return sq ? `${sign}${ov.change_pct}% krahasuar me muajin e kaluar` : `${sign}${ov.change_pct}% vs last month`
}

function topRecommendations(ov: CitizenOverview, sq: boolean, max = 2): string {
  const recs = ov.recommendations ?? []
  if (!recs.length) {
    return sq
      ? 'fik gatishmërinë, kaloni në LED dhe përdorni pajisjet e rënda në oraret me tarifë të ulët'
      : 'switch off standby, use LEDs, run heavy appliances off-peak'
  }
  return recs
    .slice(0, max)
    .map((r) => `${r.title} (−${r.saving_kwh} kWh/mo)`)
    .join('; ')
}

export interface AssistantReply {
  text: string
  intent: AssistantIntent
  suggestions: string[]
}

export function assistantReply(params: {
  lang: Lang
  message: string
  ov: CitizenOverview
  userName?: string
}): AssistantReply {
  const { lang, message, ov, userName } = params
  const sq = lang === 'sq'
  const first = (userName || ov.name).split(' ')[0]
  const intent = detectIntent(message)

  let text: string
  switch (intent) {
    case 'greeting':
      text = sq
        ? `Përshëndetje ${first}! 👋 Këtë muaj ke ${ov.month_kwh.toFixed(0)} kWh në ${ov.district}. Fatura e parashikuar: ${fmtBill(ov)} (${changeLabel(ov, true)}). Si mund të ndihmoj?`
        : `Hi ${first}! 👋 You're at ${ov.month_kwh.toFixed(0)} kWh this month in ${ov.district}. Predicted bill: ${fmtBill(ov)} (${changeLabel(ov, false)}). What would you like to know?`
      break

    case 'bill':
      text = sq
        ? `📊 **Fatura e parashikuar:** ~${fmtBill(ov)}\n• Konsum deri tani: ${ov.month_kwh.toFixed(0)} kWh\n• Projeksion mujor: ${ov.predicted_month_kwh.toFixed(0)} kWh\n• ${changeLabel(ov, true)}\n• Sot: ${ov.today_kwh.toFixed(1)} kWh\n\nTarifa: ${TARIFF} ALL/kWh.`
        : `📊 **Predicted bill:** ~${fmtBill(ov)}\n• Usage so far: ${ov.month_kwh.toFixed(0)} kWh\n• Month projection: ${ov.predicted_month_kwh.toFixed(0)} kWh\n• ${changeLabel(ov, false)}\n• Today: ${ov.today_kwh.toFixed(1)} kWh\n\nTariff: ${TARIFF} ALL/kWh.`
      break

    case 'savings':
      text = sq
        ? `💡 **Këshilla për ty:**\n${topRecommendations(ov, true)}\n\nNdryshime të vogla zakonisht ulin faturën 10–20%. Për ${ov.district}, oraret me tarifë të ulët janë zakonisht 22:00–06:00.`
        : `💡 **Personal tips:**\n${topRecommendations(ov, false)}\n\nSmall habit changes typically cut 10–20% off your bill. In ${ov.district}, off-peak hours are usually 22:00–06:00.`
      break

    case 'usage':
      if (ov.anomaly || ov.change_pct > 25) {
        text = sq
          ? `⚠️ Konsumi yt është **${ov.change_pct >= 0 ? 'më i lartë' : 'më i ulët'}** — ${changeLabel(ov, true)}.\n\nKontrollo:\n• Bojlerin / ngrohjen\n• Kondicionerin\n• Pajisjet në gatishmëri\n\nFuqia live tani: **${ov.live_kw.toFixed(2)} kW**. Nëse vazhdon, raporto te skeda Raporto.`
          : `⚠️ Your usage is **${ov.change_pct >= 0 ? 'higher' : 'lower'}** — ${changeLabel(ov, false)}.\n\nCheck:\n• Water heater / heating\n• Air conditioning\n• Standby devices\n\nLive power now: **${ov.live_kw.toFixed(2)} kW**. If it persists, use the Report tab.`
      } else {
        text = sq
          ? `✅ Konsumi yt duket **normal** për ${ov.district} — ${ov.month_kwh.toFixed(0)} kWh këtë muaj (${changeLabel(ov, true)}).\n\nSkor rreziku matësi: ${Math.round(ov.risk_score)}/100 — nën pragu e alarmit.`
          : `✅ Your usage looks **normal** for ${ov.district} — ${ov.month_kwh.toFixed(0)} kWh this month (${changeLabel(ov, false)}).\n\nMeter risk score: ${Math.round(ov.risk_score)}/100 — below alert threshold.`
      }
      break

    case 'theft':
      text = sq
        ? `🚨 **Raporto vjedhjen:**\n1. Hap skedën **Raporto**\n2. Zgjidh llojin (manipulim matësi, lidhje ilegale, bypass)\n3. Shto përshrim + foto\n4. Dërgo — mund të jetë **anonim**\n\nOperatori e merr brenda 24–48 orëve. Në ${ov.district} ka monitorim aktiv të rrjetit.`
        : `🚨 **Report theft:**\n1. Open the **Report** tab\n2. Choose type (meter tampering, illegal connection, bypass)\n3. Add description + photos\n4. Submit — can be **anonymous**\n\nThe operator receives it within 24–48 hours. ${ov.district} has active grid monitoring.`
      break

    case 'co2':
      text = sq
        ? `🌿 Gjurma e parashikuar: **${ov.co2_kg.toFixed(0)} kg CO₂** këtë muaj (${ov.predicted_month_kwh.toFixed(0)} kWh × faktori i rrjetit).\n\nUlja e konsumit me 10% kursen ~${(ov.co2_kg * 0.1).toFixed(0)} kg CO₂.`
        : `🌿 Projected footprint: **${ov.co2_kg.toFixed(0)} kg CO₂** this month (${ov.predicted_month_kwh.toFixed(0)} kWh × grid factor).\n\nCutting usage by 10% saves ~${(ov.co2_kg * 0.1).toFixed(0)} kg CO₂.`
      break

    case 'heating':
      text = sq
        ? `🔥 **Ngrohja** zakonisht përbën ~28% të faturës.\n\nKëshilla:\n• Ul termostatin me 1°C → ~6% kursim\n• Izolo dritaret e vjetra\n• Pastro filtrat e bojlerit\n\nKonsumi yt: ${ov.month_kwh.toFixed(0)} kWh — ${ov.anomaly ? 'vlerëso ngrohjen si shkak i rritjes' : 'ngrohja duket në normë'}.`
        : `🔥 **Heating** is typically ~28% of your bill.\n\nTips:\n• Lower thermostat 1°C → ~6% savings\n• Seal old windows\n• Service water heater filters\n\nYour usage: ${ov.month_kwh.toFixed(0)} kWh — ${ov.anomaly ? 'consider heating as cause of the spike' : 'heating looks in range'}.`
      break

    case 'cooling':
      text = sq
        ? `❄️ **Kondicioneri** mund të përbëjë ~28% të konsumit veror.\n\n• Vendos 24°C, jo më poshtë\n• Pastro filtrat çdo muaj\n• Mbyll dritaret kur punon AC\n\nFuqia live: ${ov.live_kw.toFixed(2)} kW tani.`
        : `❄️ **AC** can be ~28% of summer use.\n\n• Set to 24°C, not lower\n• Clean filters monthly\n• Close windows when AC runs\n\nLive power: ${ov.live_kw.toFixed(2)} kW right now.`
      break

    case 'live_power':
      text = sq
        ? `⚡ **Fuqia live tani:** ${ov.live_kw.toFixed(2)} kW\n• Sot: ${ov.today_kwh.toFixed(1)} kWh\n• Këtë muaj: ${ov.month_kwh.toFixed(0)} kWh\n\nVlera llogaritet nga kurbës 24-orëshe e ngarkesës — jo matje e rastësishme.`
        : `⚡ **Live power now:** ${ov.live_kw.toFixed(2)} kW\n• Today: ${ov.today_kwh.toFixed(1)} kWh\n• This month: ${ov.month_kwh.toFixed(0)} kWh\n\nValue is derived from the 24h load curve — not a random reading.`
      break

    case 'compare':
      text = sq
        ? `📈 **Krahasim mujor:**\n• Këtë muaj: ${ov.month_kwh.toFixed(0)} kWh\n• Muaji i kaluar: ${ov.prev_month_kwh.toFixed(0)} kWh\n• Ndryshimi: ${changeLabel(ov, true)}\n• Fatura e parashikuar: ${fmtBill(ov)}`
        : `📈 **Monthly comparison:**\n• This month: ${ov.month_kwh.toFixed(0)} kWh\n• Last month: ${ov.prev_month_kwh.toFixed(0)} kWh\n• Change: ${changeLabel(ov, false)}\n• Predicted bill: ${fmtBill(ov)}`
      break

    case 'tariff':
      text = sq
        ? `💰 Tarifa: **${TARIFF} ALL/kWh** (rezidenciale).\n\nMe ${ov.month_kwh.toFixed(0)} kWh këtë muaj → ~${Math.round(ov.month_kwh * TARIFF).toLocaleString()} ALL (pa taksa).\nFatura e parashikuar e plotë: ${fmtBill(ov)}.`
        : `💰 Tariff: **${TARIFF} ALL/kWh** (residential).\n\nAt ${ov.month_kwh.toFixed(0)} kWh this month → ~${Math.round(ov.month_kwh * TARIFF).toLocaleString()} ALL (excl. fees).\nFull predicted bill: ${fmtBill(ov)}.`
      break

    case 'breakdown':
      text = sq
        ? `📊 **Ku shkon energjia** (vlerësim):\n• Ndriçimi ~10%\n• Pajisjet ~22%\n• Ngrohja ~28%\n• Ftohja/AC ~28%\n• Të dyshimtë ~${ov.anomaly ? '12%' : '2%'}\n\nShiko grafikun pie te Kreu për detaje.`
        : `📊 **Where energy goes** (estimate):\n• Lighting ~10%\n• Appliances ~22%\n• Heating ~28%\n• Cooling/AC ~28%\n• Suspicious ~${ov.anomaly ? '12%' : '2%'}\n\nSee the pie chart on Home for details.`
      break

    case 'district':
      text = sq
        ? `📍 Je në **${ov.district}** (${ov.segment}).\n\nKonsumi yt: ${ov.month_kwh.toFixed(0)} kWh/muaj.\n${ov.anomaly ? 'Konsumi yt është mbi mesataren e zonës — inspektori mund ta shqyrtojë.' : 'Je brenda profilit tipik të zonës.'}`
        : `📍 You're in **${ov.district}** (${ov.segment}).\n\nYour usage: ${ov.month_kwh.toFixed(0)} kWh/month.\n${ov.anomaly ? 'Your usage is above the area average — an inspector may review it.' : "You're within the typical profile for your area."}`
      break

    case 'help':
      text = sq
        ? `Mund të më pyesësh për:\n• 💰 Faturën dhe tarifën\n• 📊 Konsumin dhe krahasimin\n• 💡 Këshilla kursimi\n• ⚡ Fuqinë live (kW)\n• 🚨 Raportimin e vjedhjes\n• 🌿 Gjurmën e karbonit\n\nProvo një nga sugjerimet më poshtë!`
        : `You can ask me about:\n• 💰 Bill & tariff\n• 📊 Usage & comparison\n• 💡 Saving tips\n• ⚡ Live power (kW)\n• 🚨 Reporting theft\n• 🌿 Carbon footprint\n\nTry a suggestion below!`
      break

    case 'thanks':
      text = sq
        ? `S'ka përse, ${first}! Jam këtu kur të duhet. ⚡`
        : `You're welcome, ${first}! I'm here whenever you need. ⚡`
      break

    default:
      text = sq
        ? `${first}, bazuar në të dhënat e tua:\n• ${ov.month_kwh.toFixed(0)} kWh këtë muaj · ${changeLabel(ov, true)}\n• Fatura e parashikuar: ${fmtBill(ov)}\n• Live: ${ov.live_kw.toFixed(2)} kW\n\nPyet për faturën, kursimet, konsumin ose vjedhjen — ose prek një sugjerim.`
        : `${first}, based on your data:\n• ${ov.month_kwh.toFixed(0)} kWh this month · ${changeLabel(ov, false)}\n• Predicted bill: ${fmtBill(ov)}\n• Live: ${ov.live_kw.toFixed(2)} kW\n\nAsk about your bill, savings, usage, or theft — or tap a suggestion.`
      break
  }

  return { text: text.replace(/\*\*/g, ''), intent, suggestions: suggestionsFor(intent, lang, ov) }
}

function suggestionsFor(intent: AssistantIntent, lang: Lang, ov: CitizenOverview): string[] {
  const sq = lang === 'sq'
  const pool: Record<AssistantIntent, string[]> = {
    greeting: sq
      ? ['Sa do të jetë fatura?', 'A është konsumi normal?', 'Si kursej energji?']
      : ['What will my bill be?', 'Is my usage normal?', 'How can I save energy?'],
    bill: sq
      ? ['Krahaso me muajin e kaluar', 'Sa është tarifa?', 'Si kursej energji?']
      : ['Compare to last month', 'What is the tariff?', 'How can I save?'],
    savings: sq
      ? ['Sa do të jetë fatura?', 'A është konsumi normal?', 'Fuqia live tani?']
      : ['What will my bill be?', 'Is usage normal?', 'Live power now?'],
    usage: sq
      ? [ov.anomaly ? 'Si raportoj vjedhjen?' : 'Si kursej energji?', 'Sa do të jetë fatura?', 'Krahaso muajin']
      : [ov.anomaly ? 'How do I report theft?' : 'How can I save?', 'What will my bill be?', 'Compare months'],
    theft: sq
      ? ['A është konsumi im normal?', 'Sa do të jetë fatura?', 'Si kursej energji?']
      : ['Is my usage normal?', 'What will my bill be?', 'How can I save?'],
    co2: sq
      ? ['Si kursej energji?', 'Sa do të jetë fatura?', 'Konsumi im']
      : ['How can I save?', 'What will my bill be?', 'My usage'],
    heating: sq
      ? ['Si kursej energji?', 'Sa do të jetë fatura?', 'Fuqia live']
      : ['How can I save?', 'Bill estimate?', 'Live power'],
    cooling: sq
      ? ['Si kursej energji?', 'Konsumi normal?', 'Fatura']
      : ['Saving tips?', 'Normal usage?', 'Bill'],
    live_power: sq
      ? ['Sa do të jetë fatura?', 'Konsumi sot', 'Si kursej?']
      : ['Bill estimate?', "Today's usage", 'Save energy?'],
    compare: sq
      ? ['Si kursej energji?', 'Sa është tarifa?', 'Raporto vjedhjen']
      : ['Saving tips?', 'Tariff?', 'Report theft'],
    tariff: sq
      ? ['Sa do të jetë fatura?', 'Krahaso muajin', 'Këshilla kursimi']
      : ['Bill estimate?', 'Compare months', 'Saving tips'],
    breakdown: sq
      ? ['Si kursej energji?', 'Ngrohja', 'Kondicioneri']
      : ['Save energy?', 'Heating tips', 'AC tips'],
    district: sq
      ? ['A është konsumi normal?', 'Fatura ime', 'Si raportoj vjedhjen?']
      : ['Is usage normal?', 'My bill', 'Report theft?'],
    help: sq
      ? ['Sa do të jetë fatura?', 'Si kursej energji?', 'Si raportoj vjedhjen?']
      : ['What will my bill be?', 'How can I save?', 'How do I report theft?'],
    thanks: sq
      ? ['Si kursej energji?', 'Fatura ime', 'Konsumi normal?']
      : ['Save energy?', 'My bill', 'Normal usage?'],
    unknown: sq
      ? ['Sa do të jetë fatura?', 'Si kursej energji?', 'A është konsumi normal?', 'Si raportoj vjedhjen?']
      : ['What will my bill be?', 'How can I save energy?', 'Is my usage normal?', 'How do I report theft?'],
  }
  return pool[intent] ?? pool.unknown
}

export function greetingMessage(lang: Lang, userName: string, ov: CitizenOverview): string {
  return assistantReply({ lang, message: 'hello', ov, userName }).text
}
