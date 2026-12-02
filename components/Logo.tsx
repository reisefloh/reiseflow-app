/** App mark (same drawing as app/icon.svg): the trace of three hops, the flea is the dot at the end. `plain` drops the dark tile and draws in the current text color. */
export function Logo({ className, plain }: { className?: string; plain?: boolean }) {
  if (plain)
    return (
      <svg viewBox="40 150 450 290" className={className} aria-hidden>
        <path d="M66 404 Q 128 110 190 404 Q 240 200 290 404 Q 328 280 366 404" fill="none" stroke="currentColor" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round" />
        <g fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round">
          <path d="M436 322 Q 446 290 472 284" />
          <path d="M410 320 Q 406 286 426 266" />
        </g>
        <circle cx="420" cy="364" r="48" fill="currentColor" />
        <circle cx="434" cy="356" r="11" fill="var(--background)" />
      </svg>
    );
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden>
      <rect width="512" height="512" rx="112" fill="#101a3a" />
      <path d="M66 404 Q 128 110 190 404 Q 240 200 290 404 Q 328 280 366 404" fill="none" stroke="#f4b740" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" />
      <g fill="none" stroke="#f4b740" strokeWidth="11" strokeLinecap="round">
        <path d="M436 322 Q 446 290 472 284" />
        <path d="M410 320 Q 406 286 426 266" />
      </g>
      <circle cx="420" cy="364" r="44" fill="#f4b740" />
      <circle cx="434" cy="356" r="9" fill="#101a3a" />
    </svg>
  );
}
