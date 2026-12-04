import type { VehicleLab } from "./types";
import { sf90 } from "./vehicles/sf90";
import { revuelto } from "./vehicles/revuelto";
import { chiron } from "./vehicles/chiron";
import { gt3rs } from "./vehicles/gt3rs";
import { jesko } from "./vehicles/jesko";
import { nevera } from "./vehicles/nevera";

export const LABS: VehicleLab[] = [sf90, revuelto, chiron, gt3rs, jesko, nevera];
export const labBySlug = new Map(LABS.map((l) => [l.slug, l]));
export const getLab = (slug: string) => labBySlug.get(slug);
