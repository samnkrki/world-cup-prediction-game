import { useRef, useState, useCallback } from 'react'
import { Howl } from 'howler'

const MUSIC_URL = import.meta.env.VITE_MUSIC_URL
  ?? 'https://upload.wikimedia.org/wikipedia/commons/9/9c/Sousa%27s_%22USAAC_March%22_-_United_States_Marine_Band_%282019%29.mp3'

export function useAudio() {
  const howlRef = useRef<Howl | null>(null)
  const [playing, setPlaying] = useState(false)

  const getHowl = useCallback(() => {
    if (!howlRef.current) {
      howlRef.current = new Howl({
        src: [MUSIC_URL],
        loop: true,
        volume: 0.25,
        html5: true,
        onend: () => setPlaying(false),
      })
    }
    return howlRef.current
  }, [])

  const toggle = useCallback(() => {
    const h = getHowl()
    if (h.playing()) {
      h.pause()
      setPlaying(false)
    } else {
      h.play()
      setPlaying(true)
    }
  }, [getHowl])

  return { playing, toggle }
}
