import { useEffect } from 'react';

interface DocumentTitleOptions {
  noIndex?: boolean;
}

export function useDocumentTitle(title: string, options?: DocumentTitleOptions) {
  const noIndex = Boolean(options?.noIndex);

  useEffect(() => {
    document.title = `${title} | The Sweet Fix – Home Bakes`;
  }, [title]);

  useEffect(() => {
    if (!noIndex) return;

    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const createdByHook = !meta;
    const previousContent = meta?.getAttribute('content') ?? null;

    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'robots';
      document.head.appendChild(meta);
    }
    meta.content = 'noindex, nofollow, noarchive';

    return () => {
      if (!meta) return;
      if (createdByHook) {
        meta.remove();
      } else if (previousContent !== null) {
        meta.content = previousContent;
      } else {
        meta.removeAttribute('content');
      }
    };
  }, [noIndex]);
}
