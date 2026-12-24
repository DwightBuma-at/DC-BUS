/** Spiky outline for a durian, drawn once. */
const DURIAN = Array.from({ length: 36 }, (_, i) => {
  const angle = (i / 36) * Math.PI * 2;
  const r = i % 2 ? 1 : 0.84;
  return `${(Math.cos(angle) * 13 * r).toFixed(1)},${(Math.sin(angle) * 16 * r).toFixed(1)}`;
}).join(" ");

function Palm({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill="none" strokeLinecap="round">
      <path d="M0 0c2-12 1-24 5-36" stroke="#0a3fae" strokeWidth="3" />
      <path d="M5-36c-7-6-15-5-20 2M5-36c-5-9-13-12-20-9M5-36c1-9 8-14 16-12M5-36c7-5 16-3 19 4M5-36c5 1 11 6 11 13M5-36c-5 1-10 6-10 13" stroke="#0a3fae" strokeWidth="3.4" />
    </g>
  );
}

function Durian({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0-15v-7" stroke="#7a5b17" strokeWidth="3.4" strokeLinecap="round" />
      <polygon points={DURIAN} fill="#ffc93c" />
      <path d="M-5-9c-3 6-3 13 0 19M5-9c3 6 3 13 0 19M0-11v22" stroke="#e0a412" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="1.5 4" fill="none" />
    </g>
  );
}

/** Davao at a glance: Mount Apo, the city, the gulf, a Philippine eagle and durian. Decoration only. */
export function DavaoScene({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="120 8 780 132" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" className={className}>
      <circle cx="628" cy="52" r="24" fill="#ffc93c" />
      <circle cx="628" cy="52" r="36" fill="#fff" opacity="0.18" />

      <g fill="#fff" opacity="0.5">
        <path d="M694 58h38a7 7 0 0 0 0-14 11 11 0 0 0-21-3 9 9 0 0 0-16 4 6 6 0 0 0-1 13z" />
        <path d="M762 40h44a8 8 0 0 0 0-16 13 13 0 0 0-24-3 10 10 0 0 0-19 5 7 7 0 0 0-1 14z" />
      </g>

      {/* Mount Apo, with its uneven crown of peaks */}
      <path d="M250 140 372 72l34-14 26-24 14 6 12-12 16 11 13-5 24 26 40 18 40 8 92 54z" fill="#8fbdf8" />
      <path d="m406 58 26-24 14 6 12-12 16 11 13-5 24 26-17-4-10 8-13-9-12 10-14-10-12 9-11-7z" fill="#e6f1ff" />
      <path d="M130 140c70-10 112-46 190-44 66 2 104 26 176 22 74-4 116-26 190-20 74 6 128 22 214 14v28z" fill="#5e9cf2" />

      {/* Downtown */}
      <g fill="#3f82ea">
        <path d="M642 84h18v56h-18zM664 72h15v68h-15zM683 90h22v50h-22zM709 62h16v78h-16zM729 82h20v58h-20zM753 94h16v46h-16z" />
      </g>
      <g fill="#cfe2ff" opacity="0.8">
        <path d="M646 90h3v4h-3zM653 90h3v4h-3zM646 99h3v4h-3zM653 99h3v4h-3zM668 79h3v4h-3zM668 88h3v4h-3zM673 97h3v4h-3zM688 96h3v4h-3zM696 96h3v4h-3zM713 69h3v4h-3zM719 78h3v4h-3zM713 87h3v4h-3zM734 88h3v4h-3zM741 97h3v4h-3z" />
      </g>

      {/* Davao Gulf */}
      <path d="M0 122c60-6 120 6 180 0s120-6 180 0 120 6 180 0 120-6 180 0 120 6 180 0v18H0z" fill="#2f74e6" />
      <path d="M0 130c60-5 120 5 180 0s120-5 180 0 120 5 180 0 120-5 180 0 120 5 180 0v10H0z" fill="#1c62dc" />

      {/* Philippine eagle */}
      <path d="M496 34c13-11 28-12 39-2l5-4 5 4c11-10 26-9 39 2-13-3-25 0-34 8l-10 10-10-10c-9-8-21-11-34-8z" fill="#fff" />

      <Palm x={806} y={132} scale={1.35} />
      <Palm x={838} y={136} />
      <Durian x={862} y={116} />
      <Durian x={884} y={123} scale={0.8} />
    </svg>
  );
}
