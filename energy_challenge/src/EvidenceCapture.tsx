/** Premium photo + GPS evidence capture for inspections. */
import { useCallback, useState } from 'react'
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { LinearGradient } from 'expo-linear-gradient'
import {
  captureGps,
  capturePhoto,
  formatGpsLine,
  requestEvidencePermissions,
  type CapturedPhoto,
  type GpsStamp,
} from './inspectionEvidence'
import * as H from './haptics'
import { colors, gradients, radius, shadow } from './theme'
import { Icon } from './ui'

export default function EvidenceCapture({
  photos,
  onPhotosChange,
  gps,
  onGpsChange,
  labels,
}: {
  photos: CapturedPhoto[]
  onPhotosChange: (p: CapturedPhoto[]) => void
  gps: GpsStamp | null
  onGpsChange: (g: GpsStamp | null) => void
  labels: {
    title: string
    subtitle: string
    camera: string
    gallery: string
    gps: string
    gpsReady: string
    gpsMissing: string
    noPhotos: string
  }
}) {
  const [busy, setBusy] = useState<'cam' | 'lib' | 'gps' | null>(null)

  const ensurePerms = useCallback(async () => {
    const ok = await requestEvidencePermissions()
    if (!ok) H.warn()
    return ok
  }, [])

  const addPhoto = async (camera: boolean) => {
    setBusy(camera ? 'cam' : 'lib')
    try {
      if (!(await ensurePerms())) return
      const shot = await capturePhoto(camera)
      if (shot) {
        H.success()
        onPhotosChange([...photos, shot])
      }
    } finally {
      setBusy(null)
    }
  }

  const stampGps = async () => {
    setBusy('gps')
    try {
      if (!(await ensurePerms())) return
      const g = await captureGps()
      if (g) {
        H.success()
        onGpsChange(g)
      } else H.warn()
    } finally {
      setBusy(null)
    }
  }

  const removePhoto = (idx: number) => {
    H.tap()
    onPhotosChange(photos.filter((_, i) => i !== idx))
  }

  return (
    <View style={styles.wrap}>
      <LinearGradient colors={gradients.hero} style={styles.head}>
        <View style={styles.headIcon}>
          <Icon name="camera" size={20} color={colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{labels.title}</Text>
          <Text style={styles.sub}>{labels.subtitle}</Text>
        </View>
      </LinearGradient>

      <View style={styles.actions}>
        <ActionChip
          icon="camera"
          label={labels.camera}
          loading={busy === 'cam'}
          onPress={() => void addPhoto(true)}
          grad={gradients.blue}
        />
        <ActionChip
          icon="image"
          label={labels.gallery}
          loading={busy === 'lib'}
          onPress={() => void addPhoto(false)}
          grad={gradients.violet}
        />
        <ActionChip
          icon="map-pin"
          label={labels.gps}
          loading={busy === 'gps'}
          onPress={() => void stampGps()}
          grad={gps ? gradients.success : gradients.pinkv}
        />
      </View>

      {gps ? (
        <View style={styles.gpsBadge}>
          <Icon name="navigation" size={14} color={colors.low} />
          <Text style={styles.gpsText}>{labels.gpsReady}</Text>
          <Text style={styles.gpsCoords}>{formatGpsLine(gps)}</Text>
        </View>
      ) : (
        <Text style={styles.gpsHint}>{labels.gpsMissing}</Text>
      )}

      {photos.length === 0 ? (
        <View style={styles.empty}>
          <Icon name="image" size={28} color={colors.muted2} />
          <Text style={styles.emptyText}>{labels.noPhotos}</Text>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoRow}>
          {photos.map((p, i) => (
            <View key={p.uri + i} style={styles.thumbWrap}>
              <Image source={{ uri: p.uri }} style={styles.thumb} />
              <TouchableOpacity style={styles.remove} onPress={() => removePhoto(i)}>
                <Icon name="x" size={12} color="#fff" />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  )
}

function ActionChip({
  icon,
  label,
  onPress,
  loading,
  grad,
}: {
  icon: 'camera' | 'image' | 'map-pin'
  label: string
  onPress: () => void
  loading: boolean
  grad: readonly [string, string]
}) {
  return (
    <TouchableOpacity activeOpacity={0.88} onPress={onPress} style={styles.chipOuter}>
      <LinearGradient colors={grad} style={styles.chip}>
        {loading ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <>
            <Icon name={icon} size={16} color="#fff" />
            <Text style={styles.chipLabel}>{label}</Text>
          </>
        )}
      </LinearGradient>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  headIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.sm,
  },
  title: { color: colors.text, fontWeight: '800', fontSize: 15 },
  sub: { color: colors.muted, fontSize: 11, marginTop: 3, lineHeight: 16 },
  actions: { flexDirection: 'row', gap: 8 },
  chipOuter: { flex: 1, borderRadius: radius.md, overflow: 'hidden' },
  chip: {
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 56,
  },
  chipLabel: { color: '#fff', fontSize: 10, fontWeight: '800', textAlign: 'center' },
  gpsBadge: {
    backgroundColor: colors.greenSoft,
    borderRadius: radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.low + '33',
    gap: 4,
  },
  gpsText: { color: colors.low, fontWeight: '800', fontSize: 12 },
  gpsCoords: { color: colors.muted, fontSize: 11, fontFamily: 'monospace' },
  gpsHint: { color: colors.muted2, fontSize: 11, textAlign: 'center' },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    gap: 8,
  },
  emptyText: { color: colors.muted, fontSize: 12 },
  photoRow: { gap: 10, paddingVertical: 4 },
  thumbWrap: { position: 'relative' },
  thumb: {
    width: 96,
    height: 96,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  remove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
})
