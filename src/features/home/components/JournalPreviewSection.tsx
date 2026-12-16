import { ArrowRight, BookOpen, Clock, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Container } from '@common/components';
import { ROUTES, STATIC_JOURNAL_ARTICLES } from '@common/constants';

export function JournalPreviewSection() {
  const [leadArticle, ...sideArticles] = STATIC_JOURNAL_ARTICLES;

  return (
    <section
      aria-label="Tạp chí PetCare"
      className="w-full border-y border-surface-border bg-surface-subtle py-20 sm:py-24"
    >
      <Container className="space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-muted">
              Tạp chí PetCare · The Journal
            </div>
            <h2 className="inline-flex items-center gap-2.5 font-serif text-[clamp(1.75rem,3vw,2.6rem)] font-semibold tracking-tight text-ink">
              <BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-ink shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Góc nhìn Thú y &amp; Chăm sóc</span>
            </h2>
          </div>

          <Link
            to={ROUTES.JOURNAL}
            className="editorial-link text-sm font-semibold text-ink hover:text-primary transition-colors cursor-pointer"
          >
            <span>Xem tất cả bài viết</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
          {/* Lead Feature Article (7 columns) */}
          {leadArticle && (
            <article className="group flex flex-col overflow-hidden rounded-2xl border border-surface-border bg-white lg:col-span-7">
              <a
                href={leadArticle.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-cursor-label="Đọc bài"
                className="relative aspect-[16/10] overflow-hidden bg-surface-subtle cursor-pointer"
              >
                <img
                  src={leadArticle.coverImage}
                  alt={leadArticle.coverAlt}
                  width={960}
                  height={600}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              </a>
              <div className="flex flex-1 flex-col justify-between gap-4 p-6 sm:p-8">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold uppercase tracking-widest text-ink-muted">
                    <span className="text-ink">{leadArticle.category}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 normal-case tracking-normal font-medium">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {leadArticle.readTimeMinutes} phút đọc
                    </span>
                    <span>·</span>
                    <span className="normal-case tracking-normal font-medium">{leadArticle.sourceName}</span>
                  </div>
                  <h3 className="font-serif text-xl sm:text-3xl font-semibold leading-[1.2] tracking-tight text-ink">
                    <a
                      href={leadArticle.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-primary transition-colors cursor-pointer"
                    >
                      {leadArticle.title}
                    </a>
                  </h3>
                  <p className="text-sm text-ink-muted leading-relaxed">{leadArticle.excerpt}</p>
                </div>

                <div className="pt-2">
                  <a
                    href={leadArticle.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="editorial-link text-sm font-semibold text-ink hover:text-primary transition-colors cursor-pointer"
                  >
                    <span>Đọc cẩm nang chi tiết</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </article>
          )}

          {/* Two Secondary Stacked Articles (5 columns) */}
          <div className="flex flex-col justify-between gap-6 lg:col-span-5">
            {sideArticles.map((article) => (
              <article
                key={article.id}
                className="group flex flex-1 flex-col justify-between rounded-2xl border border-surface-border bg-white p-5 sm:p-6 transition-colors duration-200 hover:border-zinc-400"
              >
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  <a
                    href={article.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-cursor-label="Đọc bài"
                    className="relative h-40 sm:h-28 w-full sm:w-32 shrink-0 overflow-hidden rounded-xl bg-surface-subtle cursor-pointer"
                  >
                    <img
                      src={article.coverImage}
                      alt={article.coverAlt}
                      width={320}
                      height={220}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  </a>
                  <div className="min-w-0 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
                      {article.category} · {article.sourceName}
                    </div>
                    <h3 className="font-serif text-lg sm:text-xl font-semibold leading-snug text-ink">
                      <a
                        href={article.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-primary transition-colors cursor-pointer"
                      >
                        {article.title}
                      </a>
                    </h3>
                    <p className="text-xs sm:text-sm text-ink-muted line-clamp-2 leading-relaxed">
                      {article.excerpt}
                    </p>
                  </div>
                </div>

                <div className="pt-4 mt-4 border-t border-surface-border">
                  <a
                    href={article.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="editorial-link text-xs sm:text-sm font-semibold text-ink hover:text-primary transition-colors cursor-pointer"
                  >
                    <span>Đọc bài viết</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
