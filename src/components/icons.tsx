import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 80 24"
      fill="none"
      {...props}
    >
      <defs>
        <linearGradient id="steel-main" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#e5e7eb" />
          <stop offset="50%" stopColor="#f9fafb" />
          <stop offset="100%" stopColor="#9ca3af" />
        </linearGradient>
        <linearGradient id="steel-highlight" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#f9fafb" />
          <stop offset="100%" stopColor="#e5e7eb" />
        </linearGradient>
        <filter id="weld-effect" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="1.5" dy="1.5" stdDeviation="1" floodColor="#000" floodOpacity="0.4" />
        </filter>
      </defs>
      
      {/* V shape */}
      <g filter="url(#weld-effect)">
        {/* Base layer for shadow/darker part of the V */}
        <path 
            d="M2 1 L10 23 H 14 L 22 1 H 17 L 12 11 L 7 1 H 2 Z"
            fill="#6b7280"
        />

        {/* Main V shape with gradient */}
        <path 
            d="M3 1 L10.5 22 L13.5 22 L21 1 H 16.5 L 12 10 L 7.5 1 H 3 Z"
            fill="url(#steel-main)"
            stroke="#4b5563"
            strokeWidth="0.5"
        />

        {/* Highlight on the left edge */}
        <path 
            d="M3.5 1 L10.75 21.5 L10.25 21.5 L 3 1 Z"
            fill="url(#steel-highlight)"
            fillOpacity="0.8"
        />

        {/* Inner shadow/crease */}
        <path
            d="M7.5 1 L12 10 L16.5 1"
            fill="none"
            stroke="#000"
            strokeWidth="0.75"
            strokeOpacity="0.1"
        />
      </g>

      {/* AULT text */}
      <g filter="url(#weld-effect)">
          <text
            x="24"
            y="17"
            fontFamily="sans-serif"
            fontSize="12"
            fontWeight="900"
            fill="url(#steel-main)"
            stroke="#4b5563"
            strokeWidth="0.3"
            letterSpacing="0.5"
          >
            AULT
          </text>
      </g>
    </svg>
  );
}
