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
            <linearGradient id="steel-grad" x1="0.5" y1="0" x2="0.5" y2="1">
                <stop offset="0%" stopColor="#f3f4f6" />
                <stop offset="100%" stopColor="#9ca3af" />
            </linearGradient>
        </defs>
        <path 
            d="M2 3 L12 21 L22 3 H17 L12 13 L7 3 H2 Z"
            fill="url(#steel-grad)" 
            stroke="#4b5563"
            strokeWidth="0.5" 
        />
        <path
            d="M7 3 L12 13 L17 3"
            fill="none"
            stroke="#000"
            strokeWidth="1.5"
            strokeOpacity="0.1"
        />
    </svg>
  );
}
