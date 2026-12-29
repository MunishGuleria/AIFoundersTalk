"use client";

import React, { useState, useEffect, useLayoutEffect, useRef } from "react";

interface ArticleLayoutProps {
  children: React.ReactNode;
  sidebar: React.ReactNode;
}

/** Block-level content used for scroll anchoring and the expand marker. */
const BLOCK_SELECTOR = "h2, h3, h4, p, li, figure, table, blockquote, pre, aside";

/** Viewport offsets (px) for the expand/collapse marker. Gap between them is the hysteresis band. */
const EXPAND_WHEN_MARKER_ABOVE = -60;
const COLLAPSE_WHEN_MARKER_BELOW = 140;

/**
 * ArticleLayout Component
 *
 * Two-state editorial reading experience:
 * - State A (Two-column): article ~68-70% width, sidebar ~30%.
 * - State B (Full-width): once the reader scrolls past the end of the sidebar, the sidebar is
 *   hidden and the article expands to full width.
 *
 * Switching width reflows the article (lines get longer, the page gets shorter), so a raw
 * scroll position points somewhere else after the switch. Two things keep this stable:
 * - Scroll anchoring: the block the reader is looking at (or the in-page link target they
 *   just jumped to) is kept at the same viewport position across the switch.
 * - Content-based trigger: the switch is tied to a marker element (the first article block
 *   below the sidebar's end), not to a pixel offset, so it cannot ping-pong after a reflow.
 *
 * On viewports < 1024px the layout stays single-column and never expands.
 */
export function ArticleLayout({ children, sidebar }: ArticleLayoutProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isFading, setIsFading] = useState(false);

  const isExpandedRef = useRef(false);
  const isFadingRef = useRef(false);
  const transitionTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<Element | null>(null);
  const anchorRef = useRef<{ el: Element; top: number } | null>(null);

  useEffect(() => {
    isExpandedRef.current = isExpanded;
  }, [isExpanded]);

  useEffect(() => {
    isFadingRef.current = isFading;
  }, [isFading]);

  // Restore the anchored block to its pre-switch viewport position, before paint.
  useLayoutEffect(() => {
    const anchor = anchorRef.current;
    anchorRef.current = null;
    if (!anchor || !anchor.el.isConnected) return;
    const delta = anchor.el.getBoundingClientRect().top - anchor.top;
    if (Math.abs(delta) > 1) {
      window.scrollTo({ top: window.scrollY + delta, behavior: "instant" as ScrollBehavior });
    }
  }, [isExpanded]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");

    /** First article block whose top sits at or below the sidebar's bottom edge (two-column state only). */
    const computeMarker = () => {
      const main = mainRef.current;
      const sidebarEl = sidebarRef.current;
      if (!main || !sidebarEl || isExpandedRef.current) return;
      const sidebarBottom = sidebarEl.getBoundingClientRect().bottom;
      markerRef.current = null;
      for (const el of Array.from(main.querySelectorAll(BLOCK_SELECTOR))) {
        if (el.getBoundingClientRect().top >= sidebarBottom) {
          markerRef.current = el;
          break;
        }
      }
    };

    /** The block the reader is looking at: an in-page link target if just jumped to, else the top visible block. */
    const captureAnchor = () => {
      const main = mainRef.current;
      if (!main) return;
      const hashId = decodeURIComponent(window.location.hash.slice(1));
      const hashTarget = hashId ? document.getElementById(hashId) : null;
      if (hashTarget && main.contains(hashTarget)) {
        const top = hashTarget.getBoundingClientRect().top;
        if (top > -10 && top < window.innerHeight / 2) {
          anchorRef.current = { el: hashTarget, top };
          return;
        }
      }
      for (const el of Array.from(main.querySelectorAll(BLOCK_SELECTOR))) {
        const top = el.getBoundingClientRect().top;
        if (top >= 0) {
          anchorRef.current = { el, top };
          return;
        }
      }
    };

    const switchTo = (expanded: boolean) => {
      setIsFading(true);
      if (transitionTimeoutRef.current) clearTimeout(transitionTimeoutRef.current);
      transitionTimeoutRef.current = setTimeout(() => {
        captureAnchor();
        setIsExpanded(expanded);
        setIsFading(false);
      }, 120);
    };

    const checkScroll = () => {
      if (!mediaQuery.matches) {
        if (isExpandedRef.current) setIsExpanded(false);
        return;
      }
      if (isFadingRef.current) return;

      if (!isExpandedRef.current) computeMarker();
      const marker = markerRef.current;
      if (!marker || !marker.isConnected) return;

      const markerTop = marker.getBoundingClientRect().top;
      if (!isExpandedRef.current && markerTop < EXPAND_WHEN_MARKER_ABOVE) {
        switchTo(true);
      } else if (isExpandedRef.current && markerTop > COLLAPSE_WHEN_MARKER_BELOW) {
        switchTo(false);
      }
    };

    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          checkScroll();
          ticking = false;
        });
        ticking = true;
      }
    };

    checkScroll();

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
      if (transitionTimeoutRef.current) clearTimeout(transitionTimeoutRef.current);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative w-full mt-4">
      <div className="flex flex-col lg:flex-row items-start justify-between gap-8 lg:gap-10 w-full">
        {/* Main Article Column */}
        <main
          ref={mainRef}
          className={`min-w-0 transition-opacity duration-150 ease-out ${
            isFading ? "opacity-30" : "opacity-100"
          } ${
            isExpanded
              ? "w-full max-w-5xl xl:max-w-6xl mx-auto"
              : "w-full lg:w-[68%] xl:w-[70%]"
          }`}
        >
          {children}
        </main>

        {/* Sidebar Column */}
        <aside
          className={`shrink-0 transition-opacity duration-150 ease-out ${
            isExpanded
              ? "hidden"
              : "w-full lg:w-[30%] xl:w-[28%] block opacity-100"
          }`}
        >
          <div ref={sidebarRef} className="w-full space-y-5">
            {sidebar}
          </div>
        </aside>
      </div>
    </div>
  );
}
