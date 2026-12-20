import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ArticleCard } from "@/components/clufit/ArticleCard";
import { NewsletterForm } from "@/components/clufit/NewsletterForm";
import { categories, categorySlug } from "@/lib/clufit-data";
import { getArticleBySlug, listRelatedArticles, type JournalArticle } from "@/lib/journal.server";
import { ArticleBodyBlocks, extractFaqForJsonLd, parseArticleBody } from "@/lib/article-content";
import { DEFAULT_OG_IMAGE, absoluteUrl } from "@/lib/site";
import { JournalPage } from "./journal";

export const Route = createFileRoute("/journal/$segment")({
  loader: async ({ params }) => {
    const category = categories.find((c) => c !== "All" && categorySlug(c) === params.segment);
    if (category) return { kind: "category" as const, category };

    const article = await getArticleBySlug({ data: { slug: params.segment } });
    if (!article) throw notFound();

    const related = await listRelatedArticles({
      data: { category: article.category, excludeSlug: article.slug },
    });
    const blocks = parseArticleBody(article.body);
    const faq = extractFaqForJsonLd(blocks);
    return { kind: "article" as const, article, related, blocks, faq };
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) {
      return {
        meta: [{ title: "Page unavailable — CLUFIT" }, { name: "robots", content: "noindex" }],
      };
    }

    const canonical = absoluteUrl(`/journal/${params.segment}`);

    if (loaderData.kind === "category") {
      const { category } = loaderData;
      return {
        meta: [
          { title: `${category} — The CLUFIT Journal` },
          {
            name: "description",
            content: `Direct CLUFIT reporting and practical guidance on ${category.toLowerCase()}.`,
          },
          { property: "og:title", content: `${category} — The CLUFIT Journal` },
          {
            property: "og:description",
            content: `Useful ${category.toLowerCase()} intel for people who train.`,
          },
          { property: "og:type", content: "website" },
          { property: "og:url", content: canonical },
          { name: "twitter:card", content: "summary_large_image" },
        ],
        links: [{ rel: "canonical", href: canonical }],
      };
    }

    const { article: a, faq } = loaderData;
    const image = absoluteUrl(a.image || DEFAULT_OG_IMAGE);
    const publishedIso = a.publishedAt ? new Date(a.publishedAt).toISOString() : undefined;
    const modifiedIso = a.updatedAt ? new Date(a.updatedAt).toISOString() : publishedIso;

    const articleSchema = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: a.title,
      description: a.deck,
      image,
      datePublished: publishedIso,
      dateModified: modifiedIso,
      author: { "@type": "Person", name: a.author },
      publisher: {
        "@type": "Organization",
        name: "CLUFIT",
        logo: { "@type": "ImageObject", url: absoluteUrl("/favicon.png") },
      },
      mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
    };

    const scripts = [
      { type: "application/ld+json", children: JSON.stringify(articleSchema) },
      ...(faq
        ? [
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "FAQPage",
                mainEntity: faq.map((f) => ({
                  "@type": "Question",
                  name: f.question,
                  acceptedAnswer: { "@type": "Answer", text: f.answer },
                })),
              }),
            },
          ]
        : []),
    ];

    return {
      meta: [
        { title: `${a.title} — The CLUFIT Journal` },
        { name: "description", content: a.deck },
        { property: "og:title", content: a.title },
        { property: "og:description", content: a.deck },
        { property: "og:type", content: "article" },
        { property: "og:url", content: canonical },
        { property: "og:image", content: image },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: image },
      ],
      links: [{ rel: "canonical", href: canonical }],
      scripts,
    };
  },
  component: SegmentPage,
});

function SegmentPage() {
  const data = Route.useLoaderData();
  if (data.kind === "category") return <JournalPage filter={data.category} />;
  return <ArticlePage article={data.article} related={data.related} blocks={data.blocks} />;
}

function ArticlePage({
  article: a,
  related,
  blocks,
}: {
  article: JournalArticle;
  related: JournalArticle[];
  blocks: ReturnType<typeof parseArticleBody>;
}) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const on = () =>
      setProgress(
        Math.min(100, (scrollY / (document.documentElement.scrollHeight - innerHeight)) * 100),
      );
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);

  const displayDate = a.publishedAt
    ? new Date(a.publishedAt).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : "";
  const heroAlt = a.imageAlt || a.title;

  return (
    <article className="article-page">
      <div className="reading-progress" style={{ width: `${progress}%` }} />
      <header>
        <div className="breadcrumbs">
          <Link to="/journal">JOURNAL</Link>
          <span>/</span>
          <Link to="/journal/$segment" params={{ segment: categorySlug(a.category) }}>
            {a.category}
          </Link>
        </div>
        <span className="category">{a.category}</span>
        <h1>{a.title}</h1>
        <p className="article-deck">{a.deck}</p>
        <div className="byline">
          <span>BY {a.author.toUpperCase()}</span>
          <span>{displayDate.toUpperCase()}</span>
          <span>{a.readTime.toUpperCase()} READ</span>
        </div>
      </header>
      <img className="article-hero" src={a.image} width="1920" height="1280" alt={heroAlt} />
      <div className="article-body">
        <div>
          <ArticleBodyBlocks blocks={blocks} />
          <div className="partner-callout">
            <strong>DO THIS WITH YOUR PARTNER</strong>
            <p>
              Film each other's final working set. Give one precise cue. Apply it on the next set.
            </p>
          </div>
          <NewsletterForm source="article" />
          {a.authorBio && (
            <div className="author-bio">
              <h3>ABOUT {a.author.toUpperCase()}</h3>
              <p>{a.authorBio}</p>
            </div>
          )}
          {related.length > 0 && (
            <div className="related-articles">
              <h2>RELATED ON THE JOURNAL</h2>
              <div className="journal-grid">
                {related.map((r) => (
                  <ArticleCard key={r.slug} article={r} />
                ))}
              </div>
            </div>
          )}
          <Button asChild variant="clufitOutline">
            <Link to="/journal">
              <ArrowLeft /> BACK TO THE JOURNAL
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
