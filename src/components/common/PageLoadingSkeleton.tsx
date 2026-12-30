export function PageLoadingSkeleton({ dashboard = false }: { dashboard?: boolean }) {
  return (
    <div role="status" aria-label="Loading page" aria-live="polite" className="min-h-[70vh] animate-pulse bg-[#F7F4ED]">
      <span className="sr-only">Loading page content…</span>
      {dashboard ? (
        <div className="mx-auto grid min-h-[70vh] max-w-[1600px] gap-5 p-4 sm:p-6 lg:grid-cols-[250px_minmax(0,1fr)] lg:p-8">
          <aside className="hidden rounded-2xl border border-[#E9E3D8] bg-white p-5 lg:block">
            <div className="mb-8 h-9 w-36 rounded-lg bg-[#E9E3D8]" />
            <div className="space-y-3">{Array.from({ length: 11 }, (_, i) => <div key={i} className="h-10 rounded-lg bg-[#F0ECE4]" />)}</div>
          </aside>
          <main className="min-w-0 space-y-5">
            <div className="h-16 rounded-xl bg-white" />
            <div className="h-48 rounded-2xl bg-[#E9E3D8] sm:h-56" />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-32 rounded-xl bg-white" />)}</div>
            <div className="h-64 rounded-xl bg-white" />
          </main>
        </div>
      ) : (
        <main className="mx-auto min-h-[70vh] max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <div className="h-10 w-full rounded-full bg-white" />
          <div className="h-64 rounded-2xl bg-[#E9E3D8] sm:h-80" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-28 rounded-xl bg-white sm:h-36" />)}</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <div key={i} className="h-64 rounded-xl bg-white" />)}</div>
        </main>
      )}
    </div>
  );
}
