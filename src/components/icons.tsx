import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 320 100"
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
        {/* Narrow Card Binder Icon */}
        <g transform="translate(20, 15)">
            {/* Binder Body */}
            <rect x="0" y="0" width="45" height="70" rx="6" fill="url(#logo-gold-grad)" />
            
            {/* Binding/Spine Detail */}
            <rect x="0" y="0" width="8" height="70" rx="2" fill="#172554" opacity="0.15" />
            
            {/* Card Slots / Sleeves */}
            <g opacity="0.6">
                <path d="M12 15H38C39.1046 15 40 15.8954 40 17V28C40 29.1046 39.1046 30 38 30H12C10.8954 30 10 29.1046 10 28V17C10 15.8954 10.8954 15 12 15Z" fill="#172554" />
                <path d="M12 35H38C39.1046 35 40 35.8954 40 37V48C40 49.1046 39.1046 50 38 50H12C10.8954 50 10 49.1046 10 48V37C10 35.8954 10.8954 35 12 35Z" fill="#172554" />
                <path d="M12 55H38C39.1046 55 40 55.8954 40 57V62H10V57C10 55.8954 10.8954 55 12 55Z" fill="#172554" />
            </g>

            {/* Binder Rings / Stitching Detail */}
            <circle cx="4" cy="15" r="1.5" fill="#172554" opacity="0.4" />
            <circle cx="4" cy="35" r="1.5" fill="#172554" opacity="0.4" />
            <circle cx="4" cy="55" r="1.5" fill="#172554" opacity="0.4" />
            
            {/* Elastic strap or clasp */}
            <rect x="42" y="30" width="3" height="10" rx="1" fill="#172554" opacity="0.3" />
        </g>
        
        {/* Text */}
        <g textAnchor="start" fontFamily="Inter, sans-serif" fill="url(#logo-gold-grad)">
            <text x="85" y="30" fontSize="14" fontWeight="700" opacity="0.9" letterSpacing="0.05em">MY</text>
            <text x="85" y="62" fontSize="32" fontWeight="900" letterSpacing="0.02em">TICKET</text>
            <text x="85" y="88" fontSize="26" fontWeight="800" letterSpacing="0.02em">BOOK</text>
        </g>
      </g>
    </svg>
  );
}
