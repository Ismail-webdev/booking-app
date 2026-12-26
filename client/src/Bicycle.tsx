const Wheel = ({ x }: { x: number }) => (
  <g transform={`translate(${x} 190)`} fill="none">
    <circle r="92" stroke="#14213a" strokeWidth="11" />
    <circle r="82" stroke="#fff" strokeWidth="5" />
    {Array.from({ length: 12 }, (_, i) => (
      <line key={i} x1="0" y1="10" x2="0" y2="80" stroke="#14213a" strokeWidth="1.5" transform={`rotate(${i * 30})`} />
    ))}
    <circle r="11" fill="#14213a" />
  </g>
);

export const Bicycle = () => (
  <svg className="bicycle" viewBox="0 0 500 300" aria-hidden="true">
    <ellipse cx="250" cy="287" rx="235" ry="7" fill="#5fb5a9" />
    <Wheel x={110} />
    <Wheel x={390} />
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M110 190 L222 198 L185 88 Z M185 88 L340 84 L222 198" stroke="#d3311f" strokeWidth="11" />
      <path d="M334 62 L348 112 Q358 150 390 190" stroke="#d3311f" strokeWidth="11" />
      <path d="M185 88 L176 58" stroke="#14213a" strokeWidth="8" />
      <path d="M148 54 Q176 46 206 56" stroke="#14213a" strokeWidth="14" />
      <path d="M334 62 L330 46 L362 42 Q392 44 384 70 Q378 88 358 84" stroke="#14213a" strokeWidth="9" />
      <path d="M110 179 L222 174 M110 201 L222 222" stroke="#14213a" strokeWidth="3" />
      <circle cx="222" cy="198" r="24" stroke="#14213a" strokeWidth="7" fill="#fff" />
      <path d="M222 198 L252 238 M240 240 L266 236" stroke="#14213a" strokeWidth="8" />
    </g>
  </svg>
);
