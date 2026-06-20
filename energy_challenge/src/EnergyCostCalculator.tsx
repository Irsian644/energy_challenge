/**
 * Energy Cost Calculator — appliance library, live math, compare mode & AI tips.
 */
import { useMemo, useState } from 'react'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import * as H from './haptics'
import { type Lang } from './i18n'
import { colors, radius } from './theme'
import { FadeSlide, GlassCard, Icon, type IconName } from './ui'

export interface AppliancePreset {
  id: string
  watts: number
  icon: IconName
  en: string
  sq: string
  category: 'green' | 'yellow' | 'orange' | 'red'
}

export const APPLIANCE_PRESETS: AppliancePreset[] = [
  { id: 'led', watts: 10, icon: 'sun', en: 'LED Light Bulb', sq: 'Llambë LED', category: 'green' },
  { id: 'router', watts: 12, icon: 'wifi', en: 'Wi-Fi Router', sq: 'Router Wi-Fi', category: 'green' },
  { id: 'laptop', watts: 65, icon: 'monitor', en: 'Laptop', sq: 'Laptop', category: 'yellow' },
  { id: 'tv', watts: 120, icon: 'tv', en: 'Television', sq: 'Televizor', category: 'yellow' },
  { id: 'console', watts: 180, icon: 'cpu', en: 'Gaming Console', sq: 'Konsolë lojërash', category: 'yellow' },
  { id: 'desktop', watts: 200, icon: 'hard-drive', en: 'Desktop Computer', sq: 'Kompjuter desktop', category: 'yellow' },
  { id: 'fridge', watts: 150, icon: 'box', en: 'Refrigerator', sq: 'Frigorifer', category: 'orange' },
  { id: 'washer', watts: 500, icon: 'refresh-cw', en: 'Washing Machine', sq: 'Lavatriçe', category: 'orange' },
  { id: 'dish', watts: 1800, icon: 'layers', en: 'Dishwasher', sq: 'Enëlarëse', category: 'orange' },
  { id: 'microwave', watts: 1000, icon: 'zap', en: 'Microwave', sq: 'Mikrovalë', category: 'orange' },
  { id: 'oven', watts: 2400, icon: 'thermometer', en: 'Electric Oven', sq: 'Furrë elektrike', category: 'red' },
  { id: 'heater', watts: 2000, icon: 'thermometer', en: 'Electric Heater', sq: 'Ngrohës elektrik', category: 'red' },
  { id: 'ac', watts: 1500, icon: 'wind', en: 'Air Conditioner', sq: 'Kondicioner', category: 'red' },
  { id: 'water', watts: 4000, icon: 'droplet', en: 'Water Heater', sq: 'Bojler uji', category: 'red' },
]

const TIER_COLOR = {
  green: '#3FB37E',
  yellow: '#E0B057',
  orange: '#F08A3C',
  red: '#E5564B',
}

export interface CalcResult {
  id: string
  name: string
  watts: number
  hours: number
  days: number
  price: number
  dailyKwh: number
  weeklyKwh: number
  monthlyKwh: number
  yearlyKwh: number
  dailyCost: number
  weeklyCost: number
  monthlyCost: number
  yearlyCost: number
  tier: keyof typeof TIER_COLOR
  icon: IconName
}

function tierFor(monthlyCost: number): CalcResult['tier'] {
  if (monthlyCost < 400) return 'green'
  if (monthlyCost < 1200) return 'yellow'
  if (monthlyCost < 3500) return 'orange'
  return 'red'
}

function compute(
  id: string,
  name: string,
  watts: number,
  hours: number,
  days: number,
  price: number,
  icon: IconName,
): CalcResult {
  const dailyKwh = (watts / 1000) * hours
  const weeklyKwh = dailyKwh * days
  const monthlyKwh = weeklyKwh * 4.345
  const yearlyKwh = monthlyKwh * 12
  const dailyCost = dailyKwh * price
  const weeklyCost = weeklyKwh * price
  const monthlyCost = monthlyKwh * price
  const yearlyCost = yearlyKwh * price
  return {
    id,
    name,
    watts,
    hours,
    days,
    price,
    dailyKwh,
    weeklyKwh,
    monthlyKwh,
    yearlyKwh,
    dailyCost,
    weeklyCost,
    monthlyCost,
    yearlyCost,
    tier: tierFor(monthlyCost),
    icon,
  }
}

function insight(r: CalcResult, sharePct: number, lang: Lang): string {
  const sq = lang === 'sq'
  const save2h = compute(r.id, r.name, r.watts, Math.max(0, r.hours - 2), r.days, r.price, r.icon)
  const saveAmt = Math.round(r.monthlyCost - save2h.monthlyCost)
  if (sharePct >= 30) {
    return sq
      ? `Kjo pajisje përbën ~${Math.round(sharePct)}% të kostos mujore. Ul përdorimin me 2 orë/ditë për të kursyer ~${saveAmt} ALL/muaj.`
      : `This appliance accounts for ~${Math.round(sharePct)}% of monthly costs. Reduce usage by 2 h/day to save ~${saveAmt} ALL/month.`
  }
  if (r.tier === 'red' || r.tier === 'orange') {
    return sq
      ? `Konsidero zëvendësim me model A+++ ose përdor timer për të ulur koston me ~15%.`
      : `Consider an A+++ replacement or a smart timer to cut costs by ~15%.`
  }
  return sq
    ? `Konsum i moderuar — mbaje në oraret me tarifë të ulët për kursime shtesë.`
    : `Moderate draw — run during off-peak hours for extra savings.`
}

export default function EnergyCostCalculator({
  lang,
  defaultPrice = 14,
  currency = 'ALL',
}: {
  lang: Lang
  defaultPrice?: number
  currency?: string
}) {
  const sq = lang === 'sq'
  const [name, setName] = useState('')
  const [watts, setWatts] = useState('120')
  const [hours, setHours] = useState('4')
  const [days, setDays] = useState('7')
  const [price, setPrice] = useState(String(defaultPrice))
  const [compare, setCompare] = useState<CalcResult[]>([])

  const active = useMemo(() => {
    const w = parseFloat(watts) || 0
    const h = parseFloat(hours) || 0
    const d = parseFloat(days) || 0
    const p = parseFloat(price) || defaultPrice
    if (w <= 0 || h <= 0) return null
    return compute('custom', name.trim() || (sq ? 'Pajisja ime' : 'My appliance'), w, h, d, p, 'zap')
  }, [watts, hours, days, price, name, defaultPrice, sq])

  const allItems = active ? [active, ...compare.filter((c) => c.id !== 'custom')] : compare
  const totalMonthly = allItems.reduce((s, c) => s + c.monthlyCost, 0)

  const addToCompare = () => {
    if (!active) return
    H.tap()
    setCompare((prev) => {
      const next = prev.filter((c) => c.id !== active.id)
      if (next.length >= 3) next.shift()
      return [...next, { ...active, id: `${active.id}-${Date.now()}` }]
    })
  }

  const pickPreset = (p: AppliancePreset) => {
    H.tap()
    setName(sq ? p.sq : p.en)
    setWatts(String(p.watts))
  }

  const mostExpensive = allItems.length
    ? allItems.reduce((a, b) => (b.monthlyCost > a.monthlyCost ? b : a))
    : null

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{sq ? 'Kalkulatori i kostos' : 'Energy Cost Calculator'}</Text>
      <Text style={styles.sub}>
        {sq ? 'Llogarit koston e çdo pajisjeje dhe krahaso ato.' : 'Calculate and compare appliance operating costs.'}
      </Text>

      {/* Preset library */}
      <FadeSlide delay={0.05}>
        <GlassCard pad={14}>
          <Text style={styles.cardLabel}>{sq ? 'Pajisje të zakonshme' : 'Common appliances'}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
            {APPLIANCE_PRESETS.map((p) => (
              <Pressable key={p.id} onPress={() => pickPreset(p)} style={[styles.presetChip, { borderColor: TIER_COLOR[p.category] + '44' }]}>
                <Icon name={p.icon} size={16} color={TIER_COLOR[p.category]} />
                <Text style={styles.presetText} numberOfLines={1}>{sq ? p.sq : p.en}</Text>
                <Text style={[styles.presetW, { color: TIER_COLOR[p.category] }]}>{p.watts}W</Text>
              </Pressable>
            ))}
          </ScrollView>
        </GlassCard>
      </FadeSlide>

      {/* Inputs */}
      <FadeSlide delay={0.1}>
        <GlassCard>
          <Text style={styles.cardLabel}>{sq ? 'Të dhënat e pajisjes' : 'Appliance details'}</Text>
          <Field label={sq ? 'Emri' : 'Name'} value={name} onChange={setName} placeholder={sq ? 'p.sh. Kondicioner' : 'e.g. Air conditioner'} />
          <View style={styles.row2}>
            <Field label="Watts" value={watts} onChange={setWatts} keyboard="numeric" />
            <Field label={sq ? 'Orë/ditë' : 'Hours/day'} value={hours} onChange={setHours} keyboard="numeric" />
          </View>
          <View style={styles.row2}>
            <Field label={sq ? 'Ditë/javë' : 'Days/week'} value={days} onChange={setDays} keyboard="numeric" />
            <Field label={sq ? 'Çmimi/kWh' : 'Price/kWh'} value={price} onChange={setPrice} keyboard="numeric" suffix={currency} />
          </View>
          {active && (
            <Pressable onPress={addToCompare} style={styles.compareBtn}>
              <Icon name="plus" size={16} color="#ffffff" />
              <Text style={styles.compareBtnText}>{sq ? 'Shto në krahasim' : 'Add to compare'}</Text>
            </Pressable>
          )}
        </GlassCard>
      </FadeSlide>

      {/* Results */}
      {active && (
        <FadeSlide delay={0.15}>
          <GlassCard style={{ borderColor: TIER_COLOR[active.tier] + '55', borderWidth: 1.5 }}>
            <View style={styles.resultHead}>
              <View style={[styles.tierIcon, { backgroundColor: TIER_COLOR[active.tier] + '18' }]}>
                <Icon name={active.icon} size={22} color={TIER_COLOR[active.tier]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.resultName}>{active.name}</Text>
                <Text style={styles.resultMeta}>{active.watts}W · {active.hours}h · {active.days}d/w</Text>
              </View>
              {active.tier === 'red' && <Icon name="alert-triangle" size={20} color={TIER_COLOR.red} />}
            </View>

            <View style={styles.grid4}>
              <Metric label={sq ? 'Ditor' : 'Daily'} kwh={active.dailyKwh} cost={active.dailyCost} currency={currency} />
              <Metric label={sq ? 'Javor' : 'Weekly'} kwh={active.weeklyKwh} cost={active.weeklyCost} currency={currency} />
              <Metric label={sq ? 'Mujor' : 'Monthly'} kwh={active.monthlyKwh} cost={active.monthlyCost} currency={currency} highlight />
              <Metric label={sq ? 'Vjetor' : 'Yearly'} kwh={active.yearlyKwh} cost={active.yearlyCost} currency={currency} />
            </View>

            <CostBars items={allItems.length > 1 ? allItems : [active]} currency={currency} lang={lang} />

            <View style={[styles.insightBox, { backgroundColor: TIER_COLOR[active.tier] + '12' }]}>
              <Icon name="zap" size={15} color={TIER_COLOR[active.tier]} />
              <Text style={styles.insightText}>
                {insight(active, totalMonthly > 0 ? (active.monthlyCost / totalMonthly) * 100 : 100, lang)}
              </Text>
            </View>
          </GlassCard>
        </FadeSlide>
      )}

      {/* Compare list */}
      {compare.length > 0 && (
        <FadeSlide delay={0.2}>
          <GlassCard>
            <Text style={styles.cardLabel}>{sq ? 'Krahasimi' : 'Comparison'}</Text>
            {compare.map((c) => (
              <View key={c.id} style={styles.compareRow}>
                <View style={[styles.dot, { backgroundColor: TIER_COLOR[c.tier] }]} />
                <Text style={{ flex: 1, fontWeight: '700', color: colors.text, fontSize: 13 }} numberOfLines={1}>{c.name}</Text>
                <Text style={{ fontWeight: '800', color: TIER_COLOR[c.tier] }}>{Math.round(c.monthlyCost)} {currency}</Text>
              </View>
            ))}
            {mostExpensive && (
              <View style={styles.warnLine}>
                <Icon name="alert-circle" size={13} color={colors.high} />
                <Text style={{ color: colors.high, fontWeight: '700', fontSize: 12 }}>
                  {sq ? 'Më e shtrenjta:' : 'Most expensive:'} {mostExpensive.name}
                </Text>
              </View>
            )}
          </GlassCard>
        </FadeSlide>
      )}
    </View>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboard,
  suffix,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  keyboard?: 'numeric' | 'default'
  suffix?: string
}) {
  return (
    <View style={{ marginBottom: 10, flex: 1 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.fieldBox}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.muted2}
          keyboardType={keyboard ?? 'default'}
          style={styles.fieldInput}
        />
        {suffix && <Text style={styles.fieldSuffix}>{suffix}</Text>}
      </View>
    </View>
  )
}

function Metric({
  label,
  kwh,
  cost,
  currency,
  highlight,
}: {
  label: string
  kwh: number
  cost: number
  currency: string
  highlight?: boolean
}) {
  return (
    <View style={[styles.metric, highlight && styles.metricHi]}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricKwh}>{kwh.toFixed(2)} kWh</Text>
      <Text style={[styles.metricCost, highlight && { color: colors.accent }]}>{Math.round(cost)} {currency}</Text>
    </View>
  )
}

function CostBars({ items, currency, lang }: { items: CalcResult[]; currency: string; lang: Lang }) {
  const sq = lang === 'sq'
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('monthly')
  const costOf = (item: CalcResult) =>
    period === 'daily' ? item.dailyCost : period === 'weekly' ? item.weeklyCost : item.monthlyCost
  const max = Math.max(...items.map(costOf), 1)
  const tabs: { key: typeof period; label: string }[] = [
    { key: 'daily', label: sq ? 'Ditor' : 'Daily' },
    { key: 'weekly', label: sq ? 'Javor' : 'Weekly' },
    { key: 'monthly', label: sq ? 'Mujor' : 'Monthly' },
  ]
  return (
    <View style={{ marginTop: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <Text style={styles.cardLabel}>{items.length > 1 ? (sq ? 'Krahasimi i kostos' : 'Cost comparison') : sq ? 'Profili i kostos' : 'Cost profile'}</Text>
        <View style={styles.periodTabs}>
          {tabs.map((tab) => (
            <Pressable key={tab.key} onPress={() => { H.tap(); setPeriod(tab.key) }} style={[styles.periodTab, period === tab.key && styles.periodTabActive]}>
              <Text style={{ fontSize: 10, fontWeight: '800', color: period === tab.key ? '#ffffff' : colors.muted }}>{tab.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {items.map((item) => (
        <Bar key={item.id} label={item.name} pct={costOf(item) / max} color={TIER_COLOR[item.tier]} value={`${Math.round(costOf(item))} ${currency}`} />
      ))}
    </View>
  )
}

function Bar({ label, pct, color, value }: { label: string; pct: number; color: string; value: string }) {
  return (
    <View style={{ marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
        <Text style={{ fontSize: 11, color: colors.muted, fontWeight: '600' }} numberOfLines={1}>{label}</Text>
        <Text style={{ fontSize: 11, fontWeight: '800', color }}>{value}</Text>
      </View>
      <View style={styles.barTrack}>
        <View style={{ height: '100%', width: `${Math.round(pct * 100)}%`, borderRadius: 999, backgroundColor: color }} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  title: { fontSize: 19, fontWeight: '800', color: colors.text },
  sub: { fontSize: 12.5, color: colors.muted, marginTop: -4, marginBottom: 4 },
  cardLabel: { fontSize: 12, fontWeight: '700', color: colors.muted, marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.4 },
  presetChip: {
    width: 108,
    padding: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    backgroundColor: colors.surfaceSoft,
    gap: 4,
  },
  presetText: { fontSize: 11, fontWeight: '700', color: colors.text },
  presetW: { fontSize: 10, fontWeight: '800' },
  row2: { flexDirection: 'row', gap: 10 },
  fieldLabel: { fontSize: 11, fontWeight: '600', color: colors.muted, marginBottom: 4 },
  fieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
  },
  fieldInput: { flex: 1, paddingVertical: 11, color: colors.text, fontSize: 14, fontWeight: '600' },
  fieldSuffix: { fontSize: 11, color: colors.muted, fontWeight: '700' },
  compareBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    borderRadius: radius.lg,
    paddingVertical: 12,
  },
  compareBtnText: { color: '#ffffff', fontWeight: '800', fontSize: 13 },
  resultHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  tierIcon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  resultName: { fontSize: 16, fontWeight: '800', color: colors.text },
  resultMeta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  grid4: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: {
    width: '48%',
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metricHi: { borderColor: colors.accent + '44', backgroundColor: colors.accentSoft },
  metricLabel: { fontSize: 10, fontWeight: '700', color: colors.muted, textTransform: 'uppercase' },
  metricKwh: { fontSize: 13, fontWeight: '700', color: colors.text, marginTop: 4 },
  metricCost: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: 2 },
  insightBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', padding: 12, borderRadius: radius.md, marginTop: 12 },
  insightText: { flex: 1, fontSize: 12.5, lineHeight: 18, color: colors.text, fontWeight: '500' },
  compareRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  dot: { width: 8, height: 8, borderRadius: 4 },
  warnLine: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  barTrack: { height: 8, backgroundColor: colors.surfaceMuted, borderRadius: 999, overflow: 'hidden' },
  periodTabs: { flexDirection: 'row', backgroundColor: colors.surfaceMuted, borderRadius: 999, padding: 3, gap: 2 },
  periodTab: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999 },
  periodTabActive: { backgroundColor: colors.accent },
})
