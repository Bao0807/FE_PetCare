import type { ReviewItem } from '@common/types';

// Publish only real, verified reviews from the detail page. Exclude classroom fixtures.
export function reviewSchema(reviews: ReviewItem[] = []) {
  const published = reviews.filter(r =>
    r.verifiedPurchase && r.authorName.trim() && r.comment.trim() &&
    !r.comment.trim().startsWith('[Mô phỏng]') &&
    Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5
  );
  if (!published.length) return {};
  return {
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: Number((published.reduce((sum, r) => sum + r.rating, 0) / published.length).toFixed(1)),
      reviewCount: published.length,
    },
    review: published.map(r => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: r.authorName },
      datePublished: r.createdAt.slice(0, 10),
      reviewBody: r.comment,
      reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 },
    })),
  };
}

export function serializeSchema(data: Record<string, unknown>) {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}
