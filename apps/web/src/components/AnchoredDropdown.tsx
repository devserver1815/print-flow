import React, { useLayoutEffect, useRef, useState, useId } from 'react';
import { createPortal } from 'react-dom';

type Placement = 'top' | 'bottom';

interface AnchoredDropdownProps {
  anchorRef: React.RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  maxHeight?: number;
  align?: 'start' | 'end';
  placement?: 'auto' | Placement;
  width?: number;
  minWidth?: number;
}

interface Position {
  left: number;
  width: number;
  placement: Placement;
  maxHeight: number;
  top?: number;
  bottom?: number;
}

/** Viewport anchored menu rendered outside clipping and stacking contexts. */
export const AnchoredDropdown: React.FC<AnchoredDropdownProps> = ({
  anchorRef,
  open,
  onClose,
  children,
  className = '',
  maxHeight = 240,
  align = 'start',
  placement = 'auto',
  width: requestedWidth,
  minWidth = 0,
}) => {
  const dropdownId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<Position | null>(null);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }

    const updatePosition = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const gutter = 8;
      const gap = 4;
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = window.innerHeight;
      const availableWidth = Math.max(0, viewportWidth - gutter * 2);
      const width = Math.min(Math.max(requestedWidth ?? rect.width, minWidth), availableWidth);
      const left = Math.max(
        gutter,
        Math.min(align === 'end' ? rect.right - width : rect.left, viewportWidth - gutter - width),
      );
      const above = Math.max(0, rect.top - gutter - gap);
      const below = Math.max(0, viewportHeight - rect.bottom - gutter - gap);
      const selectedPlacement: Placement = placement === 'auto'
        ? (above > below ? 'top' : 'bottom')
        : placement;
      const availableHeight = selectedPlacement === 'top' ? above : below;
      const boundedHeight = Math.max(0, Math.min(maxHeight, availableHeight));

      setPosition({
        left,
        width,
        placement: selectedPlacement,
        maxHeight: boundedHeight,
        ...(selectedPlacement === 'top'
          ? { bottom: viewportHeight - rect.top + gap }
          : { top: rect.bottom + gap }),
      });
    };

    updatePosition();
    const resizeObserver = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(updatePosition)
      : undefined;
    if (anchorRef.current) resizeObserver?.observe(anchorRef.current);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      const targetPopover = event.target instanceof Element
        ? event.target.closest<HTMLElement>('[data-anchored-dropdown]')
        : null;
      const isChildPopover = targetPopover?.dataset.parentDropdownId === dropdownId;
      if (anchorRef.current?.contains(target) || panelRef.current?.contains(target) || isChildPopover) return;
      onClose();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, anchorRef, onClose, maxHeight, align, placement, requestedWidth, minWidth]);

  if (!open || !position || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={panelRef}
      data-anchored-dropdown
      data-dropdown-id={dropdownId}
      data-parent-dropdown-id={anchorRef.current?.closest<HTMLElement>('[data-dropdown-id]')?.dataset.dropdownId}
      className={`z-[1000] flex min-w-0 flex-col overflow-hidden rounded-md border border-stone-200 bg-white text-stone-900 shadow-xl ${className}`}
      onClick={(event) => event.stopPropagation()}
      style={{
        position: 'fixed',
        left: position.left,
        width: position.width,
        maxHeight: position.maxHeight,
        top: position.top,
        bottom: position.bottom,
      }}
    >
      {children}
    </div>,
    document.body,
  );
};
