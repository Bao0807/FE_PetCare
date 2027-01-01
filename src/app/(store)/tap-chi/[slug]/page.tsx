import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  BRAND_NAME,
  SITE_URL,
  STATIC_JOURNAL_ARTICLES,
  getJournalArticleBySlug,
  routeHelpers,
} from '@common/constants';
import { resolveAbsoluteImageUrl } from '@common/utils';
import JournalDetailPage from '@features/journal/JournalDetailPage';

type Props = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return STATIC_JOURNAL_ARTICLES.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = getJournalArticleBySlug(slug);

  if (!article) {
    return {
      title: 'Không tìm thấy bài viết',
      robots: { index: false, follow: true },
    };
  }

  const ogImage = resolveAbsoluteImageUrl(article.coverImage, SITE_URL);
  const canonical = routeHelpers.journalDetail(article.slug);

  return {
    title: article.title,
    description: article.metaDescription,
    keywords: article.keywords,
    alternates: { canonical },
    openGraph: {
      type: 'article',
      url: `${SITE_URL}${canonical}`,
      title: `${article.title} | ${BRAND_NAME}`,
      description: article.metaDescription,
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt || article.publishedAt,
      authors: [article.authorName],
      images: [{ url: ogImage, alt: article.coverAlt }],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${article.title} | ${BRAND_NAME}`,
      description: article.metaDescription,
      images: [ogImage],
    },
  };
}

export default async function JournalDetailRoute({ params }: Props) {
  const { slug } = await params;
  const article = getJournalArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  return <JournalDetailPage article={article} />;
}
