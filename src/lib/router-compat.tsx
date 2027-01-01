'use client';

import {
  forwardRef,
  useCallback,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type ReactNode,
} from 'react';
import NextLink, { type LinkProps as NextLinkProps } from 'next/link';
import {
  useParams as useNextParams,
  usePathname,
  useRouter,
  useSearchParams as useNextSearchParams,
} from 'next/navigation';

type To = string | { pathname?: string; search?: string; hash?: string };

function resolveHref(to: To): string {
  if (typeof to === 'string') return to;
  const pathname = to.pathname ?? '';
  const search = to.search ? (to.search.startsWith('?') ? to.search : `?${to.search}`) : '';
  const hash = to.hash ? (to.hash.startsWith('#') ? to.hash : `#${to.hash}`) : '';
  return `${pathname}${search}${hash}` || '/';
}

type UrlSnapshot = { search: string; hash: string };
const SERVER_URL_SNAPSHOT: UrlSnapshot = { search: '', hash: '' };
let clientUrlSnapshot: UrlSnapshot = SERVER_URL_SNAPSHOT;
const urlListeners = new Set<() => void>();
let nativeListenersAttached = false;

function emitUrlChange(nextSearch: string, nextHash?: string) {
  const search = nextSearch ? (nextSearch.startsWith('?') ? nextSearch : `?${nextSearch}`) : '';
  const hash =
    nextHash !== undefined
      ? nextHash
        ? nextHash.startsWith('#')
          ? nextHash
          : `#${nextHash}`
        : ''
      : typeof window !== 'undefined'
        ? window.location.hash || ''
        : clientUrlSnapshot.hash;
  if (clientUrlSnapshot.search === search && clientUrlSnapshot.hash === hash) return;
  clientUrlSnapshot = { search, hash };
  urlListeners.forEach((listener) => listener());
}

function readWindowUrlSnapshot(): UrlSnapshot {
  if (typeof window === 'undefined') return SERVER_URL_SNAPSHOT;
  const search = window.location.search || '';
  const hash = window.location.hash || '';
  if (clientUrlSnapshot.search !== search || clientUrlSnapshot.hash !== hash) {
    clientUrlSnapshot = { search, hash };
  }
  return clientUrlSnapshot;
}

function ensureNativeUrlListeners() {
  if (typeof window === 'undefined' || nativeListenersAttached) return;
  nativeListenersAttached = true;
  const onChange = () => {
    emitUrlChange(window.location.search || '', window.location.hash || '');
  };
  window.addEventListener('popstate', onChange);
  window.addEventListener('hashchange', onChange);
}

function subscribeUrl(listener: () => void) {
  ensureNativeUrlListeners();
  urlListeners.add(listener);
  return () => {
    urlListeners.delete(listener);
  };
}

function getServerUrlSnapshot(): UrlSnapshot {
  return SERVER_URL_SNAPSHOT;
}

/**
 * Invisible bridge mounted inside <Suspense fallback={null}> in Providers.
 * Syncs Next.js App Router query-param changes (<Link>, router.push/replace, Back/Forward)
 * into the external URL store without causing Suspense SSR bailout on page content.
 */
export function UrlSyncBridge() {
  const pathname = usePathname();
  const nextSearchParams = useNextSearchParams();
  const qs = nextSearchParams?.toString() ?? '';

  useEffect(() => {
    emitUrlChange(qs ? `?${qs}` : '', typeof window !== 'undefined' ? window.location.hash || '' : '');
  }, [pathname, qs]);

  return null;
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
 * Hydration-safe, reactive location hook backed by next/navigation usePathname()
 * and external URL store synced with UrlSyncBridge.
 */
export function useLocation(): RouterLocation {
  const pathname = usePathname() || '/';
  const snap = useSyncExternalStore(subscribeUrl, readWindowUrlSnapshot, getServerUrlSnapshot);

  return useMemo(
    () => ({
      pathname,
      search: snap.search,
      hash: snap.hash,
      state: null,
      key: `${pathname}${snap.search}`,
    }),
    [pathname, snap.search, snap.hash]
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
  const snap = useSyncExternalStore(subscribeUrl, readWindowUrlSnapshot, getServerUrlSnapshot);

  const searchParams = useMemo(() => new URLSearchParams(snap.search), [snap.search]);

  const setSearchParams = useCallback<SetSearchParamsFn>(
    (nextInit, opts) => {
      const currentRaw = typeof window !== 'undefined' ? window.location.search : snap.search;
      const resolved =
        typeof nextInit === 'function'
          ? toUrlSearchParams(nextInit(new URLSearchParams(currentRaw)))
          : toUrlSearchParams(nextInit);
      const qs = resolved.toString();
      const nextSearch = qs ? `?${qs}` : '';
      const hash = typeof window !== 'undefined' ? window.location.hash || '' : '';
      const target = `${pathname}${nextSearch}${hash}`;

      if (typeof window !== 'undefined') {
        if (opts?.replace === false) {
          window.history.pushState(window.history.state, '', target);
        } else {
          window.history.replaceState(window.history.state, '', target);
        }
        emitUrlChange(nextSearch, hash);
        if (opts?.scroll) {
          window.scrollTo({ top: 0 });
        }
      } else if (opts?.replace === false) {
        router.push(target, { scroll: opts?.scroll ?? false });
      } else {
        router.replace(target, { scroll: opts?.scroll ?? false });
      }
    },
    [pathname, router, snap.search]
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
