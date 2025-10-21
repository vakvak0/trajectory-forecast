/**
 * Constants.js
 * 
 * MISSION: Defines all physical constants, simulation parameters, and
 * configuration values used throughout the trajectory simulator.
 */

// Physical constants
export const PHYSICS = {
    G: 6.67430e-11, // Gravitational constant (m³/kg⋅s²)
    C: 299792458, // Speed of light (m/s)
    EARTH_MASS: 5.972e24, // Earth mass (kg)
    EARTH_RADIUS: 6.371e6, // Earth radius (m)
    SUN_MASS: 1.989e30, // Sun mass (kg)
    AU: 1.496e11, // Astronomical unit (m)
};

// Simulation parameters
export const SIMULATION = {
    DEFAULT_TIME_SCALE: 1.0,
    MIN_TIME_STEP: 0.001, // Minimum time step (s)
    MAX_TIME_STEP: 1.0, // Maximum time step (s)
    DEFAULT_TIME_STEP: 0.016, // ~60 FPS (s)
    INTEGRATION_METHOD: 'RK4', // Runge-Kutta 4th order
    COLLISION_DETECTION: true,
    GRAVITY_ENABLED: true,
};

// Rendering constants
export const RENDERING = {
    DEFAULT_CANVAS_WIDTH: 800,
    DEFAULT_CANVAS_HEIGHT: 600,
    MIN_ZOOM: 1e-15, // Allow much smaller zoom for astronomical distances
    MAX_ZOOM: 1000.0,
    DEFAULT_ZOOM: 1.0,
    ZOOM_SENSITIVITY: 0.1,
    PAN_SENSITIVITY: 1.0,
    BACKGROUND_COLOR: '#000011',
    GRID_COLOR: '#333366',
    GRID_SIZE: 1000000, // 1 million meters
};

// Entity defaults
export const ENTITY_DEFAULTS = {
    MASS: {
        MIN: 1e3, // 1 ton minimum
        MAX: 1e12, // 1 trillion kg maximum
        DEFAULT: 1e6, // 1 million kg default
    },
    SIZE: {
        MIN: 1, // 1 meter minimum
        MAX: 1e6, // 1000 km maximum
        DEFAULT: 10, // 10 meters default
    },
    VELOCITY: {
        MAX: 3e8, // Speed of light maximum
        DEFAULT: 0,
    },
};

// Performance settings
export const PERFORMANCE = {
    MAX_ENTITIES: 1000,
    MAX_PHYSICS_ENTITIES: 500,
    TARGET_FPS: 60,
    MAX_FPS: 120,
    MIN_FPS: 30,
    FRAME_SKIP_THRESHOLD: 0.1, // Skip frames if behind by 100ms
    CULLING_ENABLED: true,
    LOD_ENABLED: true,
};

// Coordinate system
export const COORDINATES = {
    ORIGIN: 'center', // 'center' or 'top-left'
    Y_AXIS: 'up', // 'up' or 'down'
    UNITS: 'meters',
    PRECISION: 1e-6, // 1 micrometer precision
};

// Unit conversions
export const UNITS = {
    METER_TO_KM: 1e-3,
    KM_TO_METER: 1e3,
    METER_TO_AU: 1 / 1.496e11,
    AU_TO_METER: 1.496e11,
    SECOND_TO_HOUR: 1 / 3600,
    HOUR_TO_SECOND: 3600,
    SECOND_TO_DAY: 1 / 86400,
    DAY_TO_SECOND: 86400,
};

// Error tolerances
export const TOLERANCE = {
    POSITION: 1e-6, // 1 micrometer
    VELOCITY: 1e-9, // 1 nanometer per second
    FORCE: 1e-12, // 1 piconewton
    ANGLE: 1e-9, // 1 nanoradian
    MASS: 1e-6, // 1 milligram
    TIME: 1e-12, // 1 picosecond
};

// Debug and development
export const DEBUG = {
    ENABLED: true,
    SHOW_PHYSICS_DEBUG: true,
    SHOW_RENDER_DEBUG: true,
    SHOW_PERFORMANCE_STATS: true,
    LOG_LEVEL: 'info', // 'error', 'warn', 'info', 'debug'
    VERBOSE_LOGGING: false,
    PROFILING_ENABLED: false,
};

// Entity types
export const ENTITY_TYPES = {
    MASS: 'mass',
    CAMERA: 'camera',
    CONTROLLER: 'controller',
    TRAJECTORY: 'trajectory',
    PARTICLE: 'particle',
};

// Mass types
export const MASS_TYPES = {
    STATIC: 'static',
    DYNAMIC: 'dynamic',
    TRAJECTORY: 'trajectory',
};

// Controller types
export const CONTROLLER_TYPES = {
    KEYBOARD: 'keyboard',
    AI: 'ai',
    TIMED_BURN: 'timed_burn',
    MANUAL: 'manual',
};

// Camera modes
export const CAMERA_MODES = {
    FREE: 'free',
    FOLLOW: 'follow',
    FIXED: 'fixed',
    ORBITAL: 'orbital',
};

// Rendering layers
export const RENDER_LAYERS = {
    BACKGROUND: 0,
    GRID: 1,
    ENTITIES: 2,
    TRAJECTORIES: 3,
    UI: 4,
    DEBUG: 5,
};
