/**
 * Hero diagram (`gx` in the bundle): the dashboard's decorative SVG —
 * a grid, a number line with the wave 3–4–5, a "3 + 2 = 5" card and a
 * "print(3 + 2)" card.
 */
export function HeroDiagram() {
  return (
    <svg className="hero-diagram" viewBox="0 0 390 218" aria-hidden="true">
      <defs>
        <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#ab9be5" strokeWidth="1" opacity=".25" />
        </pattern>
      </defs>
      <path d="M30 0h360v218H0z" fill="url(#grid)" />
      <path
        d="M46 188h320m-52-176v184"
        stroke="#a395db"
        opacity=".42"
        strokeDasharray="4 4"
      />
      <circle cx="313" cy="65" r="52" fill="#deeff0" opacity=".95" />
      <circle cx="312" cy="65" r="32" fill="none" stroke="#8ec9bb" strokeDasharray="3 5" />
      <path
        d="M47 183H168 M53 177v12 M108 177v12 M163 177v12 M53 170 Q80.5 138 108 170 Q135.5 138 163 170"
        fill="none"
        stroke="#8976c7"
        strokeWidth="1.7"
      />
      <g fill="#6548a5" fontSize="11" textAnchor="middle" fontFamily="monospace">
        <text x="53" y="203">3</text>
        <text x="108" y="203">4</text>
        <text x="163" y="203">5</text>
      </g>
      <g transform="translate(75 42) rotate(-9 95 37)">
        <rect x="0" y="6" width="183" height="66" rx="15" fill="#c8b8f3" opacity=".6" />
        <rect width="183" height="66" rx="15" fill="#fff" stroke="#e1d6f9" />
        <text
          x="91.5"
          y="42"
          textAnchor="middle"
          fill="#5c3bb2"
          fontFamily="Georgia,serif"
          fontSize="33"
          fontStyle="italic"
        >
          3 + 2 = 5
        </text>
      </g>
      <g transform="translate(160 113) rotate(7 93 30)">
        <rect y="5" width="190" height="53" rx="12" fill="#c1b0ef" opacity=".65" />
        <rect width="190" height="53" rx="12" fill="#463177" />
        <text x="95" y="33" textAnchor="middle" fill="#fff" fontFamily="monospace" fontSize="19">
          <tspan fill="#c9b5ff">print</tspan>(3 + 2)
        </text>
      </g>
      <path
        d="M305 35v16m-8-8h16M63 115v13m-6.5-6.5h13"
        stroke="#8069c4"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
