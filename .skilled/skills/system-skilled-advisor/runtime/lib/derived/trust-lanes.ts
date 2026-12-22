// ───────────────────────────────────────────────────────────────
// MODULE: Derived Metadata Trust Lanes
// ───────────────────────────────────────────────────────────────

// ───────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────

export type DerivedTrustLane =
  | 'explicit_author'
  | 'frontmatter'
  | 'body'
  | 'examples'
  | 'local_docs'
  | 'derived_local'
  | 'derived_generated';

// ───────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────

export function isAuthorLane(trustLane: DerivedTrustLane): boolean {
  return trustLane === 'explicit_author' || trustLane === 'frontmatter';
}
