import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import { isOnline } from './api'
import {
  countQueueByStatus,
  enqueueFieldUpload,
  flushFieldQueue,
  getFieldLastSync,
  getFieldQueue,
  getFieldTasks,
  saveFieldTasks,
  SEED_MESSAGES,
  type FieldTask,
} from './fieldTeamData'
import { buildDailyAgenda, agendaToRouteStops } from './fieldBridge'
import { getUnreadCount, subscribeNotifications } from './notifications'
import { formatLastSync } from './offlineSync'
import * as H from './haptics'
import { timeGreeting } from './humanize'
import { useThemeSafe } from './ThemeContext'
import { makeT, type Key, type Lang } from './i18n'
import type { Session } from './store'
import { colors, gradients, radius, shadow } from './theme'
import {
  FadeSlide,
  FloatingTabBar,
  GlassCard,
  GlowButton,
  Icon,
  type IconName,
  Pill,
  ScreenHeader,
  SectionHeader,
  SkeletonCard,
} from './ui'
import RouteTimelinePanel from './RouteTimelinePanel'
import EvidenceCapture from './EvidenceCapture'
import FieldTeamHeroPanel from './FieldTeamHeroPanel'
import { FieldAlertCard } from './FieldAlertCard'
import { SwipeableRow, InspectionSheet, QuickActionsMenu } from './FieldInteractions'
import type { CapturedPhoto, GpsStamp } from './inspectionEvidence'

type Tab = 'home' | 'tasks' | 'inspect' | 'route' | 'sync'

const PRIORITY_COLOR = {
  critical: colors.critical,
  high: colors.high,
  medium: colors.medium,
  low: colors.low,
}

export default function FieldTeamMain({
  lang,
  setLang,
  session,
  onSwitchRole,
  onLogout,
}: {
  lang: Lang
  setLang: (l: Lang) => void
  session: Session
  onSwitchRole: () => void
  onLogout: () => void
}) {
  const insets = useSafeAreaInsets()
  const { theme } = useThemeSafe()
  const t = useMemo(() => makeT(lang), [lang])
  const [tab, setTab] = useState<Tab>('home')
  const [online, setOnline] = useState(false)
  const [tasks, setTasks] = useState<FieldTask[]>([])
  const [selected, setSelected] = useState<FieldTask | null>(null)
  const [queueLen, setQueueLen] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [syncBusy, setSyncBusy] = useState(false)
  const [notes, setNotes] = useState('')
  const [capturedPhotos, setCapturedPhotos] = useState<CapturedPhoto[]>([])
  const [gps, setGps] = useState<GpsStamp | null>(null)
  const [checklist, setChecklist] = useState([false, false, false, false])

  const [syncFailed, setSyncFailed] = useState(0)
  const [notifBadge, setNotifBadge] = useState(0)
  const [sheetTask, setSheetTask] = useState<FieldTask | null>(null)
  const [qaTask, setQaTask] = useState<FieldTask | null>(null)
  const [loaded, setLoaded] = useState(false)
  const openMaps = (task: FieldTask) => {
    H.tap()
    Linking.openURL(`https://www.openstreetmap.org/?mlat=${task.lat}&mlon=${task.lon}#map=17/${task.lat}/${task.lon}`).catch(() => {})
  }

  const load = useCallback(async () => {
    setTasks(await getFieldTasks())
    setLoaded(true)
    const queue = await getFieldQueue()
    setQueueLen(queue.length)
    setSyncFailed(countQueueByStatus(queue).failed)
    setOnline(await isOnline())
    void getUnreadCount('field_team').then(setNotifBadge)
  }, [])

  useEffect(() => {
    void load()
    return subscribeNotifications(() => {
      void load()
    })
  }, [load])

  const updateTask = async (id: string, patch: Partial<FieldTask>) => {
    const next = tasks.map((x) => (x.id === id ? { ...x, ...patch } : x))
    setTasks(next)
    await saveFieldTasks(next)
    if (selected?.id === id) setSelected({ ...selected, ...patch })
    H.tap()
  }

  /** On-site verdict on an AI fraud alert — records verdict + timestamp, queues a report. */
  const setVerdict = async (id: string, verdict: 'fraud' | 'safe') => {
    const task = tasks.find((x) => x.id === id)
    if (!task?.fraud) return
    verdict === 'fraud' ? H.warn() : H.success()
    const at = new Date().toLocaleString()
    const next = tasks.map((x) =>
      x.id === id ? { ...x, status: 'completed' as const, fraud: { ...x.fraud!, verdict, verdictAt: at } } : x,
    )
    setTasks(next)
    await saveFieldTasks(next)
    if (selected?.id === id) setSelected(next.find((x) => x.id === id) ?? null)
    await enqueueFieldUpload({ taskId: id, kind: 'report', label: `verdict:${verdict}` })
    setQueueLen((await getFieldQueue()).length)
  }

  const onRefresh = async () => {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }

  const sync = async () => {
    setSyncBusy(true)
    const result = await flushFieldQueue()
    setQueueLen(result.remaining)
    setSyncFailed(result.failed)
    setOnline(await isOnline())
    setSyncBusy(false)
    if (result.synced > 0 && result.remaining === 0) H.success()
    else if (result.failed > 0) H.warn()
    else H.tap()
  }

  const agenda = useMemo(() => buildDailyAgenda(tasks), [tasks])
  const routeStops = useMemo(() => agendaToRouteStops(agenda), [agenda])
  const pending = tasks.filter((x) => x.status === 'pending').length

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
      <LinearGradient colors={theme.gradients.fieldTeam} style={StyleSheet.absoluteFill} />
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      <View style={[styles.app, { paddingTop: insets.top }]}>
        {tab === 'home' ? (
          <HomeTab t={t} lang={lang} setLang={setLang} session={session} tasks={tasks} agenda={agenda} online={online} onSwitchRole={onSwitchRole} onLogout={onLogout} refreshing={refreshing} onRefresh={onRefresh} onOpenTask={(id) => { setSelected(tasks.find((x) => x.id === id) ?? null); setTab('tasks') }} />
        ) : tab === 'tasks' ? (
          <TasksTab
            t={t}
            lang={lang}
            online={online}
            loaded={loaded}
            tasks={tasks}
            selected={selected}
            setSelected={setSelected}
            onUpdate={updateTask}
            onVerdict={setVerdict}
            onStartInspect={(task) => { setSelected(task); setTab('inspect') }}
            onOpenSheet={(task) => { H.tap(); setSheetTask(task) }}
            onLongPressTask={(task) => { H.warn(); setQaTask(task) }}
            onMarkReviewed={(task) => { void updateTask(task.id, { status: 'completed' }) }}
            onMap={(task) => { H.tap(); Linking.openURL(`https://www.openstreetmap.org/?mlat=${task.lat}&mlon=${task.lon}#map=17/${task.lat}/${task.lon}`).catch(() => {}) }}
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        ) : tab === 'inspect' ? (
          <InspectTab
            t={t}
            lang={lang}
            task={selected ?? tasks.find((x) => x.status === 'in_progress') ?? tasks[0] ?? null}
            notes={notes}
            setNotes={setNotes}
            capturedPhotos={capturedPhotos}
            setCapturedPhotos={setCapturedPhotos}
            gps={gps}
            setGps={setGps}
            checklist={checklist}
            setChecklist={setChecklist}
            onUpload={async (label, uri) => {
              if (!selected) return
              await enqueueFieldUpload({ taskId: selected.id, kind: 'photo', label, uri })
              setQueueLen((await getFieldQueue()).length)
              H.success()
            }}
            onReportFault={async (label) => {
              const target = selected ?? tasks.find((x) => x.status === 'in_progress') ?? tasks[0]
              if (!target) return
              H.warn()
              await enqueueFieldUpload({ taskId: target.id, kind: 'report', label })
              setQueueLen((await getFieldQueue()).length)
            }}
            onComplete={async (taskId, inspectionNotes) => {
              const patch: Partial<FieldTask> = { status: 'completed', photos: capturedPhotos.length }
              if (inspectionNotes.trim()) patch.notes = inspectionNotes.trim()
              await updateTask(taskId, patch)
              await enqueueFieldUpload({ taskId, kind: 'report', label: 'inspection_closure' })
              setQueueLen((await getFieldQueue()).length)
              H.success()
              setNotes('')
              setChecklist([false, false, false, false])
              setCapturedPhotos([])
              setGps(null)
              setTab('tasks')
            }}
          />
        ) : tab === 'route' ? (
          <RouteTab t={t} tasks={tasks} routeStops={routeStops} onSelect={(id) => { const task = tasks.find((x) => x.id === id); if (task) { setSelected(task); setTab('inspect') } }} refreshing={refreshing} onRefresh={onRefresh} />
        ) : (
          <SyncTab t={t} queueLen={queueLen} syncFailed={syncFailed} online={online} busy={syncBusy} onSync={sync} messages={SEED_MESSAGES} refreshing={refreshing} onRefresh={onRefresh} />
        )}
        <TabBar t={t} tab={tab} setTab={setTab} queueLen={queueLen} pending={pending} notifBadge={notifBadge} />
      </View>

      <InspectionSheet
        task={sheetTask}
        lang={lang}
        t={t}
        onClose={() => setSheetTask(null)}
        onStart={(id) => { void updateTask(id, { status: 'in_progress' }); setSelected(tasks.find((x) => x.id === id) ?? null); setTab('inspect') }}
        onVerdict={(id, v) => { void setVerdict(id, v) }}
        onAddPhoto={async (id) => { await enqueueFieldUpload({ taskId: id, kind: 'photo', label: 'sheet_photo.jpg' }); setQueueLen((await getFieldQueue()).length) }}
      />

      <QuickActionsMenu
        task={qaTask}
        t={t}
        onClose={() => setQaTask(null)}
        onStart={(id) => { void updateTask(id, { status: 'in_progress' }); setSelected(tasks.find((x) => x.id === id) ?? null); setTab('inspect') }}
        onVerdict={(id, v) => { void setVerdict(id, v) }}
        onMap={openMaps}
      />
    </View>
  )
}

function HomeTab({
  t, lang, setLang, session, tasks, agenda, online, onSwitchRole, onLogout, refreshing, onRefresh, onOpenTask,
}: {
  t: (k: Key) => string
  lang: Lang
  setLang: (l: Lang) => void
  session: Session
  tasks: FieldTask[]
  agenda: ReturnType<typeof buildDailyAgenda>
  online: boolean
  onSwitchRole: () => void
  onLogout: () => void
  refreshing: boolean
  onRefresh: () => void
  onOpenTask: (id: string) => void
}) {
  const active = tasks.filter((x) => x.status === 'accepted' || x.status === 'in_progress').length
  const pending = tasks.filter((x) => x.status === 'pending').length
  const done = tasks.filter((x) => x.status === 'completed').length
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 110 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.violet} />}>
      <View style={styles.hero}>
        <FieldTeamHeroPanel active={active} pending={pending} done={done} lang={lang} height={252} />
        <View style={styles.heroTopBackdrop} pointerEvents="none" />
        <View style={styles.heroTop} pointerEvents="box-none">
          <View style={styles.heroBrandCol}>
            <View style={styles.heroBrandRow}>
              <LinearGradient colors={gradients.violet} style={styles.logo}>
                <Icon name="tool" size={20} color="#fff" />
              </LinearGradient>
              <View style={styles.heroBrandText}>
                <Text style={styles.brand}>VoltGuard</Text>
                <Text style={styles.brandSub} numberOfLines={1}>{t('role_field')}</Text>
              </View>
            </View>
            <View style={styles.langToggleHero}>
              {(['en', 'sq'] as Lang[]).map((l) => (
                <TouchableOpacity key={l} onPress={() => setLang(l)} style={[styles.langBtn, lang === l && styles.langBtnActive]}>
                  <Text style={{ color: lang === l ? '#fff' : 'rgba(255,255,255,0.65)', fontSize: 11, fontWeight: '800' }}>{l.toUpperCase()}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.heroActions}>
            <Pill label={online ? t('online') : t('offline')} color={online ? colors.low : colors.muted2} />
            <TouchableOpacity onPress={onSwitchRole} style={styles.gearBtnHero}><Icon name="repeat" size={16} color="#fff" /></TouchableOpacity>
            <TouchableOpacity onPress={() => { H.warn(); onLogout() }} style={styles.gearBtnHero}><Icon name="log-out" size={16} color="#fff" /></TouchableOpacity>
          </View>
        </View>
      </View>

      <FadeSlide delay={30} style={{ paddingHorizontal: 16, marginTop: 12 }}>
        <GlassCard glow={colors.violet} glass>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[
              { label: t('ft_assigned'), value: active, color: colors.accent },
              { label: t('ft_upcoming'), value: pending, color: colors.high },
              { label: t('status_completed'), value: done, color: colors.low },
            ].map((s) => (
              <View key={s.label} style={styles.statBox}>
                <Text style={{ color: s.color, fontSize: 22, fontWeight: '800' }}>{s.value}</Text>
                <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '600', marginTop: 4 }}>{s.label}</Text>
              </View>
            ))}
          </View>
          <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '600', marginTop: 14 }}>
            {timeGreeting(lang)}, {session.name.split(' ')[0]}
          </Text>
          <Text style={{ color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 6 }}>
            {lang === 'sq'
              ? `${active} detyra aktive · ${pending} në pritje · ${done} të kryera sot.`
              : `${active} active jobs · ${pending} upcoming · ${done} completed today.`}
          </Text>
        </GlassCard>
      </FadeSlide>
      <FadeSlide delay={80} style={{ paddingHorizontal: 16, marginTop: 14 }}>
        <SectionHeader title={t('ft_agenda')} />
        {agenda.length ? agenda.slice(0, 5).map((item) => (
          <Pressable key={item.task.id} onPress={() => onOpenTask(item.task.id)}>
            <GlassCard style={{ marginBottom: 10 }} glow={PRIORITY_COLOR[item.task.priority]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.muted, fontWeight: '800' }}>#{item.order}</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>{item.eta}</Text>
              </View>
              <Text style={{ color: colors.text, fontWeight: '700', marginTop: 6 }}>{item.task.title}</Text>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>{item.task.district}</Text>
            </GlassCard>
          </Pressable>
        )) : (
          <GlassCard><Text style={{ color: colors.muted }}>{t('queue_empty')}</Text></GlassCard>
        )}
      </FadeSlide>
      <FadeSlide delay={100} style={{ paddingHorizontal: 16, marginTop: 6 }}>
        <SectionHeader title={t('ft_work_orders')} />
        {tasks.slice(0, 3).map((task) => (
          <TaskCard key={task.id} t={t} task={task} compact />
        ))}
      </FadeSlide>
    </ScrollView>
  )
}

function TasksTab({
  t, lang, online, loaded, tasks, selected, setSelected, onUpdate, onVerdict, onStartInspect, onOpenSheet, onLongPressTask, onMarkReviewed, onMap, refreshing, onRefresh,
}: {
  t: (k: Key) => string
  lang: Lang
  online: boolean
  loaded: boolean
  tasks: FieldTask[]
  selected: FieldTask | null
  setSelected: (t: FieldTask | null) => void
  onUpdate: (id: string, patch: Partial<FieldTask>) => void
  onVerdict: (id: string, v: 'fraud' | 'safe') => void
  onStartInspect: (task: FieldTask) => void
  onOpenSheet: (task: FieldTask) => void
  onLongPressTask: (task: FieldTask) => void
  onMarkReviewed: (task: FieldTask) => void
  onMap: (task: FieldTask) => void
  refreshing: boolean
  onRefresh: () => void
}) {
  const alerts = tasks.filter((x) => x.fraud)
  const work = tasks.filter((x) => !x.fraud)
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.violet} />}>
      <ScreenHeader title={t('ft_tasks')} subtitle={`${tasks.length} ${t('ft_assigned').toLowerCase()}`} />

      {!online && (
        <View style={styles.offlineBanner}>
          <Icon name="wifi-off" size={14} color={colors.high} />
          <Text style={styles.offlineText}>
            {lang === 'sq' ? 'Modaliteti offline — veprimet ruhen lokalisht' : 'Offline mode — actions saved locally'}
          </Text>
        </View>
      )}

      {!loaded && (
        <View style={{ gap: 0 }}>
          <SectionHeader title={t('ft_ai_alerts')} />
          {[0, 1, 2].map((i) => <SkeletonCard key={i} />)}
        </View>
      )}

      {/* AI fraud alerts — high-precision explainable cards */}
      {loaded && alerts.length > 0 && (
        <>
          <SectionHeader title={t('ft_ai_alerts')} action={`${alerts.length}`} />
          {alerts.map((task, i) => (
            <FadeSlide key={task.id} delay={Math.min(20 + i * 30, 140)} style={{ marginBottom: 12 }}>
              <SwipeableRow
                rightLabel={t('ft_start_inspection')}
                leftLabel={t('ft_mark_safe')}
                disabled={!!task.fraud?.verdict}
                onPress={() => onOpenSheet(task)}
                onLongPress={() => onLongPressTask(task)}
                onSwipeRight={() => onStartInspect(task)}
                onSwipeLeft={() => onMarkReviewed(task)}
              >
                <FieldAlertCard
                  task={task}
                  lang={lang}
                  t={t}
                  onStart={() => { H.tap(); onStartInspect(task) }}
                  onVerdict={(v) => onVerdict(task.id, v)}
                  onMap={() => onMap(task)}
                />
              </SwipeableRow>
            </FadeSlide>
          ))}
        </>
      )}

      {loaded && <SectionHeader title={t('ft_work_orders')} style={{ marginTop: alerts.length ? 8 : 0 }} />}
      {loaded && work.map((task, i) => (
        <FadeSlide key={task.id} delay={Math.min(30 + i * 25, 160)}>
          <Pressable onPress={() => { H.tap(); setSelected(task) }}>
            <TaskCard t={t} task={task} active={selected?.id === task.id} />
          </Pressable>
          {selected?.id === task.id && task.status === 'pending' && (
            <View style={{ flexDirection: 'row', gap: 10, marginTop: -4, marginBottom: 8 }}>
              <GlowButton label={t('ft_accept')} onPress={() => onUpdate(task.id, { status: 'accepted' })} colorsArr={gradients.success} style={{ flex: 1 }} />
              <GlowButton label={t('ft_reject')} onPress={() => onUpdate(task.id, { status: 'rejected' })} colorsArr={gradients.danger} style={{ flex: 1 }} />
            </View>
          )}
          {selected?.id === task.id && (task.status === 'accepted' || task.status === 'in_progress') && (
            <View style={{ flexDirection: 'row', gap: 10, marginTop: -4, marginBottom: 8 }}>
              {task.status === 'accepted' ? (
                <GlowButton label={t('ft_start')} onPress={() => onUpdate(task.id, { status: 'in_progress' })} colorsArr={gradients.blue} style={{ flex: 1 }} />
              ) : (
                <GlowButton label={t('ft_complete')} onPress={() => onUpdate(task.id, { status: 'completed' })} colorsArr={gradients.success} style={{ flex: 1 }} />
              )}
            </View>
          )}
        </FadeSlide>
      ))}
    </ScrollView>
  )
}

function TaskCard({ t, task, compact, active }: { t: (k: Key) => string; task: FieldTask; compact?: boolean; active?: boolean }) {
  return (
    <GlassCard glow={PRIORITY_COLOR[task.priority]} style={{ ...(active ? { borderColor: colors.violet + '66' } : {}), ...(compact ? { marginBottom: 10 } : {}) }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, flex: 1, paddingRight: 8 }}>{task.title}</Text>
        <Pill label={t(task.priority as Key)} color={PRIORITY_COLOR[task.priority]} />
      </View>
      <Text style={{ color: colors.muted, fontSize: 11, marginTop: 6 }}>{task.id} · {task.district}</Text>
      {!compact && (
        <>
          <Text style={{ color: colors.text, fontSize: 12.5, marginTop: 8 }}>{task.notes}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
            <Text style={{ color: colors.muted, fontSize: 11 }}>{t('ft_due')}: {task.due}</Text>
            <Pill label={t(`status_${task.status}` as Key) || task.status.replace('_', ' ')} color={colors.accent} />
          </View>
        </>
      )}
    </GlassCard>
  )
}

function InspectTab({
  t,
  lang,
  task,
  notes,
  setNotes,
  capturedPhotos,
  setCapturedPhotos,
  gps,
  setGps,
  checklist,
  setChecklist,
  onUpload,
  onReportFault,
  onComplete,
}: {
  t: (k: Key) => string
  lang: Lang
  task: FieldTask | null
  notes: string
  setNotes: (v: string) => void
  capturedPhotos: CapturedPhoto[]
  setCapturedPhotos: (p: CapturedPhoto[]) => void
  gps: GpsStamp | null
  setGps: (g: GpsStamp | null) => void
  checklist: boolean[]
  setChecklist: (v: boolean[]) => void
  onUpload: (label: string, uri?: string) => void
  onReportFault: (label: string) => void
  onComplete: (taskId: string, notes: string) => void
}) {
  const sq = lang === 'sq'
  const items = [t('ft_check_visual'), t('ft_check_safety'), t('ft_check_measurements'), t('ft_check_photos')]
  const checkedCount = checklist.filter(Boolean).length
  const allChecked = checkedCount === items.length
  const [faultMsg, setFaultMsg] = useState('')
  if (!task) {
    return (
      <View style={styles.center}>
        <Text style={{ color: colors.muted }}>{t('no_results')}</Text>
      </View>
    )
  }
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }}>
      <ScreenHeader title={t('ft_inspect')} subtitle={task.id} />
      <GlassCard glow={colors.violet} glass>
        <Text style={styles.cardTitle}>{task.title}</Text>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{task.location}</Text>
        <TextInput value={notes} onChangeText={setNotes} placeholder={t('ft_add_notes')} placeholderTextColor={colors.muted2} multiline style={[styles.input, { minHeight: 80, marginTop: 12 }]} />
      </GlassCard>
      <SectionHeader title={t('ft_checklist')} action={`${checkedCount}/${items.length}`} />
      {items.map((label, i) => (
        <Pressable key={label} onPress={() => { H.tap(); const c = [...checklist]; c[i] = !c[i]; setChecklist(c) }}>
          <GlassCard style={{ marginBottom: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name={checklist[i] ? 'check-circle' : 'circle'} size={18} color={checklist[i] ? colors.low : colors.muted2} />
              <Text style={{ color: colors.text, fontWeight: '600', flex: 1 }}>{label}</Text>
            </View>
          </GlassCard>
        </Pressable>
      ))}
      <SectionHeader title={t('ft_evidence')} />
      <GlassCard glow={colors.violet} glass pad={0} style={{ overflow: 'hidden' }}>
        <EvidenceCapture
          photos={capturedPhotos}
          onPhotosChange={(next) => {
            setCapturedPhotos(next)
            const added = next[next.length - 1]
            if (added && next.length > capturedPhotos.length) {
              onUpload('field_photo.jpg', added.uri)
            }
          }}
          gps={gps}
          onGpsChange={setGps}
          labels={{
            title: sq ? 'Dëshmi terreni' : 'Field evidence',
            subtitle: sq ? 'Foto, video + GPS për raport' : 'Photo, video + GPS for report',
            camera: t('ft_add_photo'),
            gallery: sq ? 'Galeri' : 'Gallery',
            video: sq ? 'Video' : 'Video',
            gps: 'GPS',
            gpsReady: sq ? 'Lokacioni u regjistrua' : 'Location stamped',
            gpsMissing: sq ? 'Regjistro GPS para mbylljes' : 'Stamp GPS before closure',
            noPhotos: sq ? 'Kap foto të meterit / instalimit' : 'Capture meter / installation photos',
          }}
        />
      </GlassCard>
      <Text style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>
        {capturedPhotos.length + (task?.photos ?? 0)} {t('photo_added')}
      </Text>
      <SectionHeader title={t('ft_report_fault')} />
      {[t('ft_report_fault'), t('ft_report_hazard'), t('ft_emergency')].map((label) => (
        <Pressable key={label} onPress={() => { setFaultMsg(label); onReportFault(label) }} style={{ marginBottom: 8 }}>
          <GlassCard>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: colors.text, fontWeight: '700' }}>{label}</Text>
              <Icon name="alert-triangle" size={15} color={colors.high} />
            </View>
          </GlassCard>
        </Pressable>
      ))}
      {faultMsg ? (
        <Text style={{ color: colors.low, fontSize: 12, fontWeight: '700', textAlign: 'center' }}>
          ✓ {faultMsg} — {sq ? 'në radhë për sinkronizim' : 'queued for sync'}
        </Text>
      ) : null}

      {!allChecked ? (
        <Text style={{ color: colors.muted2, fontSize: 12, textAlign: 'center', marginTop: 4 }}>
          {sq ? `Plotëso listën (${checkedCount}/${items.length}) për ta mbyllur` : `Complete the checklist (${checkedCount}/${items.length}) to close`}
        </Text>
      ) : null}
      <GlowButton
        label={t('ft_closure')}
        onPress={() => onComplete(task.id, notes)}
        disabled={!allChecked || task.status === 'completed'}
        colorsArr={gradients.success}
      />
      {task.status === 'completed' ? (
        <Text style={{ color: colors.low, fontSize: 12.5, fontWeight: '700', textAlign: 'center' }}>
          ✓ {t('status_completed')}
        </Text>
      ) : null}
    </ScrollView>
  )
}

function RouteTab({
  t, tasks, routeStops, onSelect, refreshing, onRefresh,
}: {
  t: (k: Key) => string
  tasks: FieldTask[]
  routeStops: ReturnType<typeof agendaToRouteStops>
  onSelect: (id: string) => void
  refreshing: boolean
  onRefresh: () => void
}) {
  const openMaps = (task: FieldTask) => {
    H.tap()
    Linking.openURL(`https://www.openstreetmap.org/?mlat=${task.lat}&mlon=${task.lon}#map=17/${task.lat}/${task.lon}`).catch(() => {})
  }
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.violet} />}>
      <ScreenHeader title={t('ft_route')} subtitle={t('route_tap_hint')} />
      {routeStops.length ? (
        <RouteTimelinePanel stops={routeStops} totalKm={Math.round(routeStops.length * 3.2 * 10) / 10} onPressStop={(s) => onSelect(s.id)} />
      ) : (
        <GlassCard><Text style={{ color: colors.muted }}>{t('route_empty')}</Text></GlassCard>
      )}
      <SectionHeader title={t('ft_location')} />
      {tasks.filter((x) => x.status === 'accepted' || x.status === 'in_progress').map((task) => (
        <Pressable key={task.id} onPress={() => openMaps(task)}>
          <GlassCard style={{ marginBottom: 8 }}>
            <Text style={{ color: colors.text, fontWeight: '700' }}>{task.title}</Text>
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>{task.location}</Text>
          </GlassCard>
        </Pressable>
      ))}
    </ScrollView>
  )
}

function SyncTab({
  t, queueLen, syncFailed, online, busy, onSync, messages, refreshing, onRefresh,
}: {
  t: (k: Key) => string
  queueLen: number
  syncFailed: number
  online: boolean
  busy: boolean
  onSync: () => void
  messages: typeof SEED_MESSAGES
  refreshing: boolean
  onRefresh: () => void
}) {
  const [lastSync, setLastSync] = useState<string | null>(null)
  useEffect(() => {
    void getFieldLastSync().then(setLastSync)
  }, [queueLen])

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16, paddingBottom: 110, gap: 12 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.violet} />}>
      <ScreenHeader title={t('sync')} subtitle={queueLen ? t('pending_sync') : t('nothing_pending')} />
      <GlassCard glow={queueLen ? colors.high : colors.low} glass>
        <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 20 }}>{t('ft_sync_help')}</Text>
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 22, marginTop: 12 }}>{queueLen} {t('ft_offline_queue').toLowerCase()}</Text>
        {syncFailed > 0 ? (
          <Text style={{ color: colors.critical, marginTop: 8, fontWeight: '700' }}>{t('sync_failed_count')}: {syncFailed}</Text>
        ) : null}
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 10 }}>{t('last_sync')}: {formatLastSync(lastSync, t('never'))}</Text>
        <GlowButton label={busy ? t('syncing') : t('sync_now')} onPress={onSync} disabled={busy || !online} colorsArr={gradients.violet} style={{ marginTop: 16 }} />
      </GlassCard>
      <SectionHeader title={t('ft_messages')} />
      {messages.map((m) => (
        <GlassCard key={m.id} glow={m.urgent ? colors.high : colors.accent} style={{ marginBottom: 8 }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>{m.from} · {m.time}</Text>
          <Text style={{ color: colors.text, fontSize: 13, marginTop: 6, lineHeight: 19 }}>{m.text}</Text>
        </GlassCard>
      ))}
    </ScrollView>
  )
}

function TabBar({ t, tab, setTab, queueLen, pending, notifBadge }: { t: (k: Key) => string; tab: Tab; setTab: (x: Tab) => void; queueLen: number; pending: number; notifBadge: number }) {
  const items: { key: Tab; icon: IconName; label: string }[] = [
    { key: 'home', icon: 'home', label: t('ft_home') },
    { key: 'tasks', icon: 'clipboard', label: t('ft_tasks') },
    { key: 'inspect', icon: 'check-square', label: t('ft_inspect') },
    { key: 'route', icon: 'navigation', label: t('ft_route') },
    { key: 'sync', icon: 'refresh-cw', label: t('sync') },
  ]
  return (
    <FloatingTabBar items={items} active={tab} onSelect={(k) => { H.tap(); setTab(k) }} badge={{ sync: queueLen, tasks: pending, home: notifBadge }} accent={colors.violet} />
  )
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  hero: { height: 252, position: 'relative' },
  heroTopBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 96,
    backgroundColor: 'rgba(26,21,48,0.45)',
  },
  heroTop: {
    position: 'absolute',
    top: 8,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    zIndex: 2,
  },
  heroBrandCol: { flex: 1, minWidth: 0, paddingRight: 10, gap: 8 },
  heroBrandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroBrandText: { flex: 1, minWidth: 0 },
  heroActions: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0, paddingTop: 2 },
  langToggleHero: {
    flexDirection: 'row',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  heroCaption: { position: 'absolute', bottom: 14, left: 18, right: 18 },
  heroTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: 3, fontWeight: '600' },
  brand: { color: '#fff', fontSize: 17, fontWeight: '800' },
  brandSub: { color: 'rgba(255,255,255,0.72)', fontSize: 11, marginTop: 1, fontWeight: '600' },
  gearBtnHero: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  logo: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 10, ...shadow.sm },
  hello: { color: colors.text, fontSize: 22, fontWeight: '800' },
  headerSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  langToggle: { flexDirection: 'row', backgroundColor: colors.surfaceSoft, borderRadius: 999, padding: 3, borderWidth: 1, borderColor: colors.border },
  langBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  langBtnActive: { backgroundColor: 'rgba(255,255,255,0.28)' },
  gearBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: colors.text, fontWeight: '800', fontSize: 16, marginBottom: 8 },
  statBox: { flex: 1, backgroundColor: colors.surfaceSoft, borderRadius: radius.lg, padding: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  offlineBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 13, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.high + '14', borderWidth: 1, borderColor: colors.high + '33' },
  offlineText: { color: colors.high, fontSize: 12, fontWeight: '700', flex: 1 },
  input: { backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, color: colors.text, fontSize: 14 },
})
