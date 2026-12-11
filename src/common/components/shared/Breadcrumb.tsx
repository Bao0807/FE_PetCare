import { ChevronRight, Home } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '@common/constants';
import { JsonLd, buildBreadcrumbJsonLd } from '../seo/JsonLd';

export interface BreadcrumbItem {
  label: string;
  path?: string;
}

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  const fullItems: BreadcrumbItem[] = [{ label: 'Trang chủ', path: ROUTES.HOME }, ...items];

  return (
    <>
      <JsonLd data={buildBreadcrumbJsonLd(fullItems)} />
      <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-ink-muted">
        {fullItems.map((item, idx) => {
          const isLast = idx === fullItems.length - 1;
          return (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />}
              {item.path && !isLast ? (
                <Link
                  to={item.path}
                  className="inline-flex items-center gap-1 hover:text-primary transition-colors cursor-pointer"
                >
                  {idx === 0 && <Home className="w-3.5 h-3.5" aria-hidden="true" />}
                  {item.label}
                </Link>
              ) : (
                <span className="font-semibold text-ink">{item.label}</span>
              )}
            </span>
          );
        })}
      </nav>
    </>
  );
}
