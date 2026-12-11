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

// ---- ship and flight ----
export const SPEED_MIN = 45; // the ship can never stop
export const SPEED_MAX = 120;
export const SPEED_START = 75;
export const SPEED_ACCEL = 45; // change of speed per second while W / S is held
export const STEER_SPEED = 42; // sideways speed at full stick
export const STEER_SMOOTH = 7; // how fast the sideways velocity follows the keys (1/s)
export const FLY_LIMIT_X = 85; // the ship stays inside this box around the route
export const FLY_LIMIT_Y = 55;

// ---- chase camera ----
export const CHASE_OFFSET = [0, 3.4, 14]; // behind and above the ship
export const CHASE_LOOK_AHEAD = [0, 0.8, -40]; // the camera looks at a point in front of the ship
export const CHASE_POSITION_TIME = 0.32; // seconds one Bezier segment of the camera takes
export const CHASE_LOOK_TIME = 0.22;

// ---- asteroids ----
export const ASTEROID_COUNT = 56;
export const ASTEROID_FIRST_Z = 450; // nothing in the first meters of the route
export const ASTEROID_LAST_Z = 7200; // nothing right at the planet
export const ASTEROID_MIN_RADIUS = 4;
export const ASTEROID_MAX_RADIUS = 15;

// ---- lives ----
export const START_LIVES = 3;
export const INVULNERABLE_TIME = 2; // seconds after a hit
export const BLINK_PERIOD = 0.12;

// ---- laser ----
export const LASER_SPEED = 520; // relative to the ship, along -z
export const LASER_COOLDOWN = 0.16; // seconds between two shots (limited fire rate)
export const LASER_RANGE = 1100;
export const LASER_POOL = 24;

// ---- intro fly-in (camera path before the run starts), relative to the ship ----
export const INTRO_DURATION = 6.5;
export const INTRO_CAMERA_KNOTS = [
  [-170, 70, -520],
  [-95, 38, -210],
  [-35, 16, -60],
  [18, 7, -4],
  [0, 3.4, 14], // = CHASE_OFFSET, so the intro ends right behind the ship
];
export const INTRO_LOOK_KNOTS = [
  [0, 25, -1400],
  [0, 14, -600],
  [0, 5, -150],
  [0, 1.5, -60],
  [0, 0.8, -40], // = CHASE_LOOK_AHEAD
];

// ---- cockpit view and view switch (ship local frame: nose = -z, up = +y) ----
export const COCKPIT_POSITION = [0, 0.62, -1.0];
export const COCKPIT_LOOK = [0, 0.4, -60];
export const VIEW_SWITCH_TIME = 1.1; // seconds

// ---- God mode ----
export const GOD_SPEED = 90; // meters per second, Shift makes it 4 times faster
export const GOD_RETURN_TIME = 1.8;
