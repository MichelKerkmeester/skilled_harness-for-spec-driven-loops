// ───────────────────────────────────────────────────────────────
// MODULE: Archive And Future Handling
// ───────────────────────────────────────────────────────────────

// ───────────────────────────────────────────────────────────────
// 1. TYPES
// ───────────────────────────────────────────────────────────────

export type IndexLifecycleStatus = 'active' | 'archived' | 'future';

// ───────────────────────────────────────────────────────────────
// 2. CORE LOGIC
// ───────────────────────────────────────────────────────────────

export function lifecycleStatusForPath(filePath: string): IndexLifecycleStatus {
  const normalized = filePath.replace(/\\/g, '/');
  if (normalized.includes('/z_archive/')) return 'archived';
  if (normalized.includes('/z-future/')) return 'future';
  return 'active';
}
