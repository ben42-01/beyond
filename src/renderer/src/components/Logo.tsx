import { useId } from 'react'

// sldev's chamfered frame, with an arrow leaving through the cut corner: the project going beyond its box.
// The same drawing as build/icon.svg, stroked with the brand gradient.
export function Logo({ size = 16, stroke = 1.5 }: { size?: number; stroke?: number }): React.JSX.Element {
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-label="sldev Beyond">
      <defs>
        <linearGradient id={id} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4d8dff" />
          <stop offset="0.5" stopColor="#2ee6a8" />
          <stop offset="1" stopColor="#a970ff" />
        </linearGradient>
      </defs>
      <g stroke={`url(#${id})`} strokeWidth={stroke} strokeLinecap="square" strokeLinejoin="miter">
        <path d="M3 6H14L17 9V21H3Z" />
        <path d="M7.5 16.5L20.5 3.5" />
        <path d="M15.5 3.5H20.5V8.5" />
      </g>
    </svg>
  )
}
