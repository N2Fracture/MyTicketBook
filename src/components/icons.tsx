import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 420 120"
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
            
            {/* Binding/Spine Detail - Using updated navy hue to match bg: HSL(216, 45%, 11%) */}
            <rect x="0" y="0" width="10" height="90" rx="2" fill="#0f151e" opacity="0.2" />
            
            {/* Card Slots / Sleeves */}
            <g opacity="0.6">
                <path d="M15 20H48C49.1 20 50 20.9 50 22V35C50 36.1 49.1 37 48 37H15C13.9 37 13 36.1 13 35V22C13 20.9 13.9 20 15 20Z" fill="#0f151e" />
                <path d="M15 45H48C49.1 45 50 45.9 50 47V60C50 61.1 49.1 62 48 62H15C13.9 62 13 61.1 13 60V47C13 45.9 13.9 45 15 45Z" fill="#0f151e" />
                <path d="M15 70H48C49.1 70 50 70.9 50 72V80H13V72C13 70.9 13.9 70 15 70Z" fill="#0f151e" />
            </g>

            {/* Binder Rings / Stitching Detail */}
            <circle cx="5" cy="20" r="2" fill="#0f151e" opacity="0.4" />
            <circle cx="5" cy="45" r="2" fill="#0f151e" opacity="0.4" />
            <circle cx="5" cy="70" r="2" fill="#0f151e" opacity="0.4" />
            
            {/* Clasp */}
            <rect x="52" y="38" width="4" height="14" rx="1.5" fill="#0f151e" opacity="0.3" />
        </g>
        
        {/* Text Block - Aligned vertically to match icon top (15) and bottom (105) */}
        <g textAnchor="start" fontFamily="Inter, sans-serif" fill="url(#logo-gold-grad)">
            {/* "MY" is even larger and positioned to balance the top */}
            <text x="85" y="42" fontSize="32" fontWeight="900" opacity="0.95" letterSpacing="0.05em">MY</text>
            <text x="85" y="78" fontSize="42" fontWeight="900" letterSpacing="0.01em">TICKET</text>
            <text x="85" y="105" fontSize="34" fontWeight="800" letterSpacing="0.05em">BOOK</text>
        </g>
      </g>
    </svg>
  );
}
