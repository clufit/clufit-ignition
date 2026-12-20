import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { buildSitemapXml } from "./lib/sitemap.server";

// Served here (request middleware), not as a router file route: a route's loader can't throw a
// raw Response for non-HTML output — the SSR match-serialization step (seroval) only has a
// plugin for redirect() responses, so any other thrown Response crashes it. Middleware can just
// return a Response before the router ever runs, which is the same pattern errorMiddleware uses below.
const sitemapMiddleware = createMiddleware().server(async ({ next, pathname }) => {
  if (pathname === "/sitemap.xml") {
    return new Response(await buildSitemapXml(), {
      headers: { "content-type": "application/xml; charset=utf-8" },
    });
  }
  return next();
});

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

// errorMiddleware must run before sitemapMiddleware (earlier entries wrap later ones via next()),
// so a DB hiccup building the sitemap gets the same friendly error page as everything else instead
// of an inconsistent raw/unhandled response.
export const startInstance = createStart(() => ({
  requestMiddleware: [errorMiddleware, sitemapMiddleware, csrfMiddleware],
}));
