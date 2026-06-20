import { getApiBase } from './api'

/** Turn API-relative PNG paths into full URLs for Image display. */
export function resolveReportMediaUrl(src: string): string {
  if (!src) return src
  if (
    src.startsWith('data:') ||
    src.startsWith('file://') ||
    src.startsWith('content://') ||
    src.startsWith('ph://') ||
    src.startsWith('assets-library://')
  ) {
    return src
  }
  if (src.startsWith('http://') || src.startsWith('https://')) return src
  if (src.startsWith('/api/')) {
    return `${getApiBase().replace(/\/+$/, '')}${src}`
  }
  return src
}

export function resolveReportMediaList(media: string[]): string[] {
  return media.map(resolveReportMediaUrl)
}
