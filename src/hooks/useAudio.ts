import { useState, useEffect, useCallback } from 'react'
import { Howl } from 'howler'

const MUSIC_URL = import.meta.env.VITE_MUSIC_URL
  ?? 'https://upload.wikimedia.org/wikipedia/commons/9/9c/Sousa%27s_%22USAAC_March%22_-_United_States_Marine_Band_%282019%29.mp3'

// Module-level singleton — survives route changes and Layout re-mounts
let _howl: Howl | null = null
let _playing = false
const _listeners = new Set<() => void>()

function notifyAudio() {
  _listeners.forEach(fn => fn())
}

function getHowl(): Howl {
  if (!_howl) {
    _howl = new Howl({
      src: [MUSIC_URL],
      loop: true,
      volume: 0.25,
      html5: true,
      onpause: () => { _playing = false; notifyAudio() },
      onstop: () => { _playing = false; notifyAudio() },
      onplay: () => { _playing = true; notifyAudio() },
    })
  }
  return _howl
}

export function useAudio() {
  const [, rerender] = useState(0)

  useEffect(() => {
    const fn = () => rerender(n => n + 1)
    _listeners.add(fn)
    return () => { _listeners.delete(fn) }
  }, [])

  const toggle = useCallback(() => {
    const h = getHowl()
    if (h.playing()) {
      h.pause()
    } else {
      h.play()
    }
  }, [])

  return { playing: _playing, toggle }
}
