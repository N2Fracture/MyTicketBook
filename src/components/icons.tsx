import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 280 100"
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
        {/* Certificate Icon - Re-centered and scaled */}
        <g transform="translate(10, 10) scale(0.85)">
            <path 
              d="M16 41L4 49L52 79L64 71Z"
              stroke="url(#logo-gold-grad)" strokeWidth="3" fill="none" strokeLinejoin="round"
            />
             <path 
              d="M23 32L7 42L63 78L79 68Z"
              stroke="url(#logo-gold-grad)" strokeWidth="3" fill="none" strokeLinejoin="round"
            />
            <g>
              <path 
                d="M30 23L10 35L76 77L96 65Z"
                fill="url(#logo-gold-grad)"
              />
              <g fill="#172554">
                <rect x="36" y="38" width="35" height="3" />
                <rect x="36" y="45" width="35" height="3" />
                <rect x="36" y="52" width="22" height="3" />
              </g>
              <g transform="translate(62 52)">
                  <path d="M12.5,0.5 C19.1,0.5 24.5,5.9 24.5,12.5 C24.5,19.1 19.1,24.5 12.5,24.5 C5.9,24.5 0.5,19.1 0.5,12.5 C0.5,5.9 5.9,0.5 12.5,0.5 Z" fill="url(#logo-gold-grad)" />
                  <path d="M12.5,4.5 C17,4.5 20.5,8 20.5,12.5 C20.5,17 17,20.5 12.5,20.5 C8,20.5 4.5,17 4.5,12.5 C4.5,8 8,4.5 12.5,4.5 Z" fill="#172554" />
                  <path d="M9 23 L6 30 L12.5 27 L19 30 L16 23" fill="url(#logo-gold-grad)" />
              </g>
            </g>
        </g>
        
        {/* Text */}
        <g textAnchor="start" fontFamily="Inter, sans-serif" fill="#FBBF24">
            <text x="115" y="48" fontSize="36" fontWeight="900" letterSpacing="1" fill="url(#logo-gold-grad)">CERT</text>
            <text x="210" y="32" fontSize="14" fontWeight="700" opacity="0.9">THE</text>
            <text x="115" y="75" fontSize="22" fontWeight="700" letterSpacing="0.5" opacity="0.9">LOCKER</text>
        </g>
      </g>
    </svg>
  );
}
