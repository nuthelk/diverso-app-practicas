/**
 * Tarjetas de plan Niebla (T5 del rediseño). Se importan de `@/ui/components/plan`: no se reexportan
 * en `@/ui/components` porque abren la ficha con `openPlan` (navegación) y el índice general lo
 * importa casi toda la app.
 */
export {
  CompareToggle,
  COMPARE_ADD_LABEL,
  COMPARE_REMOVE_LABEL,
  COMPARE_TOGGLE_SIZE,
  compareToggleLabel,
  type CompareToggleProps,
} from './CompareToggle';
export { ON_PHOTO, PHOTO_BADGE_HEIGHT, RatingBadge, RntBadge, SpotsBadge } from './PhotoBadges';
export {
  CATEGORY_TILE_HEIGHT,
  CATEGORY_TILE_WIDTH,
  CategoryTile,
  categoryScrim,
  type CategoryTileProps,
} from './CategoryTile';
export { PLAN_COMPACT_CARD_HEIGHT, PLAN_COMPACT_CARD_WIDTH, PlanCompactCard } from './PlanCompactCard';
export { PlanListCard, type PlanListCardProps } from './PlanListCard';
export { PlanPhoto, type PlanPhotoProps } from './PlanPhoto';
export { planPhotoSizeFor, usePlanPhotoSource, type PlanPhotoSize } from './plan-photo-source';
export {
  AGENCY_RAIL_PHOTO_HEIGHT,
  PLAN_RAIL_CARD_WIDTH,
  PLAN_RAIL_PHOTO_HEIGHT,
  PlanRailCard,
  type PlanRailCardProps,
  type PlanCardVariant,
} from './PlanRailCard';
export { PLAN_WIDE_CARD_WIDTH, PlanWideCard, type PlanWideCardBadge, type PlanWideCardProps } from './PlanWideCard';
export { NEW_PLAN_LABEL, NewPlanBadge, PlanRating, type PlanRatingVariant } from './PlanRating';
export {
  cardPrice,
  departureSpotsLabel,
  durationAndPlace,
  placeAndDuration,
  planAccessibilityLabel,
  ratingLabel,
  spotsLabel,
} from './plan-card-text';
