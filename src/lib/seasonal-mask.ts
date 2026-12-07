/**
 * Pure geometry and DOM zone collection for spatially masking ambient
 * seasonal particles around reading columns, forms, and card grids while
 * keeping them flowing freely over hero bands and side gutters.
 */

export interface SeasonalRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface SeasonalMaskZones {
  heroRects: SeasonalRect[];
  maskRects: SeasonalRect[];
}

export const INSET_PX = 16;
export const FEATHER_X_PX = 36;
export const FEATHER_Y_PX = 28;

function pointInRect(x: number, y: number, rect: SeasonalRect): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

/**
 * Compute per-particle visibility in [0, 1] at document coordinates (docX, docY):
 *  - Inside any hero rect -> 1 (particles always flow over hero areas)
 *  - Inside any inset mask core -> 0 (hidden "behind" reading/main content)
 *  - Within feather band around a mask core -> smoothstep fade from 0 to 1
 *  - Elsewhere (side gutters) -> 1
 */
export function calcMaskVisibility(
  docX: number,
  docY: number,
  zones: SeasonalMaskZones,
): number {
  for (const hero of zones.heroRects) {
    if (pointInRect(docX, docY, hero)) {
      return 1;
    }
  }

  let visibility = 1;
  for (const rect of zones.maskRects) {
    const midX = (rect.left + rect.right) / 2;
    const midY = (rect.top + rect.bottom) / 2;
    const innerLeft = Math.min(rect.left + INSET_PX, midX);
    const innerRight = Math.max(rect.right - INSET_PX, midX);
    const innerTop = Math.min(rect.top + INSET_PX, midY);
    const innerBottom = Math.max(rect.bottom - INSET_PX, midY);

    const dx =
      docX < innerLeft
        ? innerLeft - docX
        : docX > innerRight
          ? docX - innerRight
          : 0;
    const dy =
      docY < innerTop
        ? innerTop - docY
        : docY > innerBottom
          ? docY - innerBottom
          : 0;

    if (dx === 0 && dy === 0) {
      return 0;
    }
    if (dx >= FEATHER_X_PX || dy >= FEATHER_Y_PX) {
      continue;
    }

    const t = Math.min(1, Math.max(dx / FEATHER_X_PX, dy / FEATHER_Y_PX));
    const fade = t * t * (3 - 2 * t);
    if (fade < visibility) {
      visibility = fade;
    }
  }

  return visibility;
}

function toDocRect(
  el: Element,
  scrollX: number,
  scrollY: number,
): SeasonalRect | null {
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  return {
    left: r.left + scrollX,
    top: r.top + scrollY,
    right: r.right + scrollX,
    bottom: r.bottom + scrollY,
  };
}

/**
 * Collect document-space hero and content-mask rectangles from the active DOM.
 * Falls back to `main article, main .article-body, main form` (outside heroes)
 * when no explicit `[data-seasonal-mask]` markers exist on the page.
 */
export function collectSeasonalMaskZones(
  doc: Document,
  scrollX: number,
  scrollY: number,
): SeasonalMaskZones {
  const heroRects: SeasonalRect[] = [];
  for (const el of doc.querySelectorAll("[data-seasonal-hero]")) {
    const rect = toDocRect(el, scrollX, scrollY);
    if (rect) heroRects.push(rect);
  }

  const maskRects: SeasonalRect[] = [];
  const explicitMasks = doc.querySelectorAll("[data-seasonal-mask]");
  if (explicitMasks.length > 0) {
    for (const el of explicitMasks) {
      if (el.closest("[data-seasonal-hero]")) continue;
      const rect = toDocRect(el, scrollX, scrollY);
      if (rect) maskRects.push(rect);
    }
  } else {
    for (const el of doc.querySelectorAll(
      "main article, main .article-body, main form",
    )) {
      if (el.closest("[data-seasonal-hero]")) continue;
      const rect = toDocRect(el, scrollX, scrollY);
      if (rect) maskRects.push(rect);
    }
  }

  return { heroRects, maskRects };
}
