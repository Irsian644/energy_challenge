/**
 * VoltGuard AI assistant — calm premium chat UI aligned with citizen theme.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import { askAssistant, isOnline, type CitizenOverview } from './api'
import { assistantReply, greetingMessage } from './assistantEngine'
import * as H from './haptics'
import { useThemeSafe } from './ThemeContext'
import { type Lang } from './i18n'
import { Icon, type IconName } from './ui'

interface ChatMsg {
  id: number
  role: 'user' | 'bot'
  text: string
  source?: 'smart' | 'cloud' | 'offline'
}

const CHIP_ICONS: IconName[] = ['zap', 'bar-chart-2', 'help-circle', 'flag']

function isEmojiLead(text: string): boolean {
  if (!text) return false
  const cp = text.codePointAt(0)
  if (cp == null) return false
  return (
    (cp >= 0x1f300 && cp <= 0x1faff) ||
    (cp >= 0x2600 && cp <= 0x27bf) ||
    cp === 0xfe0f
  )
}

const TAB_BAR_CLEARANCE = 96

export default function AssistantChat({
  lang,
  ov,
  userName,
  placeholder,
  bottomInset = TAB_BAR_CLEARANCE,
}: {
  lang: Lang
  ov: CitizenOverview
  userName?: string
  placeholder: string
  /** Space for floating tab bar + safe area */
  bottomInset?: number
}) {
  const { theme } = useThemeSafe()
  const { colors, gradients, radius, shadow } = theme
  const sq = lang === 'sq'

  const [messages, setMessages] = useState<ChatMsg[]>(() => [
    { id: 0, role: 'bot', text: greetingMessage(lang, userName || ov.name, ov), source: 'smart' },
  ])
  const [suggestions, setSuggestions] = useState<string[]>(() =>
    assistantReply({ lang, message: 'hello', ov, userName }).suggestions,
  )
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [online, setOnline] = useState<boolean | null>(null)
  const scrollRef = useRef<ScrollView>(null)
  const msgId = useRef(1)
  const langRef = useRef(lang)

  useEffect(() => {
    void isOnline().then(setOnline)
  }, [])

  // Reset conversation only when language changes — not when meter data refreshes.
  useEffect(() => {
    if (langRef.current === lang) return
    langRef.current = lang
    const g = greetingMessage(lang, userName || ov.name, ov)
    const sug = assistantReply({ lang, message: 'hello', ov, userName }).suggestions
    setMessages([{ id: 0, role: 'bot', text: g, source: 'smart' }])
    setSuggestions(sug)
    msgId.current = 1
  }, [lang, ov, userName])

  const send = useCallback(
    async (text: string) => {
      if (!text.trim() || busy) return
      H.tap()
      const uid = msgId.current++
      const trimmed = text.trim()
      setMessages((m) => [...m, { id: uid, role: 'user', text: trimmed }])
      setInput('')
      setBusy(true)
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 40)

      const local = assistantReply({ lang, message: trimmed, ov, userName })
      const bid = msgId.current++

      // Brief pause so the user sees feedback before the reply lands.
      await new Promise((r) => setTimeout(r, 280))

      setMessages((m) => [...m, { id: bid, role: 'bot', text: local.text, source: 'smart' }])
      setSuggestions(local.suggestions)
      setBusy(false)
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80)

      const on = await isOnline()
      setOnline(on)
      if (!on) return

      try {
        const res = await askAssistant(trimmed, ov.customer_id, lang)
        if (res.source === 'live' && res.reply && res.reply.length > 20 && !res.error) {
          setMessages((m) =>
            m.map((x) => (x.id === bid ? { ...x, text: res.reply, source: 'cloud' as const } : x)),
          )
          if (res.suggestions?.length) setSuggestions(res.suggestions)
          setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80)
        }
      } catch {
        /* smart reply already shown */
      }
    },
    [busy, lang, ov, userName],
  )

  const statusLabel =
    online === null ? '…' : online ? (sq ? 'Lidhur' : 'Connected') : sq ? 'Offline' : 'Offline'

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
    >
      {/* Header card */}
      <View style={[styles.headerCard, { backgroundColor: colors.surface, borderColor: colors.border, ...shadow.sm }]}>
        <View style={styles.headerRow}>
          <View style={styles.avatarWrap}>
            <LinearGradient colors={gradients.neon} style={styles.avatarRing}>
              <View style={[styles.avatarInner, { backgroundColor: colors.surface }]}>
                <Icon name="message-circle" size={22} color={colors.accent} />
              </View>
            </LinearGradient>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>VoltGuard AI</Text>
            <Text style={[styles.headerSub, { color: colors.muted }]}>
              {sq ? 'Asistenti yt personal i energjisë' : 'Your personal energy assistant'}
            </Text>
          </View>
          <View style={[styles.statusPill, { backgroundColor: online ? colors.greenSoft : colors.surfaceMuted }]}>
            <View style={[styles.statusDot, { backgroundColor: online ? colors.low : colors.muted2 }]} />
            <Text style={[styles.statusText, { color: online ? colors.low : colors.muted }]}>{statusLabel}</Text>
          </View>
        </View>

        {/* Context stats — always visible */}
        <View style={[styles.statsRow, { borderTopColor: colors.border }]}>
          <StatChip icon="zap" label={sq ? 'Këtë muaj' : 'This month'} value={`${Math.round(ov.month_kwh)} kWh`} colors={colors} />
          <StatChip icon="credit-card" label={sq ? 'Fatura' : 'Bill'} value={`${Math.round(ov.predicted_bill)} ${ov.currency}`} colors={colors} accent />
          <StatChip icon="activity" label={sq ? 'Live' : 'Live'} value={`${(ov.live_kw ?? 0).toFixed(2)} kW`} colors={colors} />
        </View>
      </View>

      {/* Messages */}
      <ScrollView
        ref={scrollRef}
        style={styles.messageList}
        contentContainerStyle={[styles.messageContent, { paddingBottom: bottomInset + 8 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {messages.map((m, i) => (
          <ChatBubble
            key={m.id}
            msg={m}
            colors={colors}
            gradients={gradients}
            radius={radius}
            shadow={shadow}
            sq={sq}
            isFirst={i === 0}
          />
        ))}
        {busy && <TypingIndicator colors={colors} radius={radius} sq={sq} gradients={gradients} />}
      </ScrollView>

      {/* Quick prompts */}
      {suggestions.length > 0 && !busy && (
        <View style={styles.promptSection}>
          <Text style={[styles.promptLabel, { color: colors.muted2 }]}>
            {sq ? 'SUGJERIME' : 'SUGGESTIONS'}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.promptScroll}>
            {suggestions.map((s, i) => (
              <Pressable
                key={s}
                onPress={() => send(s)}
                style={({ pressed }) => [
                  styles.promptChip,
                  {
                    backgroundColor: pressed ? colors.accentSoft : colors.surface,
                    borderColor: colors.border,
                    ...shadow.sm,
                  },
                ]}
              >
                <Icon name={CHIP_ICONS[i % CHIP_ICONS.length]} size={13} color={colors.accent} />
                <Text style={[styles.promptText, { color: colors.text }]} numberOfLines={2}>
                  {s}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Composer */}
      <View
        style={[
          styles.composer,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: Math.max(bottomInset - 12, 10),
            ...shadow.md,
          },
        ]}
      >
        <View style={[styles.inputWrap, { backgroundColor: colors.surfaceSoft, borderColor: colors.border }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={placeholder}
            placeholderTextColor={colors.muted2}
            style={[styles.input, { color: colors.text }]}
            onSubmitEditing={() => send(input)}
            editable={!busy}
            multiline
            maxLength={500}
          />
        </View>
        <TouchableOpacity onPress={() => send(input)} disabled={busy || !input.trim()} activeOpacity={0.85}>
          <LinearGradient
            colors={input.trim() && !busy ? gradients.neon : [colors.bg3, colors.bg3]}
            style={[styles.sendBtn, { opacity: busy || !input.trim() ? 0.4 : 1 }]}
          >
            <Icon name="arrow-up" size={20} color="#fff" />
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  )
}

function StatChip({
  icon,
  label,
  value,
  colors,
  accent,
}: {
  icon: IconName
  label: string
  value: string
  colors: ReturnType<typeof useThemeSafe>['theme']['colors']
  accent?: boolean
}) {
  return (
    <View style={[styles.statChip, { backgroundColor: accent ? colors.accentSoft : colors.surfaceSoft }]}>
      <Icon name={icon} size={12} color={accent ? colors.accent : colors.muted} />
      <Text style={[styles.statLabel, { color: colors.muted2 }]} numberOfLines={1}>{label}</Text>
      <Text style={[styles.statValue, { color: accent ? colors.accent : colors.text }]} numberOfLines={1}>{value}</Text>
    </View>
  )
}

function FormattedMessage({ text, color, muted }: { text: string; color: string; muted: string }) {
  const lines = text.split('\n').filter((l, i, arr) => l.trim() || (i > 0 && arr[i - 1]?.trim()))
  return (
    <View style={{ gap: 2 }}>
      {lines.map((line, i) => {
        const trimmed = line.trim()
        if (!trimmed) return <View key={i} style={{ height: 4 }} />
        const isBullet = /^[•\-]\s/.test(trimmed)
        const isNumbered = /^\d+\.\s/.test(trimmed)
        if (isBullet || isNumbered) {
          const body = trimmed.replace(/^[•\-]\s|^\d+\.\s/, '')
          return (
            <View key={i} style={styles.bulletRow}>
              <Text style={[styles.bulletDot, { color: muted }]}>{isNumbered ? trimmed.match(/^\d+/)?.[0] + '.' : '•'}</Text>
              <Text style={[styles.msgLine, { color, flex: 1 }]}>{body}</Text>
            </View>
          )
        }
        const isLead = isEmojiLead(trimmed) && trimmed.length < 80
        return (
          <Text
            key={i}
            style={[
              styles.msgLine,
              { color },
              isLead && { fontWeight: '700', marginTop: i > 0 ? 6 : 0 },
            ]}
          >
            {trimmed}
          </Text>
        )
      })}
    </View>
  )
}

function ChatBubble({
  msg,
  colors,
  gradients,
  radius,
  shadow,
  sq,
  isFirst,
}: {
  msg: ChatMsg
  colors: ReturnType<typeof useThemeSafe>['theme']['colors']
  gradients: ReturnType<typeof useThemeSafe>['theme']['gradients']
  radius: { md: number; lg: number }
  shadow: { sm: object; md: object }
  sq: boolean
  isFirst?: boolean
}) {
  const isUser = msg.role === 'user'
  const sourceLabel =
    msg.source === 'cloud'
      ? sq ? 'Cloud' : 'Cloud'
      : msg.source === 'smart'
        ? sq ? 'Smart · matësi yt' : 'Smart · your meter'
        : sq ? 'Offline' : 'Offline'

  if (isUser) {
    return (
      <View style={styles.userRow}>
        <LinearGradient
          colors={gradients.neon}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.userBubble, { borderBottomRightRadius: 6 }]}
        >
          <Text style={styles.userText}>{msg.text}</Text>
        </LinearGradient>
      </View>
    )
  }

  return (
    <View style={styles.botRow}>
      {!isFirst && (
        <View style={[styles.botAvatarSmall, { backgroundColor: colors.accentSoft }]}>
          <Icon name="message-circle" size={12} color={colors.accent} />
        </View>
      )}
      {isFirst && <View style={styles.botAvatarSpacer} />}
      <View
        style={[
          styles.botBubble,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderLeftColor: colors.accent,
            borderLeftWidth: 3,
            borderBottomLeftRadius: 6,
            borderRadius: radius.lg,
            ...shadow.sm,
          },
        ]}
      >
        <FormattedMessage text={msg.text} color={colors.text} muted={colors.muted} />
        <View style={[styles.sourceRow, { borderTopColor: colors.border }]}>
          <View style={[styles.sourceDot, { backgroundColor: msg.source === 'cloud' ? colors.cyan : colors.accent }]} />
          <Text style={[styles.sourceLabel, { color: colors.muted2 }]}>{sourceLabel}</Text>
        </View>
      </View>
    </View>
  )
}

function TypingIndicator({
  colors,
  radius,
  sq,
  gradients,
}: {
  colors: ReturnType<typeof useThemeSafe>['theme']['colors']
  radius: { md: number }
  sq: boolean
  gradients: ReturnType<typeof useThemeSafe>['theme']['gradients']
}) {
  const dot0 = useRef(new Animated.Value(0)).current
  const dot1 = useRef(new Animated.Value(0)).current
  const dot2 = useRef(new Animated.Value(0)).current
  const dots = [dot0, dot1, dot2]

  useEffect(() => {
    const anims = dots.map((d, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 140),
          Animated.timing(d, { toValue: 1, duration: 340, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(d, { toValue: 0, duration: 340, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.delay(180),
        ]),
      ),
    )
    anims.forEach((a) => a.start())
    return () => anims.forEach((a) => a.stop())
  }, [dot0, dot1, dot2])

  return (
    <View style={styles.botRow}>
      <View style={styles.botAvatarSpacer} />
      <View style={[styles.typingBubble, { backgroundColor: colors.surfaceSoft, borderRadius: radius.md, borderColor: colors.border }]}>
        <LinearGradient colors={gradients.neon} style={styles.typingIcon}>
          <Icon name="message-circle" size={11} color="#fff" />
        </LinearGradient>
        <View style={styles.typingDots}>
          {dots.map((d, i) => (
            <Animated.View
              key={i}
              style={[
                styles.typingDot,
                {
                  backgroundColor: colors.accent,
                  opacity: d.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }),
                  transform: [{ translateY: d.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }],
                },
              ]}
            />
          ))}
        </View>
        <Text style={[styles.typingLabel, { color: colors.muted }]}>{sq ? 'Duke menduar…' : 'Thinking…'}</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerCard: {
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 8,
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
  },
  avatarWrap: { flexShrink: 0 },
  avatarRing: {
    width: 48,
    height: 48,
    borderRadius: 16,
    padding: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInner: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3 },
  headerSub: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 10, fontWeight: '800' },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  statChip: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 2,
    alignItems: 'flex-start',
  },
  statLabel: { fontSize: 9, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4 },
  statValue: { fontSize: 12, fontWeight: '800' },
  messageList: { flex: 1 },
  messageContent: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, gap: 14 },
  userRow: { alignSelf: 'flex-end', maxWidth: '82%' },
  userBubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
  },
  userText: { color: '#fff', fontSize: 15, lineHeight: 22, fontWeight: '500' },
  botRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, maxWidth: '92%' },
  botAvatarSmall: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  botAvatarSpacer: { width: 26 },
  botBubble: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    borderWidth: 1,
  },
  msgLine: { fontSize: 14.5, lineHeight: 22 },
  bulletRow: { flexDirection: 'row', gap: 8, paddingLeft: 2, marginTop: 2 },
  bulletDot: { fontSize: 14, lineHeight: 22, width: 14, fontWeight: '700' },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sourceDot: { width: 5, height: 5, borderRadius: 3 },
  sourceLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.3 },
  promptSection: { paddingBottom: 6 },
  promptLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2, paddingHorizontal: 16, marginBottom: 8 },
  promptScroll: { paddingHorizontal: 16, gap: 8 },
  promptChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: 220,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  promptText: { fontSize: 13, fontWeight: '600', flexShrink: 1, lineHeight: 18 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  inputWrap: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 10 : 6,
    maxHeight: 120,
  },
  input: { fontSize: 15, lineHeight: 21, maxHeight: 96, padding: 0 },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  typingBubble: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
  },
  typingIcon: {
    width: 22,
    height: 22,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typingDots: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  typingDot: { width: 6, height: 6, borderRadius: 3 },
  typingLabel: { fontSize: 12, fontWeight: '600', marginLeft: 2 },
})
