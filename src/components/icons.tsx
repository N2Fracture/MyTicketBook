import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 295 100"
      fill="none"
      {...props}
    >
      <defs>
        <linearGradient id="logo-gold-grad" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#FDE08D" />
          <stop offset="60%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
        <filter id="logo-shadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow
            dx="0"
            dy="3"
            stdDeviation="3"
            floodColor="#000"
            floodOpacity="0.4"
          />
        </filter>
      </defs>

      <g filter="url(#logo-shadow)">
        {/* Straightened Certificate Icon */}
        <g transform="translate(15, 20)">
            {/* Main Certificate Paper */}
            <rect x="0" y="0" width="80" height="55" rx="4" fill="url(#logo-gold-grad)" />
            
            {/* Text lines */}
            <g fill="#172554">
                <rect x="10" y="10" width="40" height="3" />
                <rect x="10" y="18" width="60" height="3" />
                <rect x="10" y="26" width="60" height="3" />
                <rect x="10" y="34" width="30" height="3" />
            </g>
            
            {/* Seal */}
            <g transform="translate(52, 27)">
                <circle cx="12" cy="12" r="12" fill="#172554" />
                <path d="M12,2 C17.5,2 22,6.5 22,12 C22,17.5 17.5,22 12,22 C6.5,22 2,17.5 2,12 C2,6.5 6.5,2 12,2 Z M12,4 C16.4,4 20,7.6 20,12 C20,16.4 16.4,20 12,20 C7.6,20 4,16.4 4,12 C4,7.6 7.6,4 12,4 Z" fill="url(#logo-gold-grad)" />
                <path d="M12 7 L14 11 L18 11 L15 14 L16 18 L12 15.5 L8 18 L9 14 L6 11 L10 11 Z" fill="url(#logo-gold-grad)" />
            </g>
        </g>
        
        {/* Text */}
        <g textAnchor="start" fontFamily="Inter, sans-serif" fill="url(#logo-gold-grad)">
            <text x="105" y="40" fontSize="14" fontWeight="700" opacity="0.9">THE</text>
            <text x="105" y="70" letterSpacing="1">
                <tspan fontSize="30" fontWeight="900">CERT</tspan>
                <tspan fontSize="24" fontWeight="800" dx="5">LOCKER</tspan>
            </text>
        </g>
      </g>
    </svg>
  );
}
