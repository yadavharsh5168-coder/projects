import { Outlet, Link, createRootRoute, HeadContent, Scripts, } from "@tanstack/react-router";
import appCss from "../styles.css?url";
import HistoryTab from '@/components/HistoryTab';

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-gradient-brand">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-2xl bg-gradient-brand px-6 py-3 text-sm font-semibold text-white shadow-soft transition hover:shadow-glow"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
 

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "TrashCut AI — Instant AI Background Remover" },
      {
        name: "description",
        content:
          "Remove image backgrounds in seconds with TrashCut AI. Drag, drop, and download crisp transparent PNGs powered by AI.",
      },
      { name: "author", content: "TrashCut AI" },
      { property: "og:title", content: "TrashCut AI — Instant AI Background Remover" },
      { property: "og:description", content: "Remove backgrounds from any image instantly with AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: () => <Outlet />,
  notFoundComponent: NotFoundComponent,
  
});

function RootShell({ children }: { children: React.ReactNode }) {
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
