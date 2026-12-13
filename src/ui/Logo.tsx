/** The Moltol mark: a balance with an onion on one pan and a rupee coin on the other. */
export function Logo({ size = 44 }: { size?: number }) {
  return (
    <svg
      className="logo"
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="38" y="102" width="44" height="7" rx="3.5" fill="#1e1420" />
      <rect x="57" y="30" width="6" height="74" rx="3" fill="#1e1420" />
      <rect x="12" y="26" width="96" height="6" rx="3" fill="#1e1420" />
      <g stroke="#1e1420" strokeWidth="2" strokeLinecap="round">
        <path d="M15 32L4 70M15 32L36 70M105 32L84 70M105 32L116 70" />
      </g>
      <path d="M2 70H38Q38 88 20 88Q2 88 2 70Z" fill="#1e1420" />
      <path d="M82 70H118Q118 88 100 88Q82 88 82 70Z" fill="#1e1420" />
      <g transform="translate(20 71) scale(.64) translate(-32 -54)">
        <path
          d="M32 12c2 6 3 8 3 10 9 2 15 9 15 17 0 10-8 15-18 15s-18-5-18-15c0-8 6-15 15-17 0-2 1-4 3-10z"
          fill="#7a2350"
        />
        <path
          d="M26 28c-4 4-5 9-3 15M38 28c4 4 5 9 3 15M32 26v24"
          stroke="#f3dfe8"
          strokeWidth="2.4"
          fill="none"
          strokeLinecap="round"
        />
      </g>
      <circle cx="100" cy="57" r="13" fill="#e3a400" stroke="#1e1420" strokeWidth="2.5" />
      <path
        d="M94.5 51.5h11M94.5 56h11M95.5 51.5c6.5 0 6.5 9 0 9L103 68"
        fill="none"
        stroke="#1e1420"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="60" cy="29" r="7.5" fill="#e3a400" stroke="#1e1420" strokeWidth="3" />
    </svg>
  )
}
