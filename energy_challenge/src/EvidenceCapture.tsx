/** Photo, video + GPS evidence capture for inspections. */
import { useCallback, useState } from 'react'
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
import { Video, ResizeMode } from 'expo-av'
import { LinearGradient } from 'expo-linear-gradient'
import {
  captureGps,
  captureMedia,
  formatGpsLine,
  formatMediaDuration,
  requestGpsPermission,
  requestMediaPermissions,
  type CapturedMedia,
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
  showGps = true,
  allowVideo = true,
}: {
  photos: CapturedMedia[]
  onPhotosChange: (p: CapturedMedia[]) => void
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
    video?: string
  }
  showGps?: boolean
  allowVideo?: boolean
}) {
  const { width: winW } = useWindowDimensions()
  const thumb = Math.min(108, Math.floor((winW - 56) / 3))
  const [busy, setBusy] = useState<'cam' | 'lib' | 'vid' | 'gps' | null>(null)
  const [preview, setPreview] = useState<CapturedMedia | null>(null)

  const addMedia = async (camera: boolean, kind: 'image' | 'video' | 'any') => {
    const key = kind === 'video' ? 'vid' : camera ? 'cam' : 'lib'
    setBusy(key)
    try {
      if (!(await requestMediaPermissions())) {
        H.warn()
        return
      }
      const shot = await captureMedia(camera, kind)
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
      if (!(await requestGpsPermission())) {
        H.warn()
        return
      }
      const g = await captureGps()
      if (g) {
        H.success()
        onGpsChange(g)
      } else H.warn()
    } finally {
      setBusy(null)
    }
  }

  const removePhoto = useCallback(
    (idx: number) => {
      H.tap()
      onPhotosChange(photos.filter((_, i) => i !== idx))
    },
    [onPhotosChange, photos],
  )

  const videoLabel = labels.video ?? 'Video'

  return (
    <View style={styles.wrap}>
      <LinearGradient colors={gradients.hero} style={styles.head}>
        <View style={styles.headIcon}>
          <Icon name="camera" size={20} color={colors.accent} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.title} numberOfLines={1}>
            {labels.title}
          </Text>
          <Text style={styles.sub} numberOfLines={2}>
            {labels.subtitle}
          </Text>
        </View>
      </LinearGradient>

      <View style={styles.actions}>
        <ActionChip
          icon="camera"
          label={labels.camera}
          loading={busy === 'cam'}
          onPress={() => void addMedia(true, 'image')}
          grad={gradients.blue}
        />
        <ActionChip
          icon="image"
          label={labels.gallery}
          loading={busy === 'lib'}
          onPress={() => void addMedia(false, 'any')}
          grad={gradients.violet}
        />
        {allowVideo ? (
          <ActionChip
            icon="video"
            label={videoLabel}
            loading={busy === 'vid'}
            onPress={() => void addMedia(true, 'video')}
            grad={gradients.pinkv}
          />
        ) : null}
        {showGps ? (
          <ActionChip
            icon="map-pin"
            label={labels.gps}
            loading={busy === 'gps'}
            onPress={() => void stampGps()}
            grad={gps ? gradients.success : gradients.pinkv}
          />
        ) : null}
      </View>

      {showGps ? (
        gps ? (
          <View style={styles.gpsBadge}>
            <Icon name="navigation" size={14} color={colors.low} />
            <Text style={styles.gpsText}>{labels.gpsReady}</Text>
            <Text style={styles.gpsCoords} numberOfLines={1}>
              {formatGpsLine(gps)}
            </Text>
          </View>
        ) : (
          <Text style={styles.gpsHint}>{labels.gpsMissing}</Text>
        )
      ) : null}

      {photos.length === 0 ? (
        <View style={styles.empty}>
          <Icon name="image" size={28} color={colors.muted2} />
          <Text style={styles.emptyText}>{labels.noPhotos}</Text>
        </View>
      ) : (
        <View style={styles.mediaGrid}>
          {photos.map((p, i) => (
            <View key={p.uri + i} style={[styles.thumbWrap, { width: thumb, height: thumb }]}>
              <Pressable onPress={() => setPreview(p)} style={StyleSheet.absoluteFill}>
                {p.kind === 'image' ? (
                  <Image source={{ uri: p.uri }} style={styles.thumb} />
                ) : (
                  <View style={[styles.thumb, styles.videoThumb]}>
                    <Icon name="play-circle" size={32} color="#fff" />
                    {p.duration ? (
                      <Text style={styles.durationBadge}>{formatMediaDuration(p.duration)}</Text>
                    ) : null}
                  </View>
                )}
              </Pressable>
              <TouchableOpacity style={styles.remove} onPress={() => removePhoto(i)}>
                <Icon name="x" size={12} color="#fff" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      <Modal visible={preview != null} animationType="fade" transparent onRequestClose={() => setPreview(null)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPreview(null)} />
          <View style={styles.modalCard}>
            {preview?.kind === 'video' ? (
              <Video
                source={{ uri: preview.uri }}
                style={styles.previewVideo}
                useNativeControls
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay
              />
            ) : preview ? (
              <Image source={{ uri: preview.uri }} style={styles.previewImage} resizeMode="contain" />
            ) : null}
            <TouchableOpacity style={styles.modalClose} onPress={() => setPreview(null)}>
              <Icon name="x" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  icon: 'camera' | 'image' | 'map-pin' | 'video'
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
            <Text style={styles.chipLabel} numberOfLines={2}>
              {label}
            </Text>
          </>
        )}
      </LinearGradient>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 12, paddingHorizontal: 12, paddingBottom: 12 },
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
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  chipOuter: { width: '48%', borderRadius: radius.md, overflow: 'hidden' },
  chip: {
    paddingVertical: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 54,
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
    paddingVertical: 24,
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    gap: 8,
  },
  emptyText: { color: colors.muted, fontSize: 12, textAlign: 'center', paddingHorizontal: 12 },
  mediaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  thumbWrap: { position: 'relative', borderRadius: radius.md, overflow: 'hidden' },
  thumb: {
    width: '100%',
    height: '100%',
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  videoThumb: {
    backgroundColor: '#1a1f2e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  durationBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    overflow: 'hidden',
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
    zIndex: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  previewImage: { width: '100%', height: 360, backgroundColor: '#000' },
  previewVideo: { width: '100%', height: 360, backgroundColor: '#000' },
  modalClose: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
})
