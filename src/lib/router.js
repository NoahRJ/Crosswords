import { useEffect, useState } from 'react';

/**
 * Parse the hash-based route used by the static site (GitHub Pages does not
 * need SPA rewrites for hash routes).
 *
 *   #/                          -> home
 *   #/puzzle/<url-encoded-file> -> puzzle solver
 */
export function parseRoute(hash) {
  const path = (hash || '').replace(/^#/, '') || '/';

  if (path === '/' || path === '') return { name: 'home' };

  const match = path.match(/^\/puzzle\/([^/]+)\/?$/);
  if (match) {
    try {
      return { name: 'puzzle', file: decodeURIComponent(match[1]) };
    } catch {
      return { name: 'not-found' };
    }
  }

  return { name: 'not-found' };
}

export function useHashRoute() {
  const [hash, setHash] = useState(() => window.location.hash);

  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return parseRoute(hash);
}

export function puzzleHref(file) {
  return `#/puzzle/${encodeURIComponent(file)}`;
}
