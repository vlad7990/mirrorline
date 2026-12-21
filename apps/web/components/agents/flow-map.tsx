'use client'

import { useEffect, useRef, useState } from 'react'

import type { BoardState } from '@/lib/agents-page/board'
import { DEPARTMENTS, EDGES, type Handoff } from '@/lib/agents-page/flow'
import type { AgentKey } from '@/lib/agents-page/roster'

/**
 * The flow map (D217): seven nodes on a fixed pipeline, the departments
 * behind them, and a pulse on a connection only when the run log shows a
 * real handoff on it. A still map means nothing is moving — no ambient motion.
 *
 * Pulses play for handoffs that arrive while the page is open, plus any from
 * the last two minutes when it opens. Reduced motion: no travelling pulse,
 * the receiving node flashes instead.
 */

export interface FlowNode {
  readonly key: AgentKey
  readonly name: string
  readonly state: BoardState
}

const POS: Record<AgentKey, readonly [number, number]> = {
  trend_scout: [90, 130],
  remake_producer: [255, 130],
  multiplier: [405, 130],
  compliance: [560, 130],
  publisher: [725, 130],
  performance_analyst: [880, 130],
  client_concierge: [725, 205],
}

const PATHS: Record<string, string> = {
  'trend_scout>remake_producer': 'M118 130 L227 130',
  'remake_producer>multiplier': 'M283 130 L377 130',
  'remake_producer>compliance': 'M265 104 Q408 18 550 104',
  'multiplier>compliance': 'M433 130 L532 130',
  'client_concierge>compliance': 'M697 203 Q600 200 572 156',
  'compliance>publisher': 'M588 130 L697 130',
  'publisher>performance_analyst': 'M753 130 L852 130',
  'performance_analyst>remake_producer': 'M870 157 C900 380 300 380 265 157',
}

const BANDS: Record<string, readonly [number, number]> = {
  research: [8, 172],
  content: [172, 482],
  gate: [482, 638],
  growth: [638, 952],
}

const NODE_CLASS: Record<BoardState, string> = {
  working: 'text-success',
  waiting: 'text-accent',
  attention: 'text-danger',
  paused: 'text-warning',
  scheduled: 'text-primary',
  idle: 'text-text-muted',
  'not-running': 'text-border',
}

const RECENT_MS = 2 * 60 * 1000
const PULSE_MS = 900

export function FlowMap({ nodes, events }: { readonly nodes: readonly FlowNode[]; readonly events: readonly Handoff[] }) {
  const seen = useRef<Set<string> | null>(null)
  const paths = useRef<Record<string, SVGPathElement | null>>({})
  const queue = useRef<Handoff[]>([])
  const [pulse, setPulse] = useState<{ edge: string; x: number; y: number } | null>(null)
  const [flash, setFlash] = useState<AgentKey | null>(null)
  const [fired, setFired] = useState<string[]>([])
  const busy = useRef(false)

  useEffect(() => {
    const now = Date.now()
    const fresh: Handoff[] = []
    if (seen.current === null) {
      seen.current = new Set(events.map((event) => event.id))
      for (const event of events) if (now - Date.parse(event.at) <= RECENT_MS) fresh.push(event)
    } else {
      for (const event of events) {
        if (!seen.current.has(event.id)) {
          seen.current.add(event.id)
          fresh.push(event)
        }
      }
    }
    if (fresh.length === 0) return
    queue.current.push(...fresh)
    if (!busy.current) playNext()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events])

  function playNext() {
    const next = queue.current.shift()
    if (!next) {
      busy.current = false
      setPulse(null)
      return
    }
    busy.current = true
    const edge = `${next.from}>${next.to}`
    setFired((list) => [...list, edge])
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const path = paths.current[edge]
    if (reduced || !path) {
      setFlash(next.to)
      window.setTimeout(() => {
        setFlash(null)
        playNext()
      }, PULSE_MS)
      return
    }
    const length = path.getTotalLength()
    const start = performance.now()
    const step = (time: number) => {
      const t = Math.min(1, (time - start) / PULSE_MS)
      const point = path.getPointAtLength(length * t)
      setPulse({ edge, x: point.x, y: point.y })
      if (t < 1) requestAnimationFrame(step)
      else {
        setFlash(next.to)
        window.setTimeout(() => setFlash(null), 400)
        playNext()
      }
    }
    requestAnimationFrame(step)
  }

  const stateOf = Object.fromEntries(nodes.map((node) => [node.key, node.state])) as Record<AgentKey, BoardState>

  return (
    <svg
      aria-label="How work moves between your agents. Every path to the Publisher passes through Compliance."
      className="h-auto w-full"
      data-fired={fired.join(',')}
      data-testid="flow-map"
      role="img"
      viewBox="0 0 960 340"
    >
      {DEPARTMENTS.map((department) => {
        const [x0, x1] = BANDS[department.key] as readonly [number, number]
        const gate = department.key === 'gate'
        return (
          <g key={department.key}>
            <rect
              className={gate ? 'text-accent' : 'text-surface-subtle'}
              fill="currentColor"
              fillOpacity={gate ? 0.1 : 1}
              height={324}
              rx={14}
              stroke={gate ? 'currentColor' : 'none'}
              strokeOpacity={0.5}
              width={x1 - x0 - 8}
              x={x0 + 4}
              y={8}
            />
            <text className="fill-current text-text-muted" fontSize={12} fontWeight={600} letterSpacing={0.6} x={x0 + 16} y={30}>
              {department.name.toUpperCase()}
            </text>
          </g>
        )
      })}

      {EDGES.map((edge) => {
        const key = `${edge.from}>${edge.to}`
        const live = stateOf[edge.from] !== 'not-running' && stateOf[edge.to] !== 'not-running'
        return (
          <path
            className="text-border"
            d={PATHS[key]}
            data-edge={key}
            fill="none"
            key={key}
            ref={(element) => {
              paths.current[key] = element
            }}
            stroke="currentColor"
            strokeDasharray={live ? undefined : '5 6'}
            strokeWidth={2}
          />
        )
      })}

      {nodes.map((node) => {
        const [x, y] = POS[node.key]
        const state = node.state
        const dim = state === 'not-running' || state === 'idle' || state === 'paused'
        return (
          <g data-node={node.key} data-state={state} key={node.key} opacity={state === 'not-running' ? 0.55 : 1}>
            {state === 'waiting' ? (
              <circle className="text-accent" cx={x} cy={y} fill="none" r={34} stroke="currentColor" strokeWidth={3} />
            ) : null}
            <circle
              className={`text-surface ${flash === node.key ? 'flow-flash' : ''}`}
              cx={x}
              cy={y}
              fill="currentColor"
              r={26}
            />
            <circle
              className={NODE_CLASS[state]}
              cx={x}
              cy={y}
              fill="currentColor"
              fillOpacity={state === 'working' ? 0.28 : dim ? 0.06 : 0.16}
              r={26}
              stroke="currentColor"
              strokeDasharray={state === 'not-running' ? '4 4' : undefined}
              strokeWidth={state === 'working' ? 3 : 2}
            />
            <text className="fill-current text-text" fontSize={13} fontWeight={600} textAnchor="middle" x={x} y={y + 48}>
              {node.name}
            </text>
          </g>
        )
      })}

      {pulse ? <circle className="text-accent" cx={pulse.x} cy={pulse.y} data-pulse={pulse.edge} fill="currentColor" r={7} /> : null}
    </svg>
  )
}
