/**
 * Field Team — gesture + bottom-sheet interactions (built-in Animated +
 * PanResponder + Modal + expo-blur, no extra native deps). Scoped to the
 * Field Team role; not imported elsewhere.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Animated,
  Easing,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { BlurView } from 'expo-blur'
import { riskLevel, type FieldTask } from './fieldTeamData'
import type { Key } from './i18n'
import * as H from './haptics'
import { colors, radius, shadow } from './theme'
import { Icon, type IconName } from './ui'
import { MiniConsumptionChart } from './FieldAlertCard'

const SWIPE_THRESHOLD = 88

const LEVEL_COLOR: Record<'critical' | 'high' | 'medium' | 'low', string> = {
  critical: colors.critical,
  high: colors.high,
  medium: colors.medium,
  low: colors.low,
}

/**
 * Swipe wrapper: drag right past threshold → onSwipeRight (start inspection),
 * drag left past threshold → onSwipeLeft (mark reviewed). Action hints fade in
 * behind the card as you drag. Tapping (no drag) calls onPress.
 */
export function SwipeableRow({
  children,
  onSwipeRight,
  onSwipeLeft,
  onPress,
  onLongPress,
  rightLabel,
  leftLabel,
  disabled,
}: {
  children: ReactNode
  onSwipeRight?: () => void
  onSwipeLeft?: () => void
  onPress?: () => void
  onLongPress?: () => void
  rightLabel: string
  leftLabel: string
  disabled?: boolean
}) {
  const tx = useRef(new Animated.Value(0)).current
  const scale = useRef(new Animated.Value(1)).current
  const [dragging, setDragging] = useState(false)
  const pressSpring = (to: number) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 50, bounciness: 0 }).start()

  const settle = (to = 0) =>
    Animated.spring(tx, { toValue: to, useNativeDriver: true, speed: 30, bounciness: 6 }).start(() => setDragging(false))

  const responder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => !disabled && Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => setDragging(true),
      onPanResponderMove: (_e, g) => {
        // rubber-band beyond threshold
        const clamped = Math.max(-140, Math.min(140, g.dx))
        tx.setValue(clamped)
      },
      onPanResponderRelease: (_e, g) => {
        if (g.dx > SWIPE_THRESHOLD && onSwipeRight) {
          H.success()
          Animated.timing(tx, { toValue: 360, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
            onSwipeRight()
            tx.setValue(0)
            setDragging(false)
          })
        } else if (g.dx < -SWIPE_THRESHOLD && onSwipeLeft) {
          H.tap()
          Animated.timing(tx, { toValue: -360, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
            onSwipeLeft()
            tx.setValue(0)
            setDragging(false)
          })
        } else {
          settle(0)
        }
      },
      onPanResponderTerminate: () => settle(0),
    }),
  ).current

  const rightOpacity = tx.interpolate({ inputRange: [0, SWIPE_THRESHOLD], outputRange: [0, 1], extrapolate: 'clamp' })
  const leftOpacity = tx.interpolate({ inputRange: [-SWIPE_THRESHOLD, 0], outputRange: [1, 0], extrapolate: 'clamp' })

  return (
    <View style={styles.swipeWrap}>
      {/* action hints behind the card */}
      <View style={styles.swipeHints} pointerEvents="none">
        <Animated.View style={[styles.hint, styles.hintLeftAlign, { opacity: rightOpacity, backgroundColor: colors.low + '1F' }]}>
          <Icon name="play" size={16} color={colors.low} />
          <Text style={[styles.hintText, { color: colors.low }]}>{rightLabel}</Text>
        </Animated.View>
        <Animated.View style={[styles.hint, styles.hintRightAlign, { opacity: leftOpacity, backgroundColor: colors.accent + '1F' }]}>
          <Text style={[styles.hintText, { color: colors.accent }]}>{leftLabel}</Text>
          <Icon name="check" size={16} color={colors.accent} />
        </Animated.View>
      </View>

      <Animated.View {...responder.panHandlers} style={{ transform: [{ translateX: tx }, { scale }] }}>
        <Pressable
          onPress={dragging ? undefined : onPress}
          onLongPress={dragging ? undefined : onLongPress}
          delayLongPress={320}
          onPressIn={() => pressSpring(0.975)}
          onPressOut={() => pressSpring(1)}
        >
          {children}
        </Pressable>
      </Animated.View>
    </View>
  )
}

/**
 * Inspection bottom sheet: slides up over a blurred backdrop. Full case detail
 * + Start / Mark Fraud / Mark Safe + notes + photo. Controlled via `task`.
 */
export function InspectionSheet({
  task,
  lang,
  t,
  onClose,
  onStart,
  onVerdict,
  onAddPhoto,
}: {
  task: FieldTask | null
  lang: Lang
  t: (k: Key) => string
  onClose: () => void
  onStart: (id: string, notes: string) => void
  onVerdict: (id: string, v: 'fraud' | 'safe', notes: string) => void
  onAddPhoto: (id: string) => void
}) {
  const visible = !!task
  const slide = useRef(new Animated.Value(0)).current
  const [notes, setNotes] = useState('')
  const [photoCount, setPhotoCount] = useState(0)

  useEffect(() => {
    if (visible) {
      setNotes('')
      setPhotoCount(0)
      Animated.spring(slide, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 4 }).start()
    } else {
      slide.setValue(0)
    }
  }, [visible, slide])

  const close = () => {
    Animated.timing(slide, { toValue: 0, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(onClose)
  }

  if (!task) return null
  const f = task.fraud
  const sq = lang === 'sq'
  const level = f ? riskLevel(f.riskScore) : 'low'
  const col = LEVEL_COLOR[level]
  const translateY = slide.interpolate({ inputRange: [0, 1], outputRange: [600, 0] })

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Pressable style={StyleSheet.absoluteFill} onPress={close}>
        <BlurView intensity={Platform.OS === 'android' ? 40 : 22} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={styles.scrim} />
      </Pressable>

      <Animated.View style={[styles.sheet, { transform: [{ translateY }] }]}>
        <View style={styles.grabber} />
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 16 }}>
          {/* header */}
          <View style={styles.sheetHead}>
            <View style={{ flex: 1 }}>
              {f ? <Text style={styles.sheetId}>#{f.customerId}</Text> : null}
              <Text style={styles.sheetTitle}>{task.title}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 }}>
                <Icon name="map-pin" size={12} color={colors.muted} />
                <Text style={styles.sheetLoc}>{task.location}</Text>
              </View>
            </View>
            {f ? (
              <View style={[styles.sheetRisk, { backgroundColor: col + '16', borderColor: col + '40' }]}>
                <Text style={[styles.sheetRiskVal, { color: col }]}>{f.riskScore.toFixed(2)}</Text>
                <Text style={styles.sheetRiskLbl}>{t('ft_risk_score')}</Text>
              </View>
            ) : null}
          </View>

          {f ? (
            <>
              <View style={[styles.sheetReason, { backgroundColor: col + '0E', borderColor: col + '2A' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <Icon name="cpu" size={13} color={col} />
                  <Text style={[styles.sheetReasonLbl, { color: col }]}>{t('ft_why_flagged')}</Text>
                </View>
                <Text style={styles.sheetReasonText}>{sq ? f.anomaly.sq : f.anomaly.en}</Text>
              </View>

              <View style={{ marginTop: 16 }}>
                <Text style={styles.sheetSection}>{t('ft_consumption_12mo')}</Text>
                <View style={{ marginTop: 8 }}>
                  <MiniConsumptionChart data={f.kwh12mo} level={level} height={64} />
                </View>
              </View>

              <View style={styles.sheetStats}>
                <SheetStat value={`${f.changePct > 0 ? '+' : ''}${f.changePct}%`} label={t('ft_vs_history')} col={f.changePct < 0 ? colors.critical : colors.high} />
                <SheetStat value={`${f.vsPeersPct > 0 ? '+' : ''}${f.vsPeersPct}%`} label={t('ft_vs_peers')} col={f.vsPeersPct < 0 ? colors.critical : colors.high} />
                <SheetStat value={`${f.areaDensity}`} label={t('ft_area_density')} col={colors.text} />
              </View>
            </>
          ) : (
            <Text style={[styles.sheetReasonText, { marginTop: 12 }]}>{task.notes}</Text>
          )}

          {/* notes */}
          <Text style={[styles.sheetSection, { marginTop: 18 }]}>{t('notes')}</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder={t('ft_add_notes')}
            placeholderTextColor={colors.muted2}
            multiline
            style={styles.sheetInput}
          />

          {/* photo (UI) */}
          <Pressable
            onPress={() => { H.tap(); setPhotoCount((c) => c + 1); onAddPhoto(task.id) }}
            style={styles.photoBtn}
          >
            <Icon name="camera" size={16} color={colors.accent} />
            <Text style={styles.photoBtnText}>
              {t('ft_add_photo')}{photoCount > 0 ? `  ·  ${photoCount}` : ''}
            </Text>
          </Pressable>

          {/* actions */}
          <View style={{ marginTop: 18, gap: 10 }}>
            <Pressable onPress={() => { H.tap(); onStart(task.id, notes); close() }} style={[styles.sheetBtn, { backgroundColor: colors.accent }]}>
              <Icon name="play" size={16} color="#fff" />
              <Text style={styles.sheetBtnText}>{t('ft_start_inspection')}</Text>
            </Pressable>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={() => { onVerdict(task.id, 'fraud', notes); close() }} style={[styles.sheetBtn, styles.sheetBtnHalf, { backgroundColor: colors.critical }]}>
                <Icon name="alert-octagon" size={16} color="#fff" />
                <Text style={styles.sheetBtnText}>{t('ft_mark_fraud')}</Text>
              </Pressable>
              <Pressable onPress={() => { onVerdict(task.id, 'safe', notes); close() }} style={[styles.sheetBtn, styles.sheetBtnHalf, { backgroundColor: colors.low }]}>
                <Icon name="check-circle" size={16} color="#fff" />
                <Text style={styles.sheetBtnText}>{t('ft_mark_safe')}</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </Animated.View>
    </Modal>
  )
}

/** Compact quick-actions menu shown on long-press of an alert card. */
export function QuickActionsMenu({
  task,
  t,
  onClose,
  onStart,
  onVerdict,
  onMap,
}: {
  task: FieldTask | null
  t: (k: Key) => string
  onClose: () => void
  onStart: (id: string) => void
  onVerdict: (id: string, v: 'fraud' | 'safe') => void
  onMap: (task: FieldTask) => void
}) {
  const visible = !!task
  const a = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (visible) Animated.spring(a, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 5 }).start()
    else a.setValue(0)
  }, [visible, a])
  if (!task) return null
  const items: { icon: IconName; label: string; color: string; run: () => void }[] = [
    { icon: 'play', label: t('ft_start_inspection'), color: colors.accent, run: () => onStart(task.id) },
    { icon: 'alert-octagon', label: t('ft_mark_fraud'), color: colors.critical, run: () => onVerdict(task.id, 'fraud') },
    { icon: 'check-circle', label: t('ft_mark_safe'), color: colors.low, run: () => onVerdict(task.id, 'safe') },
    { icon: 'map', label: t('ft_view_on_map'), color: colors.muted, run: () => onMap(task) },
  ]
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.qaBackdrop} onPress={onClose}>
        <BlurView intensity={Platform.OS === 'android' ? 30 : 16} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={styles.qaScrim} />
      </Pressable>
      <Animated.View
        style={[
          styles.qaMenu,
          { opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] },
        ]}
      >
        {task.fraud ? <Text style={styles.qaTitle}>#{task.fraud.customerId}</Text> : <Text style={styles.qaTitle} numberOfLines={1}>{task.title}</Text>}
        {items.map((it, i) => (
          <Pressable
            key={it.label}
            onPress={() => { it.label === t('ft_mark_fraud') ? H.warn() : H.tap(); it.run(); onClose() }}
            style={[styles.qaItem, i < items.length - 1 && styles.qaItemBorder]}
          >
            <View style={[styles.qaIcon, { backgroundColor: it.color + '16' }]}>
              <Icon name={it.icon} size={16} color={it.color} />
            </View>
            <Text style={styles.qaLabel}>{it.label}</Text>
          </Pressable>
        ))}
      </Animated.View>
    </Modal>
  )
}

function SheetStat({ value, label, col }: { value: string; label: string; col: string }) {
  return (
    <View style={styles.sheetStat}>
      <Text style={[styles.sheetStatVal, { color: col }]}>{value}</Text>
      <Text style={styles.sheetStatLbl} numberOfLines={2}>{label}</Text>
    </View>
  )
}

type Lang = 'en' | 'sq'

const styles = StyleSheet.create({
  swipeWrap: { position: 'relative' },
  swipeHints: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: radius.xl, overflow: 'hidden' },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 16, height: '88%', borderRadius: radius.lg },
  hintLeftAlign: { justifyContent: 'flex-start' },
  hintRightAlign: { justifyContent: 'flex-end' },
  hintText: { fontWeight: '800', fontSize: 12.5 },
  // bottom sheet
  scrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10,14,12,0.35)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: '88%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    ...shadow.lg,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 14 },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  sheetId: { color: colors.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.3 },
  sheetTitle: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 2, letterSpacing: -0.3 },
  sheetLoc: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  sheetRisk: { alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1 },
  sheetRiskVal: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  sheetRiskLbl: { color: colors.muted, fontSize: 9, fontWeight: '700', marginTop: 1, textTransform: 'uppercase', letterSpacing: 0.3 },
  sheetReason: { marginTop: 16, padding: 13, borderRadius: radius.md, borderWidth: 1 },
  sheetReasonLbl: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.4, textTransform: 'uppercase' },
  sheetReasonText: { color: colors.text, fontSize: 13, lineHeight: 19, fontWeight: '500' },
  sheetSection: { color: colors.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.2 },
  sheetStats: { flexDirection: 'row', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  sheetStat: { flex: 1, alignItems: 'center' },
  sheetStatVal: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  sheetStatLbl: { color: colors.muted, fontSize: 9.5, fontWeight: '600', marginTop: 3, textAlign: 'center', lineHeight: 12 },
  sheetInput: { marginTop: 8, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 13, color: colors.text, fontSize: 14, minHeight: 72, textAlignVertical: 'top' },
  photoBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10, paddingVertical: 13, borderRadius: radius.md, borderWidth: 1, borderColor: colors.accent + '33', backgroundColor: colors.accent + '0C' },
  photoBtnText: { color: colors.accent, fontWeight: '700', fontSize: 13.5 },
  sheetBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, borderRadius: radius.md, ...shadow.sm },
  sheetBtnHalf: { flex: 1 },
  sheetBtnText: { color: '#fff', fontWeight: '800', fontSize: 13.5 },
  // quick actions menu
  qaBackdrop: { ...StyleSheet.absoluteFillObject },
  qaScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(10,14,12,0.3)' },
  qaMenu: {
    position: 'absolute',
    alignSelf: 'center',
    top: '34%',
    left: 28,
    right: 28,
    backgroundColor: colors.surface,
    borderRadius: 20,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow.lg,
  },
  qaTitle: { color: colors.muted, fontSize: 11.5, fontWeight: '800', letterSpacing: 0.3, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 8 },
  qaItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 14 },
  qaItemBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  qaIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  qaLabel: { color: colors.text, fontSize: 14.5, fontWeight: '700' },
})
