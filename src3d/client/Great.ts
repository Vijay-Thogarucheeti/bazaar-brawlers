import type { Cast, Zone } from './Powers';
import type { Fx } from './Fx';
export const NEW: Record<string, (c: Cast) => void> = {};
export const NEW_ZONE: Record<string, (fx: Fx, r: number) => Zone> = {};
