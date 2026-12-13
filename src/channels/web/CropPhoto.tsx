import type { Crop } from '../../engine'

/** Drawn sample photos on burlap. Synthetic images, not real produce. */
function Backdrop() {
  return (
    <>
      <rect width="240" height="150" fill="#c9a26b" />
      <g stroke="#1e1420" strokeOpacity="0.08">
        {Array.from({ length: 30 }, (_, i) => (
          <line key={i} x1="0" y1={i * 5} x2="240" y2={i * 5} />
        ))}
      </g>
    </>
  )
}

type Place = [x: number, y: number, scale: number, fill: string]

function Onions() {
  const onion = ([x, y, s, fill]: Place, i: number) => (
    <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
      <path
        d="M0 -34 C6 -34 7 -22 10 -16 C30 -10 36 14 24 30 C14 42 -14 42 -24 30 C-36 14 -30 -10 -10 -16 C-7 -22 -6 -34 0 -34Z"
        fill={fill}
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
  const places: Place[] = [
    [150, 78, 1.25, '#9a2f62'],
    [78, 92, 1.1, '#7a2350'],
    [118, 60, 1, '#b04374'],
    [188, 108, 0.95, '#8e2a5a'],
    [40, 118, 0.9, '#a03868'],
  ]
  return <>{places.map(onion)}</>
}

function Tomatoes() {
  const tomato = ([x, y, s, fill]: Place, i: number) => (
    <g key={i} transform={`translate(${x} ${y}) scale(${s})`}>
      <circle r="30" fill={fill} />
      <path
        d="M-18 -14 C-10 -24 6 -26 16 -18"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.28"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M0 -30 L5 -22 L14 -26 L9 -18 L16 -12 L6 -13 L0 -6 L-6 -13 L-16 -12 L-9 -18 L-14 -26 L-5 -22Z"
        fill="#3f7a3a"
      />
    </g>
  )
  const places: Place[] = [
    [150, 80, 1.15, '#c8402a'],
    [82, 96, 1.05, '#b53422'],
    [120, 52, 0.9, '#d4502f'],
    [194, 112, 0.85, '#bd3a26'],
    [42, 118, 0.8, '#cc462c'],
  ]
  return <>{places.map(tomato)}</>
}

function Potatoes() {
  const potato = ([x, y, s, fill]: Place, i: number) => (
    <g key={i} transform={`translate(${x} ${y}) scale(${s}) rotate(${i * 23 - 20})`}>
      <ellipse rx="34" ry="23" fill={fill} />
      <g fill="#6b4a26" fillOpacity="0.55">
        <ellipse cx="-12" cy="-4" rx="2.6" ry="1.8" />
        <ellipse cx="9" cy="6" rx="2.4" ry="1.7" />
        <ellipse cx="16" cy="-8" rx="2" ry="1.4" />
        <ellipse cx="-4" cy="10" rx="2.2" ry="1.5" />
      </g>
    </g>
  )
  const places: Place[] = [
    [140, 76, 1.2, '#b58a55'],
    [76, 96, 1.1, '#a87b47'],
    [116, 48, 0.95, '#c19662'],
    [194, 108, 0.95, '#ad8250'],
    [42, 120, 0.85, '#bc9059'],
  ]
  return <>{places.map(potato)}</>
}

export function CropPhoto({ crop, alt }: { crop: Crop; alt: string }) {
  return (
    <svg viewBox="0 0 240 150" role="img" aria-label={alt}>
      <Backdrop />
      {crop === 'onion' && <Onions />}
      {crop === 'tomato' && <Tomatoes />}
      {crop === 'potato' && <Potatoes />}
    </svg>
  )
}
