import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 220 24"
      fill="none"
      {...props}
    >
      <defs>
        <linearGradient id="steel-main" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#e5e7eb" />
          <stop offset="50%" stopColor="#f9fafb" />
          <stop offset="100%" stopColor="#9ca3af" />
        </linearGradient>
        <filter id="weld-effect" x="-10%" y="-10%" width="120%" height="120%">
            <feDropShadow dx="1.5" dy="1.5" stdDeviation="1" floodColor="#000" floodOpacity="0.4" />
        </filter>
      </defs>
      
      <g filter="url(#weld-effect)">
          <text
            x="0"
            y="20"
            fontFamily="sans-serif"
            fontSize="20"
            fontWeight="900"
            fill="url(#steel-main)"
            letterSpacing="0.5"
          >
            THE CERT LOCKER
          </text>
      </g>
    </svg>
  );
}
