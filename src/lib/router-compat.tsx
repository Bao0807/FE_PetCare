'use client';

import {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type AnchorHTMLAttributes,
  type ReactNode,
} from 'react';
import NextLink, { type LinkProps as NextLinkProps } from 'next/link';
import {
  useParams as useNextParams,
  usePathname,
  useRouter,
} from 'next/navigation';

type To = string | { pathname?: string; search?: string; hash?: string };

function resolveHref(to: To): string {
  if (typeof to === 'string') return to;
  const pathname = to.pathname ?? '';
  const search = to.search ? (to.search.startsWith('?') ? to.search : `?${to.search}`) : '';
  const hash = to.hash ? (to.hash.startsWith('#') ? to.hash : `#${to.hash}`) : '';
  return `${pathname}${search}${hash}` || '/';
}

export interface RouterLinkProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>,
    Omit<NextLinkProps, 'href' | 'as'> {
  to: To;
  replace?: boolean;
  state?: unknown;
  children?: ReactNode;
}

export const Link = forwardRef<HTMLAnchorElement, RouterLinkProps>(function Link(
  { to, replace, state: _state, prefetch, ...rest },
  ref
) {
  const href = resolveHref(to);
  return <NextLink ref={ref} href={href} replace={replace} prefetch={prefetch} {...rest} />;
});

export interface NavLinkProps
  extends Omit<RouterLinkProps, 'className' | 'children'> {
  end?: boolean;
  className?: string | ((props: { isActive: boolean; isPending: boolean }) => string);
  children?: ReactNode | ((props: { isActive: boolean; isPending: boolean }) => ReactNode);
}

export const NavLink = forwardRef<HTMLAnchorElement, NavLinkProps>(function NavLink(
  { to, end = false, className, children, ...rest },
  ref
) {
  const pathname = usePathname() || '/';
  const href = resolveHref(to);
  const targetPath = href.split('?')[0].split('#')[0] || '/';
  const isActive = end
    ? pathname === targetPath
    : targetPath === '/'
      ? pathname === '/'
      : pathname === targetPath || pathname.startsWith(`${targetPath}/`);

  const resolvedClassName =
    typeof className === 'function' ? className({ isActive, isPending: false }) : className;
  const resolvedChildren =
    typeof children === 'function' ? children({ isActive, isPending: false }) : children;

  return (
    <NextLink ref={ref} href={href} className={resolvedClassName} {...rest}>
      {resolvedChildren}
    </NextLink>
  );
});

export interface NavigateFunction {
  (to: To, options?: { replace?: boolean; state?: unknown }): void;
  (delta: number): void;
}

const URL_CHANGE_EVENT = 'beokie:url-change';

export function useNavigate(): NavigateFunction {
  const router = useRouter();
  return useCallback(
    ((to: To | number, options?: { replace?: boolean; state?: unknown }) => {
      if (typeof to === 'number') {
        if (to < 0) {
          router.back();
        } else {
          router.forward();
        }
        return;
      }
      const href = resolveHref(to);
      if (options?.replace) {
        router.replace(href);
      } else {
        router.push(href);
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(URL_CHANGE_EVENT));
      }
    }) as NavigateFunction,
    [router]
  );
}

export interface RouterLocation {
  pathname: string;
  search: string;
  hash: string;
  state: unknown;
  key: string;
}

/**
 * Hydration-safe location hook backed by next/navigation usePathname().
 * Avoids useSearchParams() Suspense bailout in global chrome like Header/Footer.
 */
export function useLocation(): RouterLocation {
  const pathname = usePathname() || '/';
  const [search, setSearch] = useState('');
  const [hash, setHash] = useState('');

  useEffect(() => {
    const sync = () => {
      setSearch(window.location.search || '');
      setHash(window.location.hash || '');
    };
    sync();
    window.addEventListener('popstate', sync);
    window.addEventListener(URL_CHANGE_EVENT, sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener(URL_CHANGE_EVENT, sync);
    };
  }, [pathname]);

  return useMemo(
    () => ({ pathname, search, hash, state: null, key: `${pathname}${search}` }),
    [pathname, search, hash]
  );
}

export function useParams<
  T extends Record<string, string | undefined> = Record<string, string | undefined>,
>(): Readonly<Partial<T>> {
  const raw = useNextParams();
  return useMemo(() => {
    const out: Record<string, string | undefined> = {};
    if (raw) {
      for (const [key, val] of Object.entries(raw)) {
        out[key] = Array.isArray(val) ? val[0] : val;
      }
    }
    return out as Readonly<Partial<T>>;
  }, [raw]);
}

type SearchParamsInit =
  | URLSearchParams
  | string
  | Record<string, string | string[]>
  | Array<[string, string]>;

type SetSearchParamsFn = (
  nextInit: SearchParamsInit | ((prev: URLSearchParams) => SearchParamsInit),
  navigateOpts?: { replace?: boolean; scroll?: boolean }
) => void;

function toUrlSearchParams(init: SearchParamsInit): URLSearchParams {
  if (init instanceof URLSearchParams) return new URLSearchParams(init.toString());
  if (typeof init === 'string') return new URLSearchParams(init);
  if (Array.isArray(init)) return new URLSearchParams(init);
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(init)) {
    if (Array.isArray(v)) {
      v.forEach((item) => sp.append(k, item));
    } else if (v !== undefined) {
      sp.set(k, v);
    }
  }
  return sp;
}

export function useSearchParams(): [URLSearchParams, SetSearchParamsFn] {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [rawSearch, setRawSearch] = useState('');

  useEffect(() => {
    const sync = () => {
      setRawSearch(window.location.search || '');
    };
    sync();
    window.addEventListener('popstate', sync);
    window.addEventListener(URL_CHANGE_EVENT, sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener(URL_CHANGE_EVENT, sync);
    };
  }, [pathname]);

  const searchParams = useMemo(() => new URLSearchParams(rawSearch), [rawSearch]);

  const setSearchParams = useCallback<SetSearchParamsFn>(
    (nextInit, opts) => {
      const currentRaw = typeof window !== 'undefined' ? window.location.search : rawSearch;
      const resolved =
        typeof nextInit === 'function'
          ? toUrlSearchParams(nextInit(new URLSearchParams(currentRaw)))
          : toUrlSearchParams(nextInit);
      const qs = resolved.toString();
      const target = qs ? `${pathname}?${qs}` : pathname;
      setRawSearch(qs ? `?${qs}` : '');
      if (opts?.replace === false) {
        router.push(target, { scroll: opts?.scroll ?? false });
      } else {
        router.replace(target, { scroll: opts?.scroll ?? false });
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(URL_CHANGE_EVENT));
      }
    },
    [pathname, rawSearch, router]
  );

  return [searchParams, setSearchParams];
}

export function Navigate({
  to,
  replace = false,
  state: _state,
}: {
  to: To;
  replace?: boolean;
  state?: unknown;
}) {
  const router = useRouter();
  const href = resolveHref(to);

  useEffect(() => {
    if (replace) {
      router.replace(href);
    } else {
      router.push(href);
    }
  }, [href, replace, router]);

  return null;
}

export function Outlet() {
  return null;
}
