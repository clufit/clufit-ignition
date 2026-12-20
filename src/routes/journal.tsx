import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { ArticleCard } from "@/components/clufit/ArticleCard";
import { categories, categorySlug } from "@/lib/clufit-data";
import { listPublishedArticles } from "@/lib/journal.server";
import { absoluteUrl } from "@/lib/site";
// "/journal" is the parent of "/journal/$segment" in the route tree, so both heads merge on
// nested URLs. Only emit this route's own meta tags when it's the active leaf match — otherwise
// the child route (an article or category page) ends up with two conflicting canonical links.
export const Route = createFileRoute("/journal")({
  loader: () => listPublishedArticles(),
  head: (ctx) => {
    const isLeaf = ctx.matches[ctx.matches.length - 1]?.routeId === ctx.match.routeId;
    if (!isLeaf) return {};
    return {
      meta: [
        { title: "The CLUFIT Journal — Training, Nutrition & Mindset" },
        {
          name: "description",
          content:
            "Direct reporting and practical ideas for stronger training, smarter recovery and better habits.",
        },
        { property: "og:title", content: "The CLUFIT Journal" },
        {
          property: "og:description",
          content: "Training, nutrition, recovery and mindset without the noise.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: absoluteUrl("/journal") },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: absoluteUrl("/journal") }],
    };
  },
  component: JournalLayout,
});
function JournalLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  if (path !== "/journal") return <Outlet />;
  return <JournalPage />;
}
export function JournalPage({ filter }: { filter?: string }) {
  const articles = Route.useLoaderData();
  const list = filter ? articles.filter((a) => a.category === filter) : articles;
  const featured = list[0] ?? articles[0];
  const journalDate = new Date()
    .toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    })
    .toUpperCase();
  return (
    <div className="journal-page">
      <header className="journal-mast">
        <div>
          <span>{journalDate}</span>
          <span>ISSUE NO. 001</span>
        </div>
        <h1>THE CLUFIT JOURNAL</h1>
        <p>TRAINING / NUTRITION / PEOPLE WHO SHOW UP</p>
      </header>
      <nav className="category-nav" aria-label="Journal categories">
        <Link to="/journal">All</Link>
        {categories
          .filter((c) => c !== "All")
          .map((c) => (
            <Link key={c} to="/journal/$segment" params={{ segment: categorySlug(c) }}>
              {c}
            </Link>
          ))}
      </nav>
      {!featured ? (
        <p className="journal-empty">No stories published yet.</p>
      ) : (
        <>
          <section className="featured-story">
            <Link to="/journal/$segment" params={{ segment: featured.slug }}>
              <img
                src={featured.image}
                width="1920"
                height="1280"
                alt={featured.imageAlt || featured.title}
              />
              <div>
                <span className="category">{featured.category}</span>
                <h2>{featured.title}</h2>
                <p>{featured.deck}</p>
                <span>
                  READ THE STORY <ArrowUpRight />
                </span>
              </div>
            </Link>
          </section>
          <div className="journal-layout">
            <section>
              <div className="section-rule">
                <h2>{filter ?? "LATEST"}</h2>
                <span>{String(list.length).padStart(2, "0")} STORIES</span>
              </div>
              <div className="journal-grid">
                {list.map((a) => (
                  <ArticleCard key={a.slug} article={a} />
                ))}
              </div>
            </section>
            <aside>
              <h2>TRENDING</h2>
              {articles.slice(1, 5).map((a, i) => (
                <Link key={a.slug} to="/journal/$segment" params={{ segment: a.slug }}>
                  <b>0{i + 1}</b>
                  <span>
                    {a.title}
                    <small>{a.readTime} READ</small>
                  </span>
                </Link>
              ))}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
