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
 * Primary SEO metadata (<title>, <meta>, canonical, OpenGraph, Twitter) is served
 * server-side via Next.js App Router `metadata` / `generateMetadata`.
 */
export function SeoHead({ title }: SeoHeadProps) {
  useEffect(() => {
    if (!title) return;
    const fullTitle = title.includes(BRAND_NAME) ? title : `${title} | ${BRAND_NAME}`;
    document.title = fullTitle;
  }, [title]);

  return null;
}
