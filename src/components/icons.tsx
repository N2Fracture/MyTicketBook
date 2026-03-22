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
        {/* Ticket Book Icon */}
        <g transform="translate(15, 20)">
            {/* Folder/Book Background */}
            <rect x="0" y="5" width="70" height="50" rx="4" fill="url(#logo-gold-grad)" />
            {/* Top flap/tab */}
            <path d="M0 9C0 6.79086 1.79086 5 4 5H25L30 0H66C68.2091 0 70 1.79086 70 4V5H0V9Z" fill="url(#logo-gold-grad)" />
            
            {/* Protruding Tickets */}
            <rect x="10" y="-8" width="50" height="20" rx="2" fill="#172554" opacity="0.4" />
            <rect x="15" y="-4" width="40" height="15" rx="2" fill="#172554" opacity="0.7" />
            
            {/* Ticket details on the folder */}
            <g fill="#172554">
                <rect x="10" y="15" width="25" height="3" rx="1" />
                <rect x="10" y="22" width="50" height="3" rx="1" />
                <rect x="10" y="29" width="50" height="3" rx="1" />
                <rect x="10" y="36" width="35" height="3" rx="1" />
            </g>
            
            {/* Small book 'rings' or binding */}
            <circle cx="4" cy="18" r="2.5" fill="#172554" opacity="0.5" />
            <circle cx="4" cy="42" r="2.5" fill="#172554" opacity="0.5" />
        </g>
        
        {/* Text */}
        <g textAnchor="start" fontFamily="Inter, sans-serif" fill="url(#logo-gold-grad)">
            <text x="100" y="30" fontSize="14" fontWeight="700" opacity="0.9" letterSpacing="0.05em">MY</text>
            <text x="100" y="62" fontSize="32" fontWeight="900" letterSpacing="0.02em">TICKET</text>
            <text x="100" y="88" fontSize="26" fontWeight="800" letterSpacing="0.02em">BOOK</text>
        </g>
      </g>
    </svg>
  );
}
