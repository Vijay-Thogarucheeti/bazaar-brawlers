import { Boxes, RIVER, riverAt, roadAt } from '../shared/world';
export const LAND_Y = .1;
export const nearWater = (b: Boxes, x: number, z: number) => riverAt(b.land, x, z) < RIVER - 1 && roadAt(b.land, x, z) > 5;
