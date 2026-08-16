export function Spinner({ className = "" }: { className?: string }) {
  return (
    <div className={`inline-flex items-center justify-center ${className}`}>
      <div className="size-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
    </div>
  );
}

export function FullPageLoader() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3">
      <Spinner className="size-10" />
      <div className="text-xs uppercase tracking-widest text-muted-foreground">Loading</div>
    </div>
  );
}

export function SkeletonRow() {
  return (
    <div className="flex items-center gap-3 glass rounded-2xl px-4 py-3 animate-pulse">
      <div className="size-10 rounded-full bg-surface-2" />
      <div className="flex-1 space-y-2">
        <div className="h-3 w-32 bg-surface-2 rounded" />
        <div className="h-2 w-20 bg-surface-2 rounded" />
      </div>
      <div className="space-y-2 items-end flex flex-col">
        <div className="h-3 w-16 bg-surface-2 rounded" />
        <div className="h-2 w-10 bg-surface-2 rounded" />
      </div>
    </div>
  );
}

export function SkeletonCard({ className = "" }: { className?: string }) {
  return <div className={`glass rounded-3xl animate-pulse ${className}`} />;
}
