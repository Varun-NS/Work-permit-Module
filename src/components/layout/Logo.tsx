/** "socampus" wordmark: navy extra-bold text with the red smile under "so" (the smile scales with the text). */
export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`relative inline-block select-none text-[1.9rem] leading-none ${className}`} aria-label="socampus">
      <span className="font-extrabold tracking-[-0.02em] text-navy" style={{ fontFamily: '"Open Sans", sans-serif' }}>
        socampus
      </span>
      <svg className="absolute left-[0.025em] top-[0.9em] h-[0.3em] w-[1.15em]" viewBox="0 0 44 14" fill="none" aria-hidden>
        <path d="M3 2 Q23 15 43 2" stroke="#E30613" strokeWidth="4.5" strokeLinecap="round" />
      </svg>
    </span>
  )
}
