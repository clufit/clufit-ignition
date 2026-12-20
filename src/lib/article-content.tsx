import type { ReactNode } from "react";
import { isInternalUrl } from "@/lib/site";

/**
 * Article Body format (plain text, written in the admin panel):
 *  - Blank line(s) separate paragraphs.
 *  - A line starting with "## " is a real section heading (<h2>).
 *  - A "## FAQ" section is special: inside it, each "### Question" line starts
 *    a question, and everything until the next "###"/"##" (or the end of the
 *    body) is its answer. That section renders as the existing <details>
 *    FAQ UI and is the only source for the FAQPage JSON-LD.
 * Anything else — including articles with no "##" at all — renders exactly
 * like before (plain paragraphs), so existing articles are unaffected.
 */

export type FaqItem = { question: string; answerParagraphs: string[] };

export type ArticleBlock =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string; dropcap: boolean }
  | { kind: "faq"; heading: string; items: FaqItem[] };

export function parseArticleBody(body: string): ArticleBlock[] {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const blocks: ArticleBlock[] = [];
  let sawParagraph = false;
  let buffer: string[] = [];

  const flushParagraph = () => {
    const text = buffer.join("\n").trim();
    buffer = [];
    if (!text) return;
    blocks.push({ kind: "paragraph", text, dropcap: !sawParagraph });
    sawParagraph = true;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    const heading = /^##\s+(.+?)\s*$/.exec(line);
    if (heading) {
      flushParagraph();
      const headingText = heading[1]!.trim();
      if (headingText.toLowerCase() === "faq") {
        const { items, nextIndex } = parseFaqSection(lines, i + 1);
        if (items.length > 0) blocks.push({ kind: "faq", heading: headingText, items });
        i = nextIndex;
        continue;
      }
      blocks.push({ kind: "heading", text: headingText });
      i++;
      continue;
    }
    if (line.trim() === "") {
      flushParagraph();
      i++;
      continue;
    }
    buffer.push(line);
    i++;
  }
  flushParagraph();
  return blocks;
}

function parseFaqSection(lines: string[], start: number): { items: FaqItem[]; nextIndex: number } {
  const items: FaqItem[] = [];
  let current: FaqItem | null = null;
  let buffer: string[] = [];

  const flushAnswerParagraph = () => {
    if (!current) return;
    const text = buffer.join("\n").trim();
    buffer = [];
    if (text) current.answerParagraphs.push(text);
  };
  const pushCurrent = () => {
    flushAnswerParagraph();
    if (current && current.answerParagraphs.length > 0) items.push(current);
    current = null;
  };

  let i = start;
  while (i < lines.length) {
    const line = lines[i]!;
    if (/^##\s+/.test(line)) break;
    const question = /^###\s+(.+?)\s*$/.exec(line);
    if (question) {
      pushCurrent();
      current = { question: question[1]!.trim(), answerParagraphs: [] };
      i++;
      continue;
    }
    if (line.trim() === "") {
      flushAnswerParagraph();
      i++;
      continue;
    }
    if (current) buffer.push(line);
    i++;
  }
  pushCurrent();
  return { items, nextIndex: i };
}

/** Flat, plain-text (no markdown links) Q&A list for the FAQPage JSON-LD — undefined if the article has no usable FAQ section. */
export function extractFaqForJsonLd(
  blocks: ArticleBlock[],
): { question: string; answer: string }[] | undefined {
  const faqBlock = blocks.find(
    (b): b is Extract<ArticleBlock, { kind: "faq" }> => b.kind === "faq",
  );
  if (!faqBlock || faqBlock.items.length === 0) return undefined;
  return faqBlock.items.map((item) => ({
    question: item.question,
    answer: stripMarkdownLinks(item.answerParagraphs.join(" ")),
  }));
}

function stripMarkdownLinks(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\((?:\/[^\s)]+|https?:\/\/[^\s)]+)\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

const LINK_PATTERN = /\[([^\]]+)\]\((\/[^\s)]+|https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>()[\]]+)/g;

function trimTrailingPunctuation(url: string): { url: string; trail: string } {
  const match = /^(.*?)([.,;:!?)]+)$/.exec(url);
  return match ? { url: match[1]!, trail: match[2]! } : { url, trail: "" };
}

/** Converts [text](url) and bare https:// URLs in plain text into real <a> elements; everything else stays as escaped text (React does this by default). */
export function linkifyText(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let key = 0;
  LINK_PATTERN.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = LINK_PATTERN.exec(text))) {
    const [full, mdText, mdUrl, bareUrl] = match;
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));

    if (mdUrl) {
      const external = !isInternalUrl(mdUrl);
      nodes.push(
        <a
          key={`${keyPrefix}-${key++}`}
          href={mdUrl}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {mdText}
        </a>,
      );
    } else if (bareUrl) {
      const { url, trail } = trimTrailingPunctuation(bareUrl);
      const external = !isInternalUrl(url);
      nodes.push(
        <a
          key={`${keyPrefix}-${key++}`}
          href={url}
          {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        >
          {url}
        </a>,
      );
      if (trail) nodes.push(trail);
    }
    lastIndex = match.index + full.length;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

export function ArticleBodyBlocks({ blocks }: { blocks: ArticleBlock[] }) {
  return (
    <>
      {blocks.map((block, i) => {
        if (block.kind === "heading") return <h2 key={i}>{block.text}</h2>;
        if (block.kind === "paragraph")
          return (
            <p key={i} className={block.dropcap ? "dropcap" : undefined}>
              {linkifyText(block.text, `p${i}`)}
            </p>
          );
        return (
          <section key={i} className="article-faq">
            <h2>{block.heading}</h2>
            {block.items.map((item, j) => (
              <details key={j}>
                <summary>{item.question}</summary>
                {item.answerParagraphs.map((para, k) => (
                  <p key={k}>{linkifyText(para, `faq${i}-${j}-${k}`)}</p>
                ))}
              </details>
            ))}
          </section>
        );
      })}
    </>
  );
}
