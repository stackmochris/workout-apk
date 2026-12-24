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
