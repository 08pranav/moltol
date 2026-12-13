/** Drawn onion lot on burlap, used as the farmer's preset photo. Synthetic image. */
export function OnionLot() {
  const onion = (x: number, y: number, s: number, hue: string) => (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path
        d="M0 -34 C6 -34 7 -22 10 -16 C30 -10 36 14 24 30 C14 42 -14 42 -24 30 C-36 14 -30 -10 -10 -16 C-7 -22 -6 -34 0 -34Z"
        fill={hue}
      />
      <path
        d="M-4 -14 C-16 0 -16 22 -6 36 M6 -14 C18 0 18 22 8 36 M0 -14 C-2 6 -2 22 0 38"
        fill="none"
        stroke="#1e1420"
        strokeOpacity="0.25"
        strokeWidth="1.6"
      />
      <path
        d="M-3 -34 C-2 -42 3 -44 6 -46"
        fill="none"
        stroke="#8a6535"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>
  )
  return (
    <svg
      viewBox="0 0 240 150"
      role="img"
      aria-label="Pile of red onions on a jute sack (sample image)"
    >
      <rect width="240" height="150" fill="#c9a26b" />
      <g stroke="#1e1420" strokeOpacity="0.08">
        {Array.from({ length: 30 }, (_, i) => (
          <line key={i} x1="0" y1={i * 5} x2="240" y2={i * 5} />
        ))}
      </g>
      {onion(150, 78, 1.25, '#9a2f62')}
      {onion(78, 92, 1.1, '#7a2350')}
      {onion(118, 60, 1, '#b04374')}
      {onion(188, 108, 0.95, '#8e2a5a')}
      {onion(40, 118, 0.9, '#a03868')}
    </svg>
  )
}
