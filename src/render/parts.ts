// Buildings are put together from small shapes, like a kit for a model railway. A blueprint is a list of parts.

/**
 * Every shape fits a 1 x 1 x 1 box that stands on the ground: x and z run from -0.5 to 0.5, y from 0 to 1.
 * - box: a plain block; win: the same block, but its sides are painted with windows
 * - pyramid: a four-sided roof with its tip in the middle
 * - gable: a pitched roof, its ridge running along x; hip: the same with sloped ends
 * - shed: a slope, high at the back (-z) and down to nothing at the front (+z)
 * - barrel: half a tube lying along x
 * - cyl, cone, dome, ball, tower: round things (tower: a cooling tower, narrower at the top)
 * - leaf, fir, bush: plants (a tree with its trunk, a fir tree, a round shrub)
 * - person, car, hatch, van, truck, bus, tram, engine: figures and vehicles; vehicles are long in z, their front at +z
 * - lamp: a street lamp, its arm reaching towards +z; bench: a park bench facing +z; fence: a run of pickets along x
 * - rotor: the three blades of a wind turbine, turning by themselves; flag: a flag on a pole, waving
 */
export type Shape =
  | "box" | "win" | "pyramid" | "gable" | "hip" | "shed" | "barrel" | "cyl" | "cone" | "dome" | "ball" | "tower"
  | "leaf" | "fir" | "bush" | "person" | "car" | "hatch" | "van" | "truck" | "bus" | "tram" | "engine" | "lamp" | "bench" | "fence" | "rotor" | "flag";
export const SHAPES: Shape[] = [
  "box", "win", "pyramid", "gable", "hip", "shed", "barrel", "cyl", "cone", "dome", "ball", "tower",
  "leaf", "fir", "bush", "person", "car", "hatch", "van", "truck", "bus", "tram", "engine", "lamp", "bench", "fence", "rotor", "flag",
];

/** What a part is made of: the paint shop (paint.ts) draws bricks, tiles, windows and so on for each. */
export const enum Surf {
  Paint = 0, Plaster = 1, Brick = 2, Planks = 3, Concrete = 4, Metal = 5,
  Tiles = 6, Slate = 7, Seams = 8, FlatRoof = 9,
  Grass = 10, Paving = 11, Asphalt = 12, Leaves = 13, Water = 14, Stripes = 15, Sign = 16, Glow = 17, Solar = 18, Rows = 19,
  /** Walls with windows. `a` is the height of a storey, `b` the width of a window with its wall. */
  House = 20, Flats = 21, Glass = 22, Ribbon = 23, Shop = 24, Works = 25, Stone = 26, Grid = 27,
  /** One window or glass door (the whole face of the part). */
  Pane = 28,
  Spin = 29, Wave = 30, Person = 31, Sand = 32, Hazard = 33, Pitch = 34, Runway = 35, Gravel = 36, Plot = 37,
}

export interface Part {
  shape: Shape;
  /** Where the middle of its base is, in the plot's own space: x across the plot, z from back (-) to the road (+), y up from the ground. */
  x: number; y: number; z: number;
  /** Its size: width (x), height (y), depth (z). */
  sx: number; sy: number; sz: number;
  /** Colour as 0xRRGGBB. */
  color: number;
  /** Turns, in radians: ry around the upright axis, then rx (tilt forward/back) and rz (tilt sideways). */
  ry?: number; rx?: number; rz?: number;
  /** What it is made of, with two numbers that depend on it (for walls: storey height and window width). */
  surf?: Surf; a?: number; b?: number;
  /** Small things that are only drawn when the camera is near (1), or very near (2). */
  lod?: 1 | 2;
  /** A moving part (the big wheel, a rocket): left out of the still city and drawn by the animations instead. */
  tag?: "wheel" | "rocket" | "plane";
  /** Smoke or steam rises from the top of it. */
  puff?: "smoke" | "steam";
}
