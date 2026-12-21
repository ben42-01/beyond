import { useEffect, useRef, useState } from 'react'
import type { SeriesPoint } from '@shared/types'

const H = 140
const PAD = { top: 12, right: 8, bottom: 20, left: 32 }

/** The element's width, followed as it resizes, so marks are drawn in real pixels. */
function useWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

const fmt = (n: number): string => n.toLocaleString('en-US')
/** "1 visitor", "2 visitors": units are given in the plural */
const per = (n: number, unit: string): string => (n === 1 ? unit.replace(/s$/, '') : unit)
const short = (day: string): string => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

/** A round top for the axis, so the one gridline reads as a number people say. */
function niceMax(v: number): number {
  if (v <= 4) return Math.max(1, Math.ceil(v))
  const p = 10 ** Math.floor(Math.log10(v))
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= v)!
}

function Axis({ w, max }: { w: number; max: number }): React.JSX.Element {
  const y0 = H - PAD.bottom
  return (
    <g>
      <line className="grid" x1={PAD.left} x2={w - PAD.right} y1={PAD.top} y2={PAD.top} strokeDasharray="2 3" />
      <line className="grid" x1={PAD.left} x2={w - PAD.right} y1={y0} y2={y0} />
      <text className="axis" x={PAD.left - 6} y={PAD.top + 3} textAnchor="end">
        {fmt(max)}
      </text>
      <text className="axis" x={PAD.left - 6} y={y0 + 3} textAnchor="end">
        0
      </text>
    </g>
  )
}

function XLabels({ w, first, last }: { w: number; first: string; last: string }): React.JSX.Element {
  return (
    <g>
      <text className="axis" x={PAD.left} y={H - 4}>
        {short(first)}
      </text>
      <text className="axis" x={w - PAD.right} y={H - 4} textAnchor="end">
        {short(last)}
      </text>
    </g>
  )
}

function Table({ data, unit }: { data: SeriesPoint[]; unit: string }): React.JSX.Element {
  return (
    <div style={{ maxHeight: H, overflow: 'auto' }}>
      <table className="list">
        <tbody>
          {[...data].reverse().map((p) => (
            <tr key={p.day}>
              <td className="key">{p.day}</td>
              <td className="num">
                {fmt(p.value)} <span className="subtle">{per(p.value, unit)}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** One series of daily values as columns: 24px at most, 4px rounded tops, a hover tooltip per day. */
export function Columns({ data, unit, table }: { data: SeriesPoint[]; unit: string; table: boolean }): React.JSX.Element {
  const [ref, w] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const plotW = Math.max(0, w - PAD.left - PAD.right)
  const band = plotW / Math.max(1, data.length)
  const barW = Math.max(1, Math.min(24, band - 2))
  const y0 = H - PAD.bottom
  const y = (v: number): number => y0 - (v / max) * (y0 - PAD.top)
  const p = hover !== null ? data[hover] : null
  return (
    <div className="chart" ref={ref} onMouseLeave={() => setHover(null)}>
      {table && <Table data={data} unit={unit} />}
      {!table && w > 0 && (
        <svg height={H} role="img" aria-label={`${unit} per day, ${data.length} days`}>
          <Axis w={w} max={max} />
          {data.map((d, i) => {
            const x = PAD.left + i * band + (band - barW) / 2
            const top = y(d.value)
            const h = y0 - top
            const r = Math.min(4, barW / 2, h)
            return (
              <g key={d.day}>
                {h > 0 && (
                  <path
                    className="mark"
                    opacity={hover === null || hover === i ? 1 : 0.55}
                    d={`M${x},${y0} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${y0} Z`}
                  />
                )}
                <rect className="hit" x={PAD.left + i * band} y={PAD.top} width={band} height={y0 - PAD.top} onMouseEnter={() => setHover(i)} />
              </g>
            )
          })}
          {data.length > 0 && <XLabels w={w} first={data[0].day} last={data[data.length - 1].day} />}
        </svg>
      )}
      {!table && p && hover !== null && (
        <div className="tip" style={{ left: PAD.left + hover * band + band / 2, top: y(p.value) }}>
          {short(p.day)} · <b>{fmt(p.value)}</b> {per(p.value, unit)}
        </div>
      )}
    </div>
  )
}

/** A running total as a 2px line, with a crosshair and the day's value under the pointer. */
export function Line({ data, unit, table }: { data: SeriesPoint[]; unit: string; table: boolean }): React.JSX.Element {
  const [ref, w] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const plotW = Math.max(0, w - PAD.left - PAD.right)
  const y0 = H - PAD.bottom
  const x = (i: number): number => PAD.left + (data.length > 1 ? (i / (data.length - 1)) * plotW : plotW / 2)
  const y = (v: number): number => y0 - (v / max) * (y0 - PAD.top)
  const p = hover !== null ? data[hover] : null
  const move = (e: React.MouseEvent<SVGRectElement>): void => {
    const left = e.currentTarget.getBoundingClientRect().left
    const i = Math.round(((e.clientX - left) / Math.max(1, plotW)) * (data.length - 1))
    setHover(Math.max(0, Math.min(data.length - 1, i)))
  }
  return (
    <div className="chart" ref={ref} onMouseLeave={() => setHover(null)}>
      {table && <Table data={data} unit={unit} />}
      {!table && w > 0 && (
        <svg height={H} role="img" aria-label={`${unit} over ${data.length} days`}>
          <Axis w={w} max={max} />
          <path className="line" strokeLinejoin="round" d={data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.value)}`).join(' ')} />
          {p && hover !== null && (
            <g>
              <line className="cross" x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={y0} />
              <circle className="marker" cx={x(hover)} cy={y(p.value)} r={4} />
            </g>
          )}
          <rect className="hit" x={PAD.left} y={PAD.top} width={plotW} height={y0 - PAD.top} onMouseMove={move} />
          {data.length > 0 && <XLabels w={w} first={data[0].day} last={data[data.length - 1].day} />}
        </svg>
      )}
      {!table && p && hover !== null && (
        <div className="tip" style={{ left: x(hover), top: y(p.value) }}>
          {short(p.day)} · <b>{fmt(p.value)}</b> {per(p.value, unit)}
        </div>
      )}
    </div>
  )
}
