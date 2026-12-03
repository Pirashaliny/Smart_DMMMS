/**
 * Per-platform media and caption validation helpers.
 */

export const PLATFORM_RULES = {
  facebook: {
    captionMax: 63206,
    imageMaxMB: 4,
    videoMaxMB: 1024,
    aspectRatios: null, // flexible
  },
  instagram: {
    captionMax: 2200,
    imageMaxMB: 8,
    videoMaxMB: 100,
    aspectRatios: ['1:1', '4:5', '1.91:1'],
  },
  tiktok: {
    captionMax: 2200,
    imageMaxMB: null,
    videoMaxMB: 287,
    aspectRatios: ['9:16'],
  },
  youtube: {
    captionMax: 5000,
    imageMaxMB: null,
    videoMaxMB: 128 * 1024, // 128 GB
    aspectRatios: ['16:9'],
  },
  linkedin: {
    captionMax: 3000,
    imageMaxMB: 5,
    videoMaxMB: 5120,
    aspectRatios: null,
  },
  whatsapp: {
    captionMax: 1024,
    imageMaxMB: 5,
    videoMaxMB: 16,
    aspectRatios: null,
  },
}

/** Returns an array of warning strings for the given platform + content. */
export function validateForPlatform(platform, { caption, fileSizeMB, mediaType }) {
  const rules = PLATFORM_RULES[platform]
  if (!rules) return []

  const warnings = []

  if (caption && caption.length > rules.captionMax) {
    warnings.push(`Caption exceeds ${rules.captionMax.toLocaleString()} character limit for ${platform}.`)
  }

  if (mediaType === 'image' && rules.imageMaxMB && fileSizeMB > rules.imageMaxMB) {
    warnings.push(`Image file size exceeds ${rules.imageMaxMB} MB limit for ${platform}.`)
  }

  if (mediaType === 'video' && rules.videoMaxMB && fileSizeMB > rules.videoMaxMB) {
    warnings.push(`Video file size exceeds ${rules.videoMaxMB} MB limit for ${platform}.`)
  }

  return warnings
}
