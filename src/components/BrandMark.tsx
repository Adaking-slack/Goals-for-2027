export function BrandMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#2c3e35" />
      <circle cx="32" cy="32" r="15" fill="none" stroke="#f7f4ee" strokeWidth="3.5" />
      <path
        d="M32 22v10l7 4.5"
        fill="none"
        stroke="#d8a273"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="32" r="2.75" fill="#f7f4ee" />
    </svg>
  );
}
