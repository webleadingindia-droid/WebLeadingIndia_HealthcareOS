"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <div className="p-10 text-center"><h1 className="text-lg font-semibold">Something went wrong</h1><p className="mt-2 text-sm text-slate-500">Your data has not been changed.</p><button type="button" onClick={reset} className="mt-4 rounded-lg bg-brand-700 px-4 py-2 text-sm text-white">Try again</button></div>;
}
