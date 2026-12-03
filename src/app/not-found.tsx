import Link from "next/link";
export default function NotFound() {
  return <div className="p-10 text-center"><h1 className="text-lg font-semibold">Page not found</h1><Link href="/" className="mt-3 inline-block text-sm text-brand-700 underline">Back to role selection</Link></div>;
}
