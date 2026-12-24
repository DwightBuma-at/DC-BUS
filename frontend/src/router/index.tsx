import { lazy, Suspense } from "react";
import { createBrowserRouter } from "react-router-dom";

const LiveMapPage = lazy(() =>
  import("@/pages/live-map").then((m) => ({ default: m.LiveMapPage }))
);
const RoutesPage = lazy(() =>
  import("@/pages/routes").then((m) => ({ default: m.RoutesPage }))
);
const AboutPage = lazy(() =>
  import("@/pages/about").then((m) => ({ default: m.AboutPage }))
);
const NotFoundPage = lazy(() =>
  import("@/pages/not-found").then((m) => ({ default: m.NotFoundPage }))
);

function PageLoader() {
  return (
    <div className="h-dvh" role="status" aria-label="Loading">
      <div className="h-17 bg-brand lg:h-20 short:h-14" />
    </div>
  );
}

function withSuspense(element: React.ReactNode) {
  return <Suspense fallback={<PageLoader />}>{element}</Suspense>;
}

export const router = createBrowserRouter([
  { path: "/", element: withSuspense(<LiveMapPage />) },
  { path: "/routes", element: withSuspense(<RoutesPage />) },
  { path: "/routes/:code", element: withSuspense(<RoutesPage />) },
  { path: "/about", element: withSuspense(<AboutPage />) },
  { path: "*", element: withSuspense(<NotFoundPage />) },
]);
