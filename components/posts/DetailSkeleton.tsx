// Instant skeleton shown while a detail page renders on the server, so a
// card click immediately swaps to a page-shaped placeholder instead of
// leaving the list untouched until the data arrives.
export function PostDetailSkeleton({ withImage = false }: { withImage?: boolean }) {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="h-9 w-24 animate-pulse rounded-full bg-slate-100" />
      <section className="space-y-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <div className="h-7 w-3/4 animate-pulse rounded bg-slate-100" />
        <div className="h-7 w-1/2 animate-pulse rounded bg-slate-100" />
        <div className="flex gap-2 pt-1">
          <div className="h-6 w-16 animate-pulse rounded-full bg-slate-100" />
          <div className="h-6 w-20 animate-pulse rounded-full bg-slate-100" />
          <div className="h-6 w-14 animate-pulse rounded-full bg-slate-100" />
        </div>
        {withImage ? <div className="aspect-[3/2] w-full animate-pulse rounded-xl bg-slate-100" /> : null}
        <div className="space-y-2 pt-2">
          <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
        </div>
      </section>
      <section className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <div className="h-5 w-24 animate-pulse rounded bg-slate-100" />
        <div className="mt-3 h-10 w-40 animate-pulse rounded-full bg-slate-100" />
      </section>
    </div>
  );
}

export function NewsDetailSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="h-9 w-24 animate-pulse rounded-full bg-slate-100" />
      <section className="space-y-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
        <div className="h-8 w-4/5 animate-pulse rounded bg-slate-100" />
        <div className="h-8 w-3/5 animate-pulse rounded bg-slate-100" />
        <div className="h-4 w-40 animate-pulse rounded bg-slate-100" />
        <div className="aspect-video w-full animate-pulse rounded-xl bg-slate-100" />
        <div className="space-y-2 pt-2">
          <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-11/12 animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100" />
        </div>
      </section>
    </div>
  );
}
