import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useLocation,
  useNavigate,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Footer, Navbar } from "@/components/SiteChrome";
import { TransitProvider, useTransit } from "@/components/TransitProvider";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Public Transport Helper — Smart Multi-City & Worldwide Transit Guide" },
      { name: "description", content: "Navigate any city's public transport without the guesswork. Curated multi-city routes, worldwide OpenStreetMap & OSRM routing, fares, and static schedules." },
      { property: "og:title", content: "Public Transport Helper — Smart Multi-City & Worldwide Transit Guide" },
      { property: "og:description", content: "Navigate any city's public transport without the guesswork. Curated multi-city routes, worldwide OpenStreetMap & OSRM routing, fares, and static schedules." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/**
 * Sign-in is the entry screen: until the visitor signs in or continues as a guest,
 * every other page sends them to /auth. The session lives in browser storage, so the
 * check runs after mount and a neutral splash renders until then.
 */
function AppFrame() {
  const { ready, entered } = useTransit();
  const pathname = useLocation({ select: (location) => location.pathname });
  const navigate = useNavigate();
  const onAuthPage = pathname === "/auth";
  const mustSignIn = ready && !entered && !onAuthPage;

  useEffect(() => {
    if (mustSignIn) void navigate({ to: "/auth", replace: true });
  }, [mustSignIn, navigate]);

  if (onAuthPage) return <Outlet />;

  if (!ready || !entered) {
    return (
      <div className="auth-gradient grid min-h-screen place-items-center px-4 text-hero-foreground" role="status">
        <div className="text-center">
          <span className="mx-auto block size-10 animate-spin rounded-full border-4 border-hero-foreground/25 border-t-success motion-reduce:animate-none" />
          <p className="mt-4 text-sm font-semibold">Opening Public Transport Helper…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 duration-500 animate-in fade-in slide-in-from-bottom-2 motion-reduce:animate-none">
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <TransitProvider>
        <AppFrame />
        <Toaster position="bottom-right" richColors closeButton />
      </TransitProvider>
    </QueryClientProvider>
  );
}
