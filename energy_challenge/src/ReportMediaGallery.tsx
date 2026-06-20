/** Thumbnails + full-screen preview for report evidence (photos & video). */
import { useState } from 'react'
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native'
import { Video, ResizeMode } from 'expo-av'
import { isDisplayableMedia, isVideoMedia } from './inspectionEvidence'
import { resolveReportMediaList } from './reportMedia'
import { colors, radius } from './theme'
import { Icon } from './ui'

export default function ReportMediaGallery({
  media,
  compact = false,
}: {
  media: string[]
  /** Smaller thumbs when embedded in a list row */
  compact?: boolean
}) {
  const { width: winW } = useWindowDimensions()
  const thumb = compact ? Math.min(72, Math.floor((winW - 80) / 4)) : Math.min(96, Math.floor((winW - 64) / 3))
  const [preview, setPreview] = useState<string | null>(null)

  const items = resolveReportMediaList(media).filter((m) => m && (isDisplayableMedia(m) || isVideoMedia(m)))
  if (!items.length) return null

  const previewIsVideo = preview ? isVideoMedia(preview) : false

  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        nestedScrollEnabled
      >
        {items.map((src, i) => {
          const video = isVideoMedia(src)
          return (
            <Pressable
              key={src.slice(0, 48) + i}
              onPress={() => setPreview(src)}
              style={[styles.thumbWrap, { width: thumb, height: thumb }]}
            >
              {video ? (
                <View style={[styles.thumb, styles.videoThumb]}>
                  <Icon name="play-circle" size={compact ? 24 : 30} color="#fff" />
                </View>
              ) : (
                <Image source={{ uri: src }} style={styles.thumb} resizeMode="cover" />
              )}
            </Pressable>
          )
        })}
      </ScrollView>

      <Modal visible={preview != null} animationType="fade" transparent onRequestClose={() => setPreview(null)}>
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPreview(null)} />
          <View style={styles.modalCard}>
            {preview && previewIsVideo ? (
              <Video
                source={{ uri: preview }}
                style={styles.previewVideo}
                useNativeControls
                resizeMode={ResizeMode.CONTAIN}
                shouldPlay
              />
            ) : preview ? (
              <Image source={{ uri: preview }} style={styles.previewImage} resizeMode="contain" />
            ) : null}
            <TouchableOpacity style={styles.modalClose} onPress={() => setPreview(null)}>
              <Icon name="x" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  row: { gap: 8, paddingVertical: 2 },
  thumbWrap: { borderRadius: radius.md, overflow: 'hidden' },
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
