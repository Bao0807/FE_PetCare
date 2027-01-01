import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import { Breadcrumb, Container, SeoHead } from '@common/components';
import { BRAND_NAME, ROUTES, STATIC_JOURNAL_ARTICLES, routeHelpers } from '@common/constants';
import { Link } from '@lib/router-compat';

export default function JournalListPage() {
  const [featured, ...secondary] = STATIC_JOURNAL_ARTICLES;

  return (
    <>
      <SeoHead
        title={`Tạp chí ${BRAND_NAME} — Kiến thức Spa, Y khoa Thú y & Dinh dưỡng`}
        description={`Tuyển tập cẩm nang chăm sóc da lông, sức khỏe và dinh dưỡng chuẩn thú y biên soạn bởi ${BRAND_NAME}.`}
        canonicalPath={ROUTES.JOURNAL}
      />
      <Container className="py-8 sm:py-12 space-y-12">
        <div className="space-y-4 border-b border-surface-border pb-6">
          <Breadcrumb items={[{ label: `Tạp chí ${BRAND_NAME}` }]} />
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <h1 className="inline-flex items-center gap-3 font-serif text-3xl sm:text-5xl font-semibold tracking-tight text-ink">
              <BookOpen className="w-7 h-7 sm:w-9 sm:h-9 text-ink shrink-0" strokeWidth={1.65} aria-hidden="true" />
              <span>Tạp chí {BRAND_NAME}</span>
            </h1>
            <p className="max-w-md text-sm text-ink-muted leading-relaxed">
              Cẩm nang chăm sóc da lông, lịch khám thú y, dinh dưỡng khoa học và kinh nghiệm spa O2O cho chó mèo đô thị.
            </p>
          </div>
        </div>

        {featured && (
          <article className="grid gap-8 lg:grid-cols-12 items-center">
            <Link
              to={routeHelpers.journalDetail(featured.slug)}
              data-cursor-label="Đọc bài"
              className="group relative overflow-hidden rounded-2xl border border-surface-border bg-surface-subtle aspect-[16/10] lg:col-span-7 cursor-pointer"
            >
              <img
                src={featured.coverImage}
                alt={featured.coverAlt}
                width={1000}
                height={625}
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
            </Link>
            <div className="lg:col-span-5 space-y-4">
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold uppercase tracking-widest text-ink-muted">
                <span className="text-ink">{featured.category}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 normal-case tracking-normal font-medium">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {featured.readTimeMinutes} phút đọc
                </span>
              </div>
              <h2 className="font-serif text-2xl sm:text-4xl font-semibold leading-[1.15] tracking-tight text-ink">
                <Link
                  to={routeHelpers.journalDetail(featured.slug)}
                  className="hover:text-primary transition-colors cursor-pointer"
                >
                  {featured.title}
                </Link>
              </h2>
              <p className="text-sm sm:text-base text-ink-muted leading-relaxed">{featured.excerpt}</p>
              <div className="pt-1 text-xs text-ink-muted">
                Biên soạn: <strong className="text-ink">{featured.authorName}</strong>
              </div>
              <div className="pt-2">
                <Link
                  to={routeHelpers.journalDetail(featured.slug)}
                  className="editorial-link text-sm font-semibold text-ink hover:text-primary transition-colors cursor-pointer"
                >
                  <span>Đọc cẩm nang chi tiết</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </article>
        )}

        <div className="grid gap-8 md:grid-cols-2 border-t border-surface-border pt-12">
          {secondary.map((article) => (
            <article key={article.id} className="group flex flex-col gap-4">
              <Link
                to={routeHelpers.journalDetail(article.slug)}
                data-cursor-label="Đọc bài"
                className="relative overflow-hidden rounded-2xl border border-surface-border bg-surface-subtle aspect-[16/10] cursor-pointer"
              >
                <img
                  src={article.coverImage}
                  alt={article.coverAlt}
                  width={760}
                  height={475}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              </Link>
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 text-xs font-semibold uppercase tracking-widest text-ink-muted">
                  <span className="text-ink">{article.category}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 normal-case tracking-normal font-medium">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {article.readTimeMinutes} phút đọc
                  </span>
                </div>
                <h2 className="font-serif text-xl sm:text-2xl font-semibold leading-snug text-ink">
                  <Link
                    to={routeHelpers.journalDetail(article.slug)}
                    className="hover:text-primary transition-colors cursor-pointer"
                  >
                    {article.title}
                  </Link>
                </h2>
                <p className="text-sm text-ink-muted leading-relaxed">{article.excerpt}</p>
                <div className="pt-1">
                  <Link
                    to={routeHelpers.journalDetail(article.slug)}
                    className="editorial-link text-sm font-semibold text-ink hover:text-primary transition-colors cursor-pointer"
                  >
                    <span>Đọc bài viết</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </Container>
    </>
  );
}
