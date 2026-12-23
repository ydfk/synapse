import type { Components } from "react-markdown";
import { remarkWiki } from "@/lib/markdown/wiki";
import { WikiLink } from "./wiki-link";
import { ProtectedImage } from "./protected-image";
import { CodeBlock } from "./code-block";
import { remarkAnnotations } from "@/lib/markdown/annotations";
import { Bookmark } from "lucide-react";
import Markdown from "react-markdown";
import gfm from "remark-gfm";
export function Preview({ source, wiki = false }: { source: string; wiki?: boolean }) {
  return (
    <article className="w-full min-w-0 space-y-5 break-words text-base leading-7 text-foreground [overflow-wrap:anywhere] [&_h1]:text-3xl [&_h2]:text-2xl [&_h3]:text-xl [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-6 [&_ol]:pl-6 [&_a]:text-sky-700 [&_a]:underline dark:[&_a]:text-sky-300 [&_blockquote]:border-l-4 [&_blockquote]:pl-4 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-muted [&_pre]:p-4 [&_code]:text-sm [&_td]:border [&_th]:border [&_td]:p-2 [&_th]:p-2">
      <Markdown
        skipHtml
        remarkPlugins={wiki ? [gfm, remarkWiki, remarkAnnotations] : [gfm, remarkAnnotations]}
        components={renderers}
      >
        {source}
      </Markdown>
    </article>
  );
}

const renderers: Components = {
  span: ({ node, children }) => {
    const payload = node?.properties["data-wiki"] ?? node?.properties.dataWiki;
    return typeof payload === "string" ? (
      <WikiLink link={JSON.parse(payload)} />
    ) : (
      <span>{children}</span>
    );
  },
  pre: ({ node, children }) => {
    const el = node?.children[0];
    if (el?.type !== "element" || el.tagName !== "code") return <pre>{children}</pre>;
    const language = String(el.properties.className ?? "")
      .replace(/^language-/, "")
      .toLowerCase();
    const code = el.children
      .map((child) => (child.type === "text" ? child.value : ""))
      .join("")
      .replace(/\n$/, "");
    return <CodeBlock code={code} language={language} />;
  },
  aside: ({ node, children, id }) => (
    <aside id={id} className="my-4 rounded-lg border-l-4 border-amber-500 bg-amber-500/10 p-4">
      <strong className="mb-2 flex items-center gap-2">
        <Bookmark size={16} />
        {String(node?.properties["data-kind"] ?? node?.properties.dataKind ?? "重点")}
      </strong>
      {children}
    </aside>
  ),
  a: ({ href, children }) =>
    href && /^https?:\/\//i.test(href) ? (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
  img: ({ alt, src }) => <ProtectedImage alt={alt} src={src} />,
  table: ({ children }) => (
    <div className="overflow-auto">
      <table>{children}</table>
    </div>
  ),
};
