/**
 * Strava-style finish photo: card model + composite layout helpers.
 * Spec: docs/celebrations-and-finish-photo.md. Pure logic only; the canvas
 * bake and UI live in each copy. The original photo is never stored: it
 * stays in memory for the finish flow, only the composite is kept/shared.
 */

export interface FinishCardInput {
  focus: string;
  type: string;
  /** Display date, already formatted by the caller. */
  dateLabel: string;
  durationMin: number;
  volumeKg: number;
  reps: number;
  /** Movement names that hit a PR this session. */
  prMovements: string[];
  failureSets: number;
  dropSets: number;
  include: {
    duration: boolean;
    volume: boolean;
    reps: boolean;
    prs: boolean;
    failures: boolean;
    drops: boolean;
  };
}

export interface FinishCard {
  title: string;
  dateLabel: string;
  /** Big-number stats, in display order, toggles applied. */
  stats: { label: string; value: string }[];
  /** "PR · Movement" line, or null when no PR or toggled off. */
  prLine: string | null;
  /** Failure/drop footer, or null when toggled off or both zero. */
  footer: string | null;
}

export function buildFinishCard(input: FinishCardInput): FinishCard {
  const stats: FinishCard['stats'] = [];
  if (input.include.duration) stats.push({ label: 'MINUTES', value: String(Math.round(input.durationMin)) });
  if (input.include.volume) stats.push({ label: 'KG VOLUME', value: Math.round(input.volumeKg).toLocaleString('en-NZ') });
  if (input.include.reps) stats.push({ label: 'REPS', value: String(input.reps) });

  const prLine =
    input.include.prs && input.prMovements.length
      ? `PR · ${input.prMovements.join(', ')}`
      : null;

  const footerParts: string[] = [];
  if (input.include.failures && input.failureSets > 0) footerParts.push(`${input.failureSets} to failure`);
  if (input.include.drops && input.dropSets > 0) footerParts.push(`${input.dropSets} drop sets`);

  return {
    title: `${input.focus} · ${input.type}`,
    dateLabel: input.dateLabel,
    stats,
    prLine,
    footer: footerParts.length ? footerParts.join(' · ') : null,
  };
}

export interface CompositeLayout {
  /** Stats card rectangle, in image pixels. */
  card: { x: number; y: number; width: number; height: number };
  /** Pointer avatar rectangle; its fingertip anchors to the card. */
  avatar: { x: number; y: number; width: number; height: number };
  /** Where the fingertip should land: just inside the card's left edge. */
  fingertip: { x: number; y: number };
}

/**
 * Layout for the baked composite, scaled off the shorter image dimension so
 * landscape photos are not swallowed by the card. The avatar stands
 * bottom-left, overlapping the card's left edge, pointing into the title row.
 * `fingertipFraction` is where the fingertip sits inside the avatar image
 * (x, y as 0..1 fractions); measure it on your own pointer stub image.
 */
export function compositeLayout(
  imageWidth: number,
  imageHeight: number,
  fingertipFraction: { x: number; y: number } = { x: 0.92, y: 0.18 },
): CompositeLayout {
  const unit = Math.min(imageWidth, imageHeight);
  const margin = unit * 0.04;

  const cardWidth = Math.min(imageWidth - margin * 2, unit * 0.86);
  const cardHeight = Math.min(unit * 0.34, imageHeight * 0.42);
  const card = {
    x: imageWidth - margin - cardWidth,
    y: imageHeight - margin - cardHeight,
    width: cardWidth,
    height: cardHeight,
  };

  const fingertip = { x: card.x + cardWidth * 0.03, y: card.y + cardHeight * 0.22 };

  const avatarHeight = Math.min(unit * 0.62, imageHeight * 0.7);
  const avatarWidth = avatarHeight; // pointer stub is square
  const avatar = {
    x: fingertip.x - avatarWidth * fingertipFraction.x,
    y: fingertip.y - avatarHeight * fingertipFraction.y,
    width: avatarWidth,
    height: avatarHeight,
  };
  // Keep feet on the bottom edge where possible without moving the fingertip
  // off the card: only clamp horizontally into the frame.
  avatar.x = Math.max(0, Math.min(avatar.x, imageWidth - avatarWidth));

  return { card, avatar, fingertip };
}

/** Stub path for the pointer avatar image. */
export const POINTER_STUB_PATH = 'src/assets/avatar-stubs/finish/pointer/README.md';

/** Adjustable overlay placement: offset fractions of image size + scale 40–110%. */
export interface OverlayPlacement { dx: number; dy: number; scale: number }
export const DEFAULT_PLACEMENT: OverlayPlacement = { dx: 0, dy: 0, scale: 1 };
export const clampPlacement = (p: OverlayPlacement): OverlayPlacement => ({
  dx: Math.max(-1, Math.min(1, p.dx)),
  dy: Math.max(-1, Math.min(1, p.dy)),
  scale: Math.max(0.4, Math.min(1.1, p.scale)),
});

/** Layout with user placement applied; card+avatar move/scale together, clamped in-frame. */
export function placedLayout(
  imageWidth: number, imageHeight: number, placement: OverlayPlacement = DEFAULT_PLACEMENT,
  fingertipFraction: { x: number; y: number } = { x: 0.92, y: 0.18 },
): CompositeLayout {
  const base = compositeLayout(imageWidth, imageHeight, fingertipFraction);
  const p = clampPlacement(placement);
  if (p.dx === 0 && p.dy === 0 && p.scale === 1) return base;
  const scaleRect = (r: CompositeLayout['card']) => ({
    x: base.card.x + (r.x - base.card.x) * p.scale + p.dx * imageWidth,
    y: base.card.y + (r.y - base.card.y) * p.scale + p.dy * imageHeight,
    width: r.width * p.scale, height: r.height * p.scale,
  });
  const card = scaleRect(base.card);
  card.x = Math.max(0, Math.min(card.x, imageWidth - card.width));
  card.y = Math.max(0, Math.min(card.y, imageHeight - card.height));
  const shiftX = card.x - (base.card.x + p.dx * imageWidth);
  const shiftY = card.y - (base.card.y + p.dy * imageHeight);
  const avatar = scaleRect(base.avatar);
  avatar.x += shiftX; avatar.y += shiftY;
  return { card, avatar, fingertip: { x: card.x + card.width * 0.03, y: card.y + card.height * 0.22 } };
}

/**
 * Bake photo + stats card (+ optional pointer avatar image) to a JPEG blob.
 * Preview and bake share placedLayout so what you drag is what sends.
 * Throws on failure — callers must surface it loudly with retry.
 */
export async function bakeComposite(
  photoDataUrl: string, card: FinishCard, placement: OverlayPlacement = DEFAULT_PLACEMENT,
  avatarDataUrl?: string,
): Promise<Blob> {
  const img = await loadImage(photoDataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(img, 0, 0);
  const layout = placedLayout(canvas.width, canvas.height, placement);
  if (avatarDataUrl) {
    const av = await loadImage(avatarDataUrl);
    ctx.drawImage(av, layout.avatar.x, layout.avatar.y, layout.avatar.width, layout.avatar.height);
  }
  const { card: r } = layout;
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  roundRect(ctx, r.x, r.y, r.width, r.height, r.height * 0.08); ctx.fill();
  ctx.fillStyle = '#fff';
  const pad = r.width * 0.05;
  let y = r.y + r.height * 0.24;
  ctx.font = `bold ${Math.round(r.height * 0.16)}px system-ui, sans-serif`;
  ctx.fillText(card.title, r.x + pad, y);
  ctx.font = `${Math.round(r.height * 0.11)}px system-ui, sans-serif`;
  ctx.fillText(card.dateLabel, r.x + pad, y += r.height * 0.17);
  const statLine = card.stats.map((s) => `${s.value} ${s.label.toLowerCase()}`).join(' · ');
  if (statLine) ctx.fillText(statLine, r.x + pad, y += r.height * 0.17);
  if (card.prLine) ctx.fillText(card.prLine, r.x + pad, y += r.height * 0.17);
  if (card.footer) ctx.fillText(card.footer, r.x + pad, y += r.height * 0.17);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Composite bake failed'))), 'image/jpeg', 0.9));
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Photo could not be loaded'));
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
