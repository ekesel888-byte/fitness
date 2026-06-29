import type { AnnotatedExercise } from './exercises.ts'

/**
 * Local cached GIF path — keyed by exercise id, not gif_url.
 * The detail view sets src=localGifSrc and falls back to cdnGifSrc on error.
 */
export function localGifSrc(ex: AnnotatedExercise): string {
  return `${import.meta.env.BASE_URL}cache/${ex.id}.gif`
}

/**
 * CDN fallback — raw GitHub path using the exercise's gif_url field.
 */
export function cdnGifSrc(ex: AnnotatedExercise): string {
  return `https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/${ex.gif_url}`
}
