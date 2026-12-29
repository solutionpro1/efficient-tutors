export function DashboardSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7 animate-pulse">
      {/* Hero Banner Skeleton */}
      <div className="rounded-3xl bg-navy/15 h-40 sm:h-44 p-6 sm:p-8 flex flex-col justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-navy/20 shrink-0" />
          <div className="space-y-2 flex-1 max-w-md">
            <div className="h-3.5 w-28 rounded-full bg-navy/20" />
            <div className="h-7 w-56 rounded-xl bg-navy/25" />
          </div>
        </div>
        <div className="h-3.5 w-3/4 max-w-lg rounded-full bg-navy/15" />
      </div>

      {/* KPI Strip Skeleton */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="p-5 rounded-2xl bg-white border border-navy/10 space-y-2.5"
          >
            <div className="h-3 w-24 rounded-full bg-navy/10" />
            <div className="h-7 w-14 rounded-lg bg-navy/15" />
          </div>
        ))}
      </div>

      {/* Section Cards Skeleton */}
      <div className="rounded-3xl bg-white border border-navy/10 p-6 sm:p-7 space-y-4">
        <div className="h-5 w-52 rounded-lg bg-navy/15" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 rounded-2xl bg-cream border border-navy/10 p-4 space-y-3"
            >
              <div className="flex justify-between">
                <div className="h-4 w-20 rounded-full bg-navy/10" />
                <div className="h-4 w-16 rounded-full bg-navy/10" />
              </div>
              <div className="h-4 w-3/4 rounded-lg bg-navy/15" />
              <div className="h-3 w-1/2 rounded-lg bg-navy/10" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CardGridSkeleton({ count = 6 }) {
  return (
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="p-6 rounded-3xl bg-white border border-navy/10 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="h-4 w-24 rounded-full bg-navy/10" />
            <div className="h-4 w-16 rounded-full bg-navy/10" />
          </div>
          <div className="space-y-2">
            <div className="h-5 w-4/5 rounded-lg bg-navy/15" />
            <div className="h-3.5 w-1/2 rounded-lg bg-navy/10" />
          </div>
          <div className="space-y-2 pt-1">
            <div className="h-3 w-2/3 rounded-full bg-navy/10" />
            <div className="h-3 w-1/2 rounded-full bg-navy/10" />
          </div>
          <div className="h-10 w-full rounded-xl bg-navy/10 mt-3" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="p-4 rounded-2xl bg-cream/60 border border-navy/10 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 flex-1">
            <div className="w-9 h-9 rounded-full bg-navy/15 shrink-0" />
            <div className="space-y-2 flex-1 max-w-xs">
              <div className="h-3.5 w-36 rounded-lg bg-navy/15" />
              <div className="h-3 w-48 rounded-lg bg-navy/10" />
            </div>
          </div>
          <div className="h-7 w-20 rounded-xl bg-navy/10 shrink-0" />
        </div>
      ))}
    </div>
  );
}