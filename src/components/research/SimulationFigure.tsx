'use client'

import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import type { SceneId } from '@/lib/simulations'
import { HEIGHT, WIDTH, type Bilingual, type Scene } from '@/lib/simulations/core'
import type { SolidFiles, SolidPicture } from '@/lib/simulations/solid'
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
  id: SceneId
  /** Finished picture and caption, written at build time. They also serve visitors without JavaScript. */
  still: string
  stillCaption: Bilingual
  alt: string
  /** Set when a C++ program draws the picture and the scene file only the text on top of it. */
  solid?: SolidFiles
  /** Source line under the caption. */
  children: React.ReactNode
}

export function SimulationFigure({ id, still, stillCaption, alt, solid, children }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const layers = useRef<HTMLDivElement>(null)
  const wasm = solid?.wasm
  const caption = useRef<HTMLSpanElement>(null)
  const progress = useRef<HTMLSpanElement>(null)
  const paused = useSyncExternalStore(subscribe, isPaused, () => false)
  const pausedNow = useRef(paused)
  const wake = useRef<() => void>(() => {})
  const restart = useRef<() => void>(() => {})
  // The same object on every render, so that React never writes the still over a running scene.
  const html = useMemo(() => ({ __html: still }), [still])

  useEffect(() => {
    pausedNow.current = paused
    wake.current()
  }, [paused])

  useEffect(() => {
    const stage = svg.current
    const sheet = layers.current
    const text = caption.current
    const bar = progress.current
    if (!stage || !sheet || !text) return

    let make: ((id: SceneId, seed: number) => Scene) | null = null
    let scene: Scene | null = null
    let bodyLayer: SVGGElement | null = null
    let clock = 0
    let finished = false
    let wait = 1.2 // the finished picture stays this long before the first run
    let visible = false
    let frame = 0
    let last = 0
    let gone = false
    let picture: SolidPicture | null = null
    let shown = 0

    const setBar = (ratio: number) => {
      if (bar) bar.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio)).toFixed(4)})`
    }

    const mountScene = (next: Scene) => {
      scene = next
      if (next.defs) {
        stage.innerHTML = `<defs>${next.defs}</defs><g data-sim-body=""></g>`
        bodyLayer = stage.querySelector('g[data-sim-body]')
      } else {
        bodyLayer = null
      }
    }

    const show = (time: number) => {
      if (!scene) return
      shown = Math.min(time, scene.seconds)
      if (picture) picture.show(shown, time === Infinity, (at) => write(time, at))
      else write(time)
    }

    const write = (time: number, at?: ArrayLike<number>) => {
      if (!scene || gone) return
      if (bodyLayer && scene.defs) {
        bodyLayer.innerHTML = scene.draw(time, false, at)
      } else {
        stage.innerHTML = scene.draw(time, true, at)
      }
      setBar(time === Infinity || scene.seconds <= 0 ? 1 : time / scene.seconds)
      const { en, ko } = scene.caption(time)
      const [a, b] = Array.from(text.children)
      if (a.textContent !== en) a.textContent = en
      if (b.textContent !== ko) b.textContent = ko
    }

    const beginNow = () => {
      if (!make) return
      mountScene(make(id, Math.floor(Math.random() * 2 ** 31)))
      clock = FADE
      wait = 0
      finished = false
      sheet.style.opacity = '1'
      show(0)
    }

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const step = Math.min(0.1, (now - last) / 1000)
      last = now
      if (!make) return
      if (wait > 0) {
        wait -= step
        sheet.style.opacity = String(Math.max(0, Math.min(1, wait / FADE)))
        if (wait > 0) return
        mountScene(make(id, Math.floor(Math.random() * 2 ** 31)))
        clock = 0
        finished = false
        show(0)
        return
      }
      if (!scene) return
      clock += step
      sheet.style.opacity = String(Math.min(1, clock / FADE))
      if (finished) return
      const time = clock - FADE
      finished = time >= scene.seconds
      show(finished ? Infinity : Math.max(0, time))
      if (finished) wait = HOLD
    }

    const ensureModule = (onReady?: () => void) => {
      if (make) {
        onReady?.()
        return
      }
      const program =
        wasm && canvas.current
          ? import('@/lib/simulations/solid').then((module) => module.loadSolid(wasm, canvas.current!))
          : null
      Promise.all([import('@/lib/simulations'), program]).then(
        ([module, loaded]) => {
          make = module.createScene
          picture = loaded
          if (gone) picture?.close()
          else onReady?.()
        },
        () => {} // the finished picture stays
      )
    }

    const update = () => {
      const run = visible && !pausedNow.current && !gone
      if (run && !frame) {
        ensureModule()
        last = performance.now()
        frame = requestAnimationFrame(tick)
      } else if (!run && frame) {
        cancelAnimationFrame(frame)
        frame = 0
        sheet.style.opacity = '1' // never stop on a half-faded picture
        if (scene && !gone) picture?.show(shown, true, () => {})
      }
    }
    wake.current = update
    restart.current = () => {
      if (pausedNow.current) setPaused(false)
      ensureModule(() => {
        beginNow()
        if (!frame && visible && !gone) {
          last = performance.now()
          frame = requestAnimationFrame(tick)
        }
      })
    }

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
      picture?.close()
      watcher.disconnect()
      wake.current = () => {}
      restart.current = () => {}
    }
  }, [id, wasm])

  return (
    <figure>
      <div className="sim-frame">
        <div ref={layers} className="sim-layers">
          {solid && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={solid.still} alt="" width={WIDTH} height={HEIGHT} />
              <canvas ref={canvas} aria-hidden="true" />
            </>
          )}
          <svg
            ref={svg}
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            role="img"
            aria-label={alt}
            suppressHydrationWarning
            dangerouslySetInnerHTML={html}
          />
        </div>
        <div className="sim-progress" aria-hidden="true">
          <span ref={progress} className="sim-progress-bar" />
        </div>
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
        <span className="sim-controls">
          <button type="button" className="sim-pause" onClick={() => restart.current()}>
            <L en="Replay" ko="다시 보기" />
          </button>
          <button type="button" className="sim-pause" onClick={() => setPaused(!paused)}>
            {paused ? <L en="Play" ko="재생" /> : <L en="Pause" ko="일시정지" />}
          </button>
        </span>
        <span className="figure-caption sim-source">{children}</span>
      </figcaption>
    </figure>
  )
}
