import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 150 170"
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
        {/* Shield Shape */}
        <path
          d="M75 2 C 10 40, 10 115, 75 168 C 140 115, 140 40, 75 2 Z"
          fill="#172554"
          stroke="url(#logo-gold-grad)"
          strokeWidth="5"
        />

        {/* Certificate Icon */}
        <g transform="translate(37 25) scale(0.8)">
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
        <g textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight="800" fill="#FBBF24" letterSpacing="1">
          <text x="75" y="118" fontSize="16">
            THE CERT
          </text>
          <text x="75" y="142" fontSize="22">
            LOCKER
          </text>
        </g>
      </g>
    </svg>
  );
}