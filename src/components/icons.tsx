import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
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
      
      <g filter="url(#weld-effect)">
        {/* Base layer for shadow/darker part of the V */}
        <path 
            d="M3 3 L12 21 L21 3 H16 L12 11 L8 3 H3 Z" 
            fill="#6b7280"
        />

        {/* Main V shape with gradient */}
        <path 
            d="M4 3 L12 19 L20 3 H15.5 L12 10 L8.5 3 H4 Z"
            fill="url(#steel-main)"
            stroke="#4b5563"
            strokeWidth="0.5"
        />

        {/* Highlight on the left edge */}
        <path 
            d="M4.5 3 L12 18 L11.5 18 L4 3 H4.5 Z"
            fill="url(#steel-highlight)"
            fillOpacity="0.8"
        />

        {/* Inner shadow/crease */}
        <path
            d="M8.5 3 L12 10 L15.5 3"
            fill="none"
            stroke="#000"
            strokeWidth="0.75"
            strokeOpacity="0.1"
        />
      </g>
    </svg>
  );
}
