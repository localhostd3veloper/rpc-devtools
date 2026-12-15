export function Mark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <g fill="#FC8C45">
        <rect x="10" y="4" width="4" height="4" />
        <rect x="6" y="8" width="4" height="6" />
        <rect x="2" y="14" width="4" height="4" />
        <rect x="6" y="18" width="4" height="6" />
        <rect x="10" y="24" width="4" height="4" />
      </g>
      <path
        d="M19 6h.5a3 3 0 0 1 3 3v3.5a3.5 3.5 0 0 0 3.5 3.5a3.5 3.5 0 0 0-3.5 3.5V23a3 3 0 0 1-3 3H19"
        stroke="#ECE9E2"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
