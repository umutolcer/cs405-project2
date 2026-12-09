// Numbers of the world. Units are "meters"; the ship flies toward -z.

export const PLANET_RADIUS = 600;
export const PLANET_DISTANCE = 8400; // from the start point to the planet centre
export const WIN_RADIUS = PLANET_RADIUS * 1.5; // the run is won when the ship enters this sphere
export const PLANET_POSITION = [0, 60, -PLANET_DISTANCE];

// direction from the planet to the star (the star is far away, so one direction is enough)
export const SUN_DIRECTION = [1.0, 0.28, 0.12];

export const SKY_RADIUS = 20000;
export const CAMERA_NEAR = 0.5;
export const CAMERA_FAR = 30000;
