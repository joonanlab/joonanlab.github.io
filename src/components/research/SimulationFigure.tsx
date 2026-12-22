'use client'

import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import type { ResearchArea } from '@/lib/data'
import { HEIGHT, WIDTH, type Bilingual, type Scene } from '@/lib/simulations/core'
import { L } from '@/components/site/L'

const FADE = 0.4 // seconds
const HOLD = 3.2

/* One state for every figure on the page: a pause button stops all of them. */
let choice: boolean | null = null // null until the visitor presses a button
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  listeners.add(listener)
  motion.addEventListener('change', listener)
  return () => {
    listeners.delete(listener)
    motion.removeEventListener('change', listener)
  }
}
const isPaused = () => choice ?? matchMedia('(prefers-reduced-motion: reduce)').matches
function setPaused(value: boolean) {
  choice = value
  listeners.forEach((listener) => listener())
}

interface Props {
  id: ResearchArea['id']
  /** Finished picture and caption, written at build time. They also serve visitors without JavaScript. */
  still: string
  stillCaption: Bilingual
  alt: string
  /** Source line under the caption. */
  children: React.ReactNode
}

export function SimulationFigure({ id, still, stillCaption, alt, children }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const caption = useRef<HTMLSpanElement>(null)
  const paused = useSyncExternalStore(subscribe, isPaused, () => false)
  const pausedNow = useRef(paused)
  const wake = useRef<() => void>(() => {})
  // The same object on every render, so that React never writes the still over a running scene.
  const html = useMemo(() => ({ __html: still }), [still])

  useEffect(() => {
    pausedNow.current = paused
    wake.current()
  }, [paused])

  useEffect(() => {
    const stage = svg.current
    const text = caption.current
    if (!stage || !text) return

    let make: ((id: ResearchArea['id'], seed: number) => Scene) | null = null
    let scene: Scene | null = null
    let clock = 0
    let finished = false
    let wait = 1.2 // the finished picture stays this long before the first run
    let visible = false
    let frame = 0
    let last = 0
    let gone = false

    const show = (time: number) => {
      if (!scene) return
      stage.innerHTML = scene.draw(time)
      const { en, ko } = scene.caption(time)
      const [a, b] = Array.from(text.children)
      if (a.textContent !== en) a.textContent = en
      if (b.textContent !== ko) b.textContent = ko
    }

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const step = Math.min(0.1, (now - last) / 1000)
      last = now
      if (!make) return
      if (wait > 0) {
        wait -= step
        stage.style.opacity = String(Math.max(0, Math.min(1, wait / FADE)))
        if (wait > 0) return
        scene = make(id, Math.floor(Math.random() * 2 ** 31))
        clock = 0
        finished = false
        show(0)
        return
      }
      if (!scene) return
      clock += step
      stage.style.opacity = String(Math.min(1, clock / FADE))
      if (finished) return
      const time = clock - FADE
      finished = time >= scene.seconds
      show(finished ? Infinity : Math.max(0, time))
      if (finished) wait = HOLD
    }

    const update = () => {
      const run = visible && !pausedNow.current && !gone
      if (run && !frame) {
        if (!make) {
          import('@/lib/simulations').then(
            (module) => {
              make = module.createScene
            },
            () => {} // the finished picture stays
          )
        }
        last = performance.now()
        frame = requestAnimationFrame(tick)
      } else if (!run && frame) {
        cancelAnimationFrame(frame)
        frame = 0
        stage.style.opacity = '1' // never stop on a half-faded picture
      }
    }
    wake.current = update

    const watcher = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        update()
      },
      { threshold: 0.35 }
    )
    watcher.observe(stage)
    return () => {
      gone = true
      update()
      watcher.disconnect()
      wake.current = () => {}
    }
  }, [id])

  return (
    <figure>
      <div className="sim-frame">
        <svg
          ref={svg}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label={alt}
          suppressHydrationWarning
          dangerouslySetInnerHTML={html}
        />
      </div>
      <figcaption className="sim-caption">
        <span ref={caption} className="sim-caption-text">
          <span className="en-only" suppressHydrationWarning>
            {stillCaption.en}
          </span>
          <span className="ko-only" suppressHydrationWarning>
            {stillCaption.ko}
          </span>
        </span>
        <button type="button" className="sim-pause" onClick={() => setPaused(!paused)}>
          {paused ? <L en="Play" ko="재생" /> : <L en="Pause" ko="일시정지" />}
        </button>
        <span className="figure-caption sim-source">{children}</span>
      </figcaption>
    </figure>
  )
}
