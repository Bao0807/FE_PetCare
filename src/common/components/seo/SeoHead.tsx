'use client';

import { useEffect } from 'react';
import { BRAND_NAME } from '@common/constants';

export interface SeoHeadProps {
  title: string;
  description: string;
  canonicalPath?: string;
  ogImage?: string;
  ogType?: 'website' | 'product' | 'article';
  noIndex?: boolean;
}

/**
 * Compatibility shim for client components migrated from React Router.
 * Public indexable routes serve authoritative <title>, canonical, OpenGraph, and Twitter
 * metadata via Next.js App Router `metadata` / `generateMetadata`.
 * Only private/noIndex client views update document.title dynamically to avoid overwriting SSR titles.
 */
export function SeoHead({ title, noIndex }: SeoHeadProps) {
  useEffect(() => {
    if (!noIndex || !title) return;
    const cleaned = title.replace(/\s*[—|-]\s*(Beokie\s+)?PetCare$/i, '').trim();
    const fullTitle = cleaned.includes(BRAND_NAME) ? cleaned : `${cleaned} | ${BRAND_NAME}`;
    document.title = fullTitle;
  }, [noIndex, title]);

  return null;
}
