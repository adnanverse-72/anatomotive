import { RigBuilder, corner, type CornerSpec } from "../kit";
import type { Basis, Mat } from "../types";

export const ACCESSED = "2026-12-04";

export interface Axles {
  fx: number; rx: number; trackF: number; trackR: number; rF: number; rR: number; wF: number; wR: number; rimF: number; rimR: number; spokes: number;
  discF: number; discR: number; discMat: Mat; caliper: string;
  suspF: CornerSpec["susp"]; suspR: CornerSpec["susp"]; suspNoteF: string; suspNoteR: string; suspBasisF: Basis; suspBasisR: Basis;
  brakeNote: string; brakeBasis: Basis; tyreNoteF: string; tyreNoteR: string;
}

export function corners(b: RigBuilder, a: Axles) {
  for (const side of ["l", "r"] as const) {
    corner(b, { axle: "f", x: a.fx, track: a.trackF, r: a.rF, w: a.wF, rim: a.rimF, spokes: a.spokes, disc: a.discF, discMat: a.discMat, caliperName: a.caliper, susp: a.suspF, suspNote: a.suspNoteF, suspBasis: a.suspBasisF, brakeNote: a.brakeNote, brakeBasis: a.brakeBasis, tyreNote: a.tyreNoteF, steer: true }, side);
    corner(b, { axle: "r", x: a.rx, track: a.trackR, r: a.rR, w: a.wR, rim: a.rimR, spokes: a.spokes, disc: a.discR, discMat: a.discMat, caliperName: a.caliper, susp: a.suspR, suspNote: a.suspNoteR, suspBasis: a.suspBasisR, brakeNote: a.brakeNote, brakeBasis: a.brakeBasis, tyreNote: a.tyreNoteR }, side);
  }
}

/** Tyre outer radius from an ISO size, e.g. tyreR(255, 35, 20). */
export const tyreR = (w: number, ar: number, rim: number) => Math.round((rim * 25.4 + 2 * w * (ar / 100)) / 2) / 1000;
