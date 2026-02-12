import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 50"
      fill="none"
      {...props}
    >
      <defs>
        <linearGradient id="logo-gold-grad" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <filter id="logo-shadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow
            dx="1"
            dy="1"
            stdDeviation="1"
            floodColor="#000"
            floodOpacity="0.4"
          />
        </filter>
      </defs>

      {/* Icon */}
      <g transform="translate(0, 2)" filter="url(#logo-shadow)">
        {/* Shield */}
        <path
          d="M22 0 C 25 2, 44 8, 44 22 C 44 36, 25 42, 22 44 C 19 42, 0 36, 0 22 C 0 8, 19 2, 22 0 Z"
          fill="#1D4ED8"
          stroke="url(#logo-gold-grad)"
          strokeWidth="2.5"
        />
        {/* Lock */}
        <g transform="translate(0, -3)">
          <path
            d="M16 12 A 6 6 0 0 1 28 12 L 28 19"
            stroke="url(#logo-gold-grad)"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
          />
          <rect
            x="13"
            y="18"
            width="18"
            height="13"
            fill="url(#logo-gold-grad)"
            rx="2"
          />
          <circle cx="22" cy="24" r="2" fill="#1D4ED8" />
        </g>
      </g>

      {/* Text */}
      <g transform="translate(58, 0)">
        <text
          x="0"
          y="20"
          fontFamily="Inter, sans-serif"
          fontSize="14"
          fill="#E0E0E0"
          fontWeight="500"
        >
          THE
        </text>
        <text
          x="0"
          y="42"
          fontFamily="Inter, sans-serif"
          fontSize="22"
          fill="white"
          fontWeight="800"
          letterSpacing="1"
        >
          CERT LOCKER
        </text>
      </g>
    </svg>
  );
}
