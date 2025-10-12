// CompletionBurst.tsx
// Subtle, workplace-friendly completion animation at drop point

type CompletionBurstProps = {
  x: number
  y: number
}

export default function CompletionBurst({ x, y }: CompletionBurstProps) {
  const size = 40 // px
  const left = x - size / 2
  const top = y - size / 2

  return (
    <div
      className="pointer-events-none fixed z-40"
      style={{ left, top, width: size, height: size }}
    >
      {/* Outer ring with pop animation */}
      <div
        className="absolute inset-0 rounded-full border border-emerald-400/60"
        style={{ animation: "ring-pop var(--motion-d3) var(--ease-emphasized) both" }}
      />

      {/* Center badge with check icon */}
      <div className="absolute inset-0 grid place-items-center">
        <span
          className="grid place-items-center size-7 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
          style={{ animation: "tick-pop var(--motion-d2) var(--ease-emphasized) both" }}
        >
          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
          </svg>
        </span>
      </div>
    </div>
  )
}
