import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * Universal Mobile-First Modal Component for MultiHub CRM.
 * 
 * Features:
 * - Rendered directly via React Portal into document.body (prevents parent stacking/overflow bugs).
 * - Automatic background scroll lock (body + html overflow: hidden).
 * - Mobile-first 3-zone architecture:
 *    1. Overlay (backdrop) with click-to-close & ESC key support.
 *    2. Header (shrink-0): Title, badge, icon, and close button X (always pinned at top).
 *    3. Scrollable Body (flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y).
 *    4. Footer (shrink-0 border-t bg-slate-50): Action buttons (Anuluj, Zapisz) pinned at bottom.
 * - Native <form> wrapping when onSubmit is provided, allowing type="submit" inside footer.
 */
export default function Modal({
  isOpen = true,
  onClose,
  title,
  subtitle,
  icon,
  badge,
  header,
  hideHeader = false,
  headerClassName = '',
  children,
  bodyClassName = 'p-4 pb-8 space-y-4',
  footer,
  footerClassName = '',
  maxWidth = 'sm:max-w-lg',
  height = 'h-[92dvh] sm:h-auto sm:max-h-[88dvh]',
  containerClassName = '',
  overlayClassName = '',
  onSubmit,
  closeOnBackdrop = true,
  closeOnEsc = true,
  zIndex = 'z-50',
  ariaLabel,
}) {
  const modalRef = useRef(null);
  const backdropMouseDownRef = useRef(false);

  // Global Body Scroll Lock & ESC listener
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;

    const originalBodyOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (closeOnEsc && e.key === 'Escape') {
        onClose?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, closeOnEsc, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  const handleBackdropMouseDown = (e) => {
    backdropMouseDownRef.current = e.target === e.currentTarget;
  };

  const handleBackdropClick = (e) => {
    const startedOnBackdrop = backdropMouseDownRef.current;
    backdropMouseDownRef.current = false;
    if (closeOnBackdrop && startedOnBackdrop && e.target === e.currentTarget) {
      onClose?.();
    }
  };

  const handleContentKeyDown = (e) => {
    // Ochrona polskich znaków diakrytycznych (AltGr = Ctrl+Alt na Windows) przed przechwyceniem przez zewnętrzne skróty
    if (e.altKey && (e.ctrlKey || (typeof e.getModifierState === 'function' && e.getModifierState('AltGraph')))) {
      e.stopPropagation();
    }
  };

  // Body and Footer content
  const contentMarkup = (
    <>
      <div
        className={`flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y ${bodyClassName}`}
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {children}
      </div>

      {footer && (
        <div
          className={`shrink-0 border-t border-slate-100 bg-slate-50 px-4 py-3 flex items-center justify-end gap-3 ${footerClassName}`}
        >
          {footer}
        </div>
      )}
    </>
  );

  const modalDialog = (
    <div
      className={`fixed inset-0 ${zIndex} flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4 overflow-hidden animate-in fade-in duration-150 ${overlayClassName}`}
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
      role="dialog"
      aria-modal="true"
      aria-label={typeof title === 'string' ? title : ariaLabel || 'Okno dialogowe'}
    >
      <div
        ref={modalRef}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleContentKeyDown}
        className={`flex flex-col w-full ${maxWidth} ${height} bg-white rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl border border-slate-200/80 animate-in zoom-in-95 duration-150 ${containerClassName}`}
      >
        {/* â”€â”€ ZONE 1: HEADER (shrink-0) â”€â”€ */}
        {!hideHeader && (
          header ? (
            <div className={`shrink-0 ${headerClassName}`}>{header}</div>
          ) : (
            <div
              className={`shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-b border-slate-100 bg-white flex items-center justify-between gap-3 ${headerClassName}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {icon && (
                  <div className="shrink-0 flex items-center justify-center">
                    {icon}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {title && (
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                        {title}
                      </h3>
                    )}
                    {badge}
                  </div>
                  {subtitle && (
                    <p className="text-[11px] sm:text-xs text-slate-500 truncate mt-0.5">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="shrink-0 p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                  aria-label="Zamknij"
                >
                  <X size={18} />
                </button>
              )}
            </div>
          )
        )}

        {/* â”€â”€ ZONE 2 & 3: SCROLLABLE BODY + STICKY FOOTER (optional Form wrapper) â”€â”€ */}
        {onSubmit ? (
          <form
            onSubmit={onSubmit}
            className="flex flex-col flex-1 min-h-0 overflow-hidden"
          >
            {contentMarkup}
          </form>
        ) : (
          contentMarkup
        )}
      </div>
    </div>
  );

  return createPortal(modalDialog, document.body);
}
