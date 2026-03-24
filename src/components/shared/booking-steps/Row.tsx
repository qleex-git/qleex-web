export function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between text-sm">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="font-medium text-right max-w-[70%] break-words">{value}</span>
    </div>
  )
}
