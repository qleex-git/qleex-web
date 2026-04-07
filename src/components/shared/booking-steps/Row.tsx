export function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between text-sm">
      <span className="text-xs text-text-muted uppercase tracking-wide shrink-0">{label}</span>
      <span className="font-medium text-foreground text-right max-w-[70%] break-words">{value}</span>
    </div>
  )
}
