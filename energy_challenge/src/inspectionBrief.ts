/** Shareable inspection / case brief for field teams. */
import type { CaseAnalysis } from './api'
import type { Case } from './data'
import { bandFor } from './theme'
import type { Lang } from './i18n'

export function buildCaseBrief(
  c: Case,
  analysis: CaseAnalysis | null,
  lang: Lang,
  opts?: { gps?: string; photoCount?: number; outcome?: string; notes?: string },
): string {
  const band = bandFor(c.risk_score)
  const sq = lang === 'sq'
  const lines: string[] = [
    '━━━━━━━━━━━━━━━━━━━━━━',
    sq ? 'VOLTGUARD · RAPORT INSPECTIMI' : 'VOLTGUARD · INSPECTION BRIEF',
    '━━━━━━━━━━━━━━━━━━━━━━',
    '',
    `${c.name} (${c.id})`,
    `${c.district} · ${c.segment} · ${c.feeder_id}`,
    '',
    sq ? 'RREZIKU' : 'RISK',
    `  ${Math.round(c.risk_score)}/100 · ${band.toUpperCase()}`,
    `  ${sq ? 'Probabilitet mashtrimi' : 'Fraud probability'}: ${(c.fraud_probability * 100).toFixed(0)}%`,
    `  ${sq ? 'Faktor kryesor' : 'Primary factor'}: ${c.primary_factor || '—'}`,
  ]

  if (analysis?.explanations?.length) {
    lines.push('', sq ? 'SHPJEGIME AI' : 'AI EXPLANATIONS')
    analysis.explanations.slice(0, 5).forEach((e) => lines.push(`  • ${e}`))
  }

  if (analysis?.peer_percentile) {
    lines.push(
      '',
      sq ? 'KRAHASIM ME FQINJËT' : 'PEER BENCHMARK',
      `  ${analysis.peer_percentile.message}`,
      `  Percentile: ${analysis.peer_percentile.percentile}%`,
    )
  }

  if (analysis?.district_context?.message) {
    lines.push('', sq ? 'KONTEKSTI I ZONËS' : 'DISTRICT CONTEXT', `  ${analysis.district_context.message}`)
  }

  if (analysis?.analysis?.events?.length) {
    lines.push('', sq ? 'NGJARJE TË DETEKTUARA' : 'DETECTED EVENTS')
    analysis.analysis.events.slice(0, 4).forEach((ev) => lines.push(`  • ${ev.message}`))
  }

  if (opts?.gps) {
    lines.push('', sq ? 'LOKACIONI I TERRENIT' : 'FIELD LOCATION', `  ${opts.gps}`)
  }
  if (opts?.photoCount) {
    lines.push(`  ${sq ? 'Foto të kapura' : 'Photos captured'}: ${opts.photoCount}`)
  }
  if (opts?.outcome) {
    lines.push('', sq ? 'REZULTATI' : 'OUTCOME', `  ${opts.outcome}`)
  }
  if (opts?.notes?.trim()) {
    lines.push('', sq ? 'SHËNIME' : 'NOTES', `  ${opts.notes.trim()}`)
  }

  lines.push('', '— VoltGuard AI · junction2', new Date().toLocaleString())
  return lines.join('\n')
}
