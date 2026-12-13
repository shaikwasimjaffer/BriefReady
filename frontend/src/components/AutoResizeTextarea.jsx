import { useLayoutEffect, useRef } from 'react';

/**
 * Shared auto-resizing textarea avoiding nested scrollbars during normal reading/editing
 * while bounding extreme heights gracefully.
 */
export default function AutoResizeTextarea({
  minRows = 2,
  maxHeightPx = 1600,
  value,
  onChange,
  className = '',
  resizeVertical = false,
  ...rest
}) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    if (el.scrollHeight > 0) {
      const nextHeight = Math.min(el.scrollHeight, maxHeightPx);
      el.style.height = `${nextHeight}px`;
      el.style.overflowY = el.scrollHeight > maxHeightPx ? 'auto' : 'hidden';
    }
  }, [value, maxHeightPx]);

  return (
    <textarea
      ref={ref}
      rows={minRows}
      value={value}
      onChange={onChange}
      className={`${className} min-w-0 whitespace-normal [overflow-wrap:anywhere] ${
        resizeVertical ? 'resize-y' : 'resize-none'
      }`}
      {...rest}
    />
  );
}
