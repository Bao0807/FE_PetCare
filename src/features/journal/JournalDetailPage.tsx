import { ArrowLeft, ArrowRight, BookOpen, Calendar, Clock } from 'lucide-react';
import { Breadcrumb, Card, Container, JsonLd, buildArticleJsonLd } from '@common/components';
import {
  BRAND_NAME,
  ROUTES,
  STATIC_JOURNAL_ARTICLES,
  routeHelpers,
  type StaticJournalArticle,
} from '@common/constants';
import { formatDateVi } from '@common/utils';
import { Link } from '@lib/router-compat';

export interface JournalDetailPageProps {
  article: StaticJournalArticle;
}

export default function JournalDetailPage({ article }: JournalDetailPageProps) {
  const relatedArticles = STATIC_JOURNAL_ARTICLES.filter((a) => a.slug !== article.slug).slice(0, 3);

  return (
    <>
      <JsonLd data={buildArticleJsonLd(article)} />
      <Container className="py-8 sm:py-12 space-y-10">
        <div className="space-y-4">
          <Breadcrumb
            items={[
              { label: 'Tạp chí Beokie', path: ROUTES.JOURNAL },
              { label: article.title },
            ]}
          />
          <Link
            to={ROUTES.JOURNAL}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-ink transition-colors"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Quay lại Tạp chí {BRAND_NAME}
          </Link>
        </div>

        <article className="mx-auto max-w-4xl space-y-8">
          <header className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-widest text-ink-muted">
              <span className="text-primary">{article.category}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 normal-case tracking-normal font-medium">
                <Clock className="size-3.5" aria-hidden="true" /> {article.readTimeMinutes} phút đọc
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 normal-case tracking-normal font-medium">
                <Calendar className="size-3.5" aria-hidden="true" /> Cập nhật {formatDateVi(article.updatedAt)}
              </span>
            </div>

            <h1 className="font-serif text-3xl sm:text-5xl font-semibold leading-[1.15] tracking-tight text-ink">
              {article.title}
            </h1>

            <p className="text-base sm:text-lg text-ink-muted leading-relaxed">
              {article.excerpt}
            </p>

            <div className="text-xs text-ink-muted">
              Biên soạn bởi <strong className="text-ink">{article.authorName}</strong>
            </div>
          </header>

          <div className="overflow-hidden rounded-2xl border border-surface-border bg-surface-subtle aspect-[16/9]">
            <img
              src={article.coverImage}
              alt={article.coverAlt}
              width={1200}
              height={675}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="space-y-8 text-base leading-relaxed text-ink-body">
            {article.sections.map((section) => (
              <section key={section.heading} className="space-y-3.5">
                <h2 className="font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
                  {section.heading}
                </h2>
                {section.paragraphs.map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="space-y-2.5 rounded-2xl border border-surface-border bg-surface-subtle/60 p-5 text-sm sm:text-base">
                    {section.bullets.map((bullet, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span
                          className="mt-2 size-1.5 rounded-full bg-primary shrink-0"
                          aria-hidden="true"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          {/* Internal SEO Links to Services / Products / Booking */}
          {article.relatedLinks.length > 0 && (
            <Card className="space-y-4 bg-surface-subtle/50">
              <div className="flex items-center gap-2 font-heading text-sm font-bold uppercase tracking-wider text-ink">
                <BookOpen className="size-4 text-primary" aria-hidden="true" />
                Gợi ý thực hành tại {BRAND_NAME}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {article.relatedLinks.map((item) => (
                  <Link
                    key={item.href}
                    to={item.href}
                    className="group flex flex-col justify-between gap-2 rounded-xl border border-surface-border bg-white p-4 transition-colors hover:border-ink"
                  >
                    <div className="space-y-1">
                      <div className="font-heading text-sm font-semibold text-ink group-hover:text-primary transition-colors">
                        {item.label}
                      </div>
                      <p className="text-xs text-ink-muted leading-relaxed">{item.description}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                      Khám phá ngay <ArrowRight className="size-3.5" aria-hidden="true" />
                    </span>
                  </Link>
                ))}
              </div>
            </Card>
          )}
        </article>

        {/* Related Journal Articles */}
        <section className="border-t border-surface-border pt-10 space-y-6">
          <h2 className="font-serif text-2xl font-semibold tracking-tight text-ink">
            Bài viết liên quan trên Tạp chí {BRAND_NAME}
          </h2>
          <div className="grid gap-6 md:grid-cols-3">
            {relatedArticles.map((item) => (
              <article
                key={item.slug}
                className="group flex flex-col overflow-hidden rounded-2xl border border-surface-border bg-white"
              >
                <Link
                  to={routeHelpers.journalDetail(item.slug)}
                  className="aspect-[16/10] overflow-hidden bg-surface-subtle"
                >
                  <img
                    src={item.coverImage}
                    alt={item.coverAlt}
                    width={640}
                    height={400}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </Link>
                <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      {item.category} · {item.readTimeMinutes} phút đọc
                    </div>
                    <h3 className="font-serif text-lg font-semibold leading-snug text-ink">
                      <Link
                        to={routeHelpers.journalDetail(item.slug)}
                        className="hover:text-primary transition-colors"
                      >
                        {item.title}
                      </Link>
                    </h3>
                  </div>
                  <Link
                    to={routeHelpers.journalDetail(item.slug)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:text-primary transition-colors"
                  >
                    Đọc tiếp <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </Container>
    </>
  );
}
