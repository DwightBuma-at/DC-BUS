import type { Ref } from "react";

/** The driver's end of the bus. The wheel is turned from outside, once per frame. */
export function Dashboard({ wheelRef, visible }: { wheelRef: Ref<SVGGElement>; visible: boolean }) {
  return (
    <svg
      viewBox="0 0 1200 420"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 bottom-0 h-[44%] w-full transition-[translate,opacity] duration-500 ease-out-soft sm:h-[40%] ${
        visible ? "" : "translate-y-full opacity-0"
      }`}
    >
      <defs>
        <linearGradient id="dash" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#24406f" />
          <stop offset="0.35" stopColor="#152a4d" />
          <stop offset="1" stopColor="#0c1a33" />
        </linearGradient>
      </defs>
      <path d="M-400 190C-100 118 260 96 600 96s700 22 1000 94v400H-400z" fill="url(#dash)" />
      <path d="M-400 190C-100 118 260 96 600 96s700 22 1000 94" fill="none" stroke="#5ea6fb" strokeWidth="5" />
      <path d="M400 420V186c18-50 88-74 200-74s182 24 200 74v234z" fill="#0c1a33" />
      <g ref={wheelRef} style={{ transformOrigin: "600px 300px" }}>
        <path d="M446 290c60-18 92-16 118-5h72c26-11 58-13 118 5l-3 30c-54-11-86-4-108 21l-12 110h-62l-12-110c-22-25-54-32-108-21z" fill="#1b355f" />
        <circle cx="600" cy="300" r="160" fill="none" stroke="#070f20" strokeWidth="30" />
        <circle cx="600" cy="300" r="166" fill="none" stroke="#4a72ac" strokeWidth="5" />
        <circle cx="600" cy="300" r="40" fill="#1257e0" />
        <text x="600" y="310" textAnchor="middle" fill="#fff" fontSize="27" fontWeight="800">DC</text>
      </g>
    </svg>
  );
}
