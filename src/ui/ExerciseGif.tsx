import { useState } from 'react'
import type { AnnotatedExercise } from '../data/exercises.ts'
import { localGifSrc, cdnGifSrc } from '../data/gif.ts'

type GifStage = 'local' | 'cdn' | 'jpg' | 'failed'

interface Props {
  ex: AnnotatedExercise
  style?: React.CSSProperties
}

/**
 * Loads GIF with a 3-stage fallback:
 *   1. local cache  (dist/cache/<id>.gif)
 *   2. CDN GitHub   (raw.githubusercontent.com gif_url)
 *   3. JPG image    (raw.githubusercontent.com image)
 */
export function ExerciseGif({ ex, style }: Props) {
  const [stage, setStage] = useState<GifStage>('local')

  function handleError() {
    setStage((prev) => {
      if (prev === 'local') return 'cdn'
      if (prev === 'cdn') return 'jpg'
      return 'failed'
    })
  }

  if (stage === 'failed') {
    return (
      <div
        style={{
          width: '100%',
          aspectRatio: '1',
          backgroundColor: '#1e293b',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#475569',
          fontSize: '14px',
          ...style,
        }}
      >
        Нет изображения
      </div>
    )
  }

  const src =
    stage === 'local'
      ? localGifSrc(ex)
      : stage === 'cdn'
        ? cdnGifSrc(ex)
        : ex.image
          ? `https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/${ex.image}`
          : undefined

  if (!src) {
    return null
  }

  return (
    <img
      key={stage}
      src={src}
      alt={ex.name}
      onError={handleError}
      style={{
        width: '100%',
        aspectRatio: '1',
        objectFit: 'cover',
        backgroundColor: '#1e293b',
        display: 'block',
        ...style,
      }}
    />
  )
}
