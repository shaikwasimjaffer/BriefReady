import { useEffect, useLayoutEffect, useRef } from 'react';

/**
 * Shared auto-resizing textarea avoiding nested scrollbars during normal reading/editing
 * while bounding extreme heights gracefully.
 */
export default function AutoResizeTextarea({
  minRows = 2,
  maxHeightPx = 1600,
  placeholder = '',
  value,
  onChange,
  className = '',
  resizeVertical = false,
  ...rest
}) {
  const ref = useRef(null);
  const resizeRef = useRef(() => {});

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    resizeRef.current = () => {
      el.style.height = 'auto';
      if (el.scrollHeight > 0) {
        const nextHeight = Math.min(el.scrollHeight, maxHeightPx);
        el.style.height = `${nextHeight}px`;
        el.style.overflowY = el.scrollHeight > maxHeightPx ? 'auto' : 'hidden';
      }
    };
    resizeRef.current();
  }, [value, minRows, maxHeightPx, placeholder]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let lastWidth = el.clientWidth;
    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(() => {
          const nextWidth = el.clientWidth;
          if (nextWidth === lastWidth) return;
          lastWidth = nextWidth;
          resizeRef.current();
        });
    resizeObserver?.observe(el);
    const handleWindowResize = () => resizeRef.current();
    window.addEventListener('resize', handleWindowResize);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleWindowResize);
    };
  }, []);

  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className={`${className} min-w-0 whitespace-normal [overflow-wrap:anywhere] ${
        resizeVertical ? 'resize-y' : 'resize-none'
      }`}
      {...rest}
    />
  );
}
