import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 460 120"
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
        {/* Narrow Card Binder Icon - Centered vertically */}
        <g transform="translate(10, 15)">
            {/* Binder Body */}
            <rect x="0" y="0" width="55" height="90" rx="8" fill="url(#logo-gold-grad)" />
            
            {/* Binding/Spine Detail - Using updated navy hue to match bg: #192435 */}
            <rect x="0" y="0" width="10" height="90" rx="2" fill="#192435" opacity="0.3" />
            
            {/* Card Slots / Sleeves */}
            <g opacity="0.6">
                <path d="M15 20H48C49.1 20 50 20.9 50 22V35C50 36.1 49.1 37 48 37H15C13.9 37 13 36.1 13 35V22C13 20.9 13.9 20 15 20Z" fill="#192435" />
                <path d="M15 45H48C49.1 45 50 45.9 50 47V60C50 61.1 49.1 62 48 62H15C13.9 62 13 61.1 13 60V47C13 45.9 13.9 45 15 45Z" fill="#192435" />
                <path d="M15 70H48C49.1 70 50 70.9 50 72V80H13V72C13 70.9 13.9 70 15 70Z" fill="#192435" />
            </g>

            {/* Binder Rings / Stitching Detail */}
            <circle cx="5" cy="20" r="2" fill="#192435" opacity="0.5" />
            <circle cx="5" cy="45" r="2" fill="#192435" opacity="0.5" />
            <circle cx="5" cy="70" r="2" fill="#192435" opacity="0.5" />
            
            {/* Clasp */}
            <rect x="52" y="38" width="4" height="14" rx="1.5" fill="#192435" opacity="0.4" />
        </g>
        
        {/* Text Block - Increased horizontal offset to 105 for more room */}
        <g textAnchor="start" fontFamily="Inter, sans-serif" fill="url(#logo-gold-grad)">
            <text x="105" y="42" fontSize="34" fontWeight="900" opacity="0.95" letterSpacing="0.08em">MY</text>
            <text x="105" y="78" fontSize="44" fontWeight="900" letterSpacing="0.02em">TICKET</text>
            <text x="105" y="105" fontSize="36" fontWeight="800" letterSpacing="0.08em">BOOK</text>
        </g>
      </g>
    </svg>
  );
}
