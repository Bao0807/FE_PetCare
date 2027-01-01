import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import {
  STATIC_JOURNAL_ARTICLES,
  getJournalArticleBySlug,
  routeHelpers,
} from '@common/constants';
import JournalDetailPage from '@features/journal/JournalDetailPage';
import { buildPageMetadata } from '@lib/seo';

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

  return buildPageMetadata({
    title: article.title,
    description: article.metaDescription,
    canonicalPath: routeHelpers.journalDetail(article.slug),
    image: article.coverImage,
    imageAlt: article.coverAlt,
    type: 'article',
    keywords: article.keywords,
    publishedTime: article.publishedAt,
    modifiedTime: article.updatedAt || article.publishedAt,
    authors: [article.authorName],
  });
}

export default async function JournalDetailRoute({ params }: Props) {
  const { slug } = await params;
  const article = getJournalArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  return <JournalDetailPage article={article} />;
}
