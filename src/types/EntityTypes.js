/**
 * EntityTypes.js
 * 
 * MISSION: Defines all type enumerations, constants, and type definitions
 * used throughout the trajectory simulator for consistent type management.
 */

// Entity type enumerations
export const EntityType = {
    MASS: 'mass',
    STAR: 'star',
    PLANET: 'planet',
    SHIP: 'ship',
    CAMERA: 'camera',
    CONTROLLER: 'controller',
    TRAJECTORY: 'trajectory',
    PARTICLE: 'particle',
    WORLD: 'world',
    RENDERER: 'renderer',
};

// Mass type definitions
export const MassType = {
    STATIC: 'static',
    DYNAMIC: 'dynamic',
    TRAJECTORY: 'trajectory',
    PARTICLE: 'particle',
};

// Controller type definitions
export const ControllerType = {
    KEYBOARD: 'keyboard',
    AI: 'ai',
    TIMED_BURN: 'timed_burn',
    MANUAL: 'manual',
    AUTOMATIC: 'automatic',
};

// Physics state enumerations
export const PhysicsState = {
    ACTIVE: 'active',
    INACTIVE: 'inactive',
    PAUSED: 'paused',
    DESTROYED: 'destroyed',
};

// Rendering layer definitions
export const RenderLayer = {
    BACKGROUND: 0,
    GRID: 1,
    ENTITIES: 2,
    TRAJECTORIES: 3,
    UI: 4,
    DEBUG: 5,
    OVERLAY: 6,
};

// Event type constants
export const EventType = {
    ENTITY_ADDED: 'entity_added',
    ENTITY_REMOVED: 'entity_removed',
    ENTITY_UPDATED: 'entity_updated',
    COLLISION: 'collision',
    TRAJECTORY_COMPLETE: 'trajectory_complete',
    SIMULATION_START: 'simulation_start',
    SIMULATION_PAUSE: 'simulation_pause',
    SIMULATION_RESUME: 'simulation_resume',
    SIMULATION_STOP: 'simulation_stop',
};

// Status and state enumerations
export const SimulationStatus = {
    STOPPED: 'stopped',
    RUNNING: 'running',
    PAUSED: 'paused',
    ERROR: 'error',
};

export const EntityStatus = {
    ACTIVE: 'active',
    INACTIVE: 'inactive',
    DESTROYED: 'destroyed',
    HIDDEN: 'hidden',
};

// Error type definitions
export const ErrorType = {
    VALIDATION_ERROR: 'validation_error',
    PHYSICS_ERROR: 'physics_error',
    RENDER_ERROR: 'render_error',
    INTEGRATION_ERROR: 'integration_error',
    COLLISION_ERROR: 'collision_error',
    SYSTEM_ERROR: 'system_error',
};

// Type validation utilities
export class TypeValidator {
    static isValidEntityType(type) {
        return Object.values(EntityType).includes(type);
    }

    static isValidMassType(type) {
        return Object.values(MassType).includes(type);
    }

    static isValidControllerType(type) {
        return Object.values(ControllerType).includes(type);
    }

    static isValidPhysicsState(state) {
        return Object.values(PhysicsState).includes(state);
    }

    static isValidRenderLayer(layer) {
        return typeof layer === 'number' && layer >= 0 && layer <= 6;
    }

    static isValidEventType(type) {
        return Object.values(EventType).includes(type);
    }

    static isValidSimulationStatus(status) {
        return Object.values(SimulationStatus).includes(status);
    }

    static isValidEntityStatus(status) {
        return Object.values(EntityStatus).includes(status);
    }

    static isValidErrorType(type) {
        return Object.values(ErrorType).includes(type);
    }
}

// Type checking helper functions
export const TypeHelpers = {
    isEntity: (obj) => obj && typeof obj === 'object' && 'type' in obj,
    isMass: (obj) => TypeHelpers.isEntity(obj) && obj.type === EntityType.MASS,
    isStar: (obj) => TypeHelpers.isEntity(obj) && obj.type === EntityType.STAR,
    isPlanet: (obj) => TypeHelpers.isEntity(obj) && obj.type === EntityType.PLANET,
    isShip: (obj) => TypeHelpers.isEntity(obj) && obj.type === EntityType.SHIP,
    isCamera: (obj) => TypeHelpers.isEntity(obj) && obj.type === EntityType.CAMERA,
    isController: (obj) => TypeHelpers.isEntity(obj) && obj.type === EntityType.CONTROLLER,
    isTrajectory: (obj) => TypeHelpers.isEntity(obj) && obj.type === EntityType.TRAJECTORY,
    isParticle: (obj) => TypeHelpers.isEntity(obj) && obj.type === EntityType.PARTICLE,
};

// JSDoc type annotations for better IDE support
/**
 * @typedef {Object} Entity
 * @property {string} id - Unique identifier
 * @property {string} name - Display name
 * @property {EntityType} type - Entity type
 * @property {Vector2D} position - World position
 * @property {Vector2D} velocity - Velocity vector
 * @property {number} mass - Mass in kilograms
 * @property {EntityStatus} status - Current status
 */

/**
 * @typedef {Object} Mass
 * @property {string} id - Unique identifier
 * @property {string} name - Display name
 * @property {MassType} massType - Mass type
 * @property {Vector2D} position - World position
 * @property {Vector2D} velocity - Velocity vector
 * @property {number} mass - Mass in kilograms
 * @property {number} radius - Radius in meters
 * @property {EntityStatus} status - Current status
 */

/**
 * @typedef {Object} Camera
 * @property {string} id - Unique identifier
 * @property {string} name - Display name
 * @property {Vector2D} position - Camera position
 * @property {Vector2D} target - Target to follow
 * @property {number} zoom - Zoom level
 * @property {Vector2D} offset - View offset
 * @property {string} mode - Camera mode
 * @property {EntityStatus} status - Current status
 */
