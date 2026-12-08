import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6">
      <h2 className="text-xl font-bold text-zinc-950 dark:text-zinc-50">
        Page Not Found
      </h2>
      <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5">
        The requested bill or page could not be found.
      </p>
      <Link
        href="/"
        className="mt-4 inline-flex items-center px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition"
      >
        Back to Overview
      </Link>
    </div>
  );
}
