import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getDocBySlug, getPrevNextDocs, getAllDocsList } from "@/lib/docs";
import { DocsMarkdownRenderer } from "@/components/docs/docs-markdown-renderer";
import { DocsToc } from "@/components/docs/docs-toc";
import { DocsPager } from "@/components/docs/docs-pager";
import { DocsBreadcrumbs } from "@/components/docs/docs-breadcrumbs";
import { DocsReadingProgress } from "@/components/docs/docs-reading-progress";
import { Clock, Calendar, Edit3, ShieldCheck, Layers, User } from "lucide-react";

interface DocPageProps {
  params: Promise<{
    category: string;
    slug: string;
  }>;
}

export async function generateStaticParams() {
  const docs = getAllDocsList();
  return docs.map((doc) => ({
    category: doc.category,
    slug: doc.slug,
  }));
}

export async function generateMetadata({ params }: DocPageProps): Promise<Metadata> {
  const { category, slug } = await params;
  const doc = getDocBySlug(category, slug);

  if (!doc) {
    return { title: "Document Not Found" };
  }

  const canonical = `https://mlscsvec.com/docs/${category}/${slug}/`;
  return {
    title: doc.title,
    description: doc.description,
    authors: [{ name: doc.author || "Vinay Siddha" }],
    alternates: { canonical },
    openGraph: {
      title: `${doc.title} | MLSC SVEC Docs`,
      description: doc.description,
      url: canonical,
      type: "article",
      authors: [doc.author || "Vinay Siddha"],
    },
  };
}

export default async function DynamicDocPage({ params }: DocPageProps) {
  const { category, slug } = await params;
  const doc = getDocBySlug(category, slug);

  if (!doc) {
    notFound();
  }

  const { prev, next } = getPrevNextDocs(category, slug);
  const githubEditUrl = `https://github.com/MLSC-SVEC/mlsc.svec/edit/main/docs/${category}/${slug}.md`;

  return (
    <>
      <DocsReadingProgress />
      <div className="flex gap-10 animate-doc-enter">
        {/* Center Main Article */}
        <article className="flex-1 min-w-0 max-w-4xl pb-20">
          <DocsBreadcrumbs
            categoryTitle={doc.categoryTitle}
            docTitle={doc.title}
          />

          {/* Editorial Article Header Card */}
          <header className="relative overflow-hidden mb-10 rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#0B0D14] via-[#09090C] to-[#080A09] p-6 sm:p-8 shadow-xl">
            <div
              aria-hidden="true"
              className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#4285F4] via-[#34A853] to-transparent"
            />
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-neutral-400 font-mono mb-4">
              <span className="inline-flex items-center gap-1.5 bg-[#4285F4]/10 text-[#7AB0FF] px-2.5 py-0.5 rounded-full border border-[#4285F4]/25 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Official SSoT</span>
              </span>
              <span className="inline-flex items-center gap-1.5 bg-white/[0.04] text-neutral-300 px-2.5 py-0.5 rounded-full border border-white/[0.08]">
                <Layers className="w-3 h-3 text-neutral-400" />
                <span>{doc.categoryTitle}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-neutral-500" />
                <span className="text-neutral-300">{doc.author || "Vinay Siddha"}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-neutral-500" />
                <span>{doc.readingTime} min read</span>
              </span>
              {doc.publishedAt && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-neutral-500" />
                  <span>
                    {new Date(doc.publishedAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </span>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white mb-3 leading-tight">
              {doc.title}
            </h1>

            {doc.description && (
              <p className="text-sm sm:text-base text-neutral-300/80 leading-relaxed max-w-3xl">
                {doc.description}
              </p>
            )}
          </header>

          {/* Render Markdown Content */}
          <DocsMarkdownRenderer content={doc.content} />

          {/* Article Footer */}
          <div className="mt-12 pt-5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-500">
            <a
              href={githubEditUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-neutral-300 hover:text-[#7AB0FF] bg-white/[0.03] hover:bg-[#4285F4]/10 border border-white/[0.08] hover:border-[#4285F4]/30 px-3 py-1.5 rounded-lg transition-all"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit this page on GitHub</span>
            </a>
            <span className="font-mono text-[11px] text-neutral-500">
              mlscsvec.com/docs · © 2027 MLSC SVEC
            </span>
          </div>

          <DocsPager prev={prev} next={next} />
        </article>

        {/* Right Side Table of Contents */}
        <DocsToc toc={doc.toc} />
      </div>
    </>
  );
}
