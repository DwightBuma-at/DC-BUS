import { Map as MapIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { SiteHeader } from "@/components/layout/SiteHeader";

export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col items-center justify-center px-4 pb-20 text-center">
        <img src="/images/bus.webp" alt="" width={640} height={527} className="h-auto w-64 sm:w-80" />
        <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl">Wrong stop</h1>
        <p className="mt-2 text-lg font-medium text-ink-soft">This page doesn’t exist.</p>
        <Link to="/" className="mt-6 flex h-12 items-center gap-2 rounded-full bg-brand px-6 font-bold text-white transition-colors hover:bg-brand-deep">
          <MapIcon className="size-5" aria-hidden="true" />
          Open map
        </Link>
      </main>
    </div>
  );
}
