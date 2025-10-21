/**
 * World.js
 * 
 * MISSION: Central manager that orchestrates the entire simulation universe.
 * Manages all entities, handles time progression, coordinates physics updates,
 * and provides rendering hooks for the entire world state.
 */

import { Vector2D } from '../utils/Vector2D.js';
import { EntityType, EntityStatus, SimulationStatus, EventType } from '../types/EntityTypes.js';
import { SIMULATION, PERFORMANCE } from '../utils/Constants.js';
import { PhysicsEngine } from '../physics/PhysicsEngine.js';

export class World {
    constructor(options = {}) {
        // Core properties
        this.id = options.id || this.generateId();
        this.name = options.name || 'Simulation World';
        
        // Entity management
        this.entities = new Map();
        this.staticMasses = new Set();
        this.dynamicMasses = new Set();
        this.controlledMasses = new Set();
        this.cameras = new Set();
        this.controllers = new Set();
        this.trajectories = new Set();
        this.particles = new Set();
        
        // Simulation state
        this.status = options.status || SimulationStatus.STOPPED;
        this.timeScale = options.timeScale || SIMULATION.DEFAULT_TIME_SCALE;
        this.timeStep = options.timeStep || SIMULATION.DEFAULT_TIME_STEP;
        this.currentTime = 0;
        this.paused = false;
        
        // Physics integration
        this.gravityEnabled = options.gravityEnabled !== false;
        this.collisionDetection = options.collisionDetection !== false;
        
        // Create physics engine if not provided
        this.physicsEngine = options.physicsEngine || new PhysicsEngine({
            integrationMethod: options.integrationMethod || 'RK4',
            timeStep: options.timeStep || SIMULATION.DEFAULT_TIME_STEP,
            enableGravity: this.gravityEnabled,
            enableCollisionDetection: this.collisionDetection,
            adaptiveTimeStep: options.adaptiveTimeStep || false,
            debugEnabled: options.physicsDebugEnabled || false
        });
        
        // Performance settings
        this.maxEntities = options.maxEntities || PERFORMANCE.MAX_ENTITIES;
        this.targetFPS = options.targetFPS || PERFORMANCE.TARGET_FPS;
        this.frameSkipThreshold = options.frameSkipThreshold || PERFORMANCE.FRAME_SKIP_THRESHOLD;
        
        // Event system
        this.eventListeners = new Map();
        
        // Delta position logging callback
        this.deltaPositionCallback = null;
        
        // Statistics
        this.stats = {
            totalEntities: 0,
            activeEntities: 0,
            destroyedEntities: 0,
            updateTime: 0,
            renderTime: 0,
            frameCount: 0,
            fps: 0
        };
        
        // Lifecycle
        this.createdAt = Date.now();
        this.lastUpdate = 0;
    }

    // Entity management
    addEntity(entity) {
        if (!entity || entity.destroyed) {
            throw new Error('Cannot add null or destroyed entity');
        }
        
        if (this.entities.has(entity.id)) {
            throw new Error(`Entity with id ${entity.id} already exists`);
        }
        
        if (this.entities.size >= this.maxEntities) {
            throw new Error(`Maximum entity limit (${this.maxEntities}) reached`);
        }
        
        // Add to main entities map
        this.entities.set(entity.id, entity);
        
        // Add to appropriate category
        this.categorizeEntity(entity);
        
        // Register with physics engine if it's a mass entity
        this.registerMassWithPhysics(entity);
        
        // Update statistics
        this.stats.totalEntities++;
        this.stats.activeEntities++;
        
        // Emit event
        this.emit(EventType.ENTITY_ADDED, { entity, world: this });
        
        return entity;
    }

    removeEntity(entity) {
        if (!entity || !this.entities.has(entity.id)) {
            return false;
        }
        
        // Remove from main entities map
        this.entities.delete(entity.id);
        
        // Remove from categories
        this.uncategorizeEntity(entity);
        
        // Unregister from physics engine if it's a mass entity
        this.unregisterMassFromPhysics(entity);
        
        // Update statistics
        this.stats.activeEntities--;
        this.stats.destroyedEntities++;
        
        // Emit event
        this.emit(EventType.ENTITY_REMOVED, { entity, world: this });
        
        return true;
    }

    categorizeEntity(entity) {
        switch (entity.type) {
            case EntityType.MASS:
                if (entity.massType === 'static') {
                    this.staticMasses.add(entity);
                } else if (entity.massType === 'dynamic') {
                    this.dynamicMasses.add(entity);
                } else if (entity.massType === 'trajectory') {
                    this.trajectories.add(entity);
                }
                break;
            case EntityType.PLANET:
                this.trajectories.add(entity);
                break;
            case EntityType.CAMERA:
                this.cameras.add(entity);
                break;
            case EntityType.CONTROLLER:
                this.controllers.add(entity);
                break;
            case EntityType.PARTICLE:
                this.particles.add(entity);
                break;
        }
    }

    uncategorizeEntity(entity) {
        this.staticMasses.delete(entity);
        this.dynamicMasses.delete(entity);
        this.controlledMasses.delete(entity);
        this.cameras.delete(entity);
        this.controllers.delete(entity);
        this.trajectories.delete(entity);
        this.particles.delete(entity);
    }

    /**
     * Register a mass entity with the physics engine
     * @param {Object} entity - Entity to register
     */
    registerMassWithPhysics(entity) {
        if (!this.physicsEngine) return;
        
        // Check if entity is a mass type
        if (entity.type === EntityType.MASS || 
            entity.type === EntityType.PLANET ||
            entity.massType ||
            (entity.mass !== undefined && entity.mass > 0)) {
            
            try {
                this.physicsEngine.addMass(entity);
                console.log(`🔬 Registered ${entity.name || entity.id} with physics engine`);
            } catch (error) {
                console.warn(`Failed to register ${entity.name || entity.id} with physics engine:`, error);
            }
        }
    }

    /**
     * Unregister a mass entity from the physics engine
     * @param {Object} entity - Entity to unregister
     */
    unregisterMassFromPhysics(entity) {
        if (!this.physicsEngine) return;
        
        // Check if entity is a mass type
        if (entity.type === EntityType.MASS || 
            entity.type === EntityType.PLANET ||
            entity.massType ||
            (entity.mass !== undefined && entity.mass > 0)) {
            
            try {
                this.physicsEngine.removeMass(entity.id);
                console.log(`🔬 Unregistered ${entity.name || entity.id} from physics engine`);
            } catch (error) {
                console.warn(`Failed to unregister ${entity.name || entity.id} from physics engine:`, error);
            }
        }
    }

    getEntity(id) {
        return this.entities.get(id);
    }

    getEntityByName(name) {
        for (const entity of this.entities.values()) {
            if (entity.name === name) {
                return entity;
            }
        }
        return null;
    }

    getEntities() {
        return Array.from(this.entities.values());
    }

    getEntitiesByType(type) {
        return Array.from(this.entities.values()).filter(entity => entity.type === type);
    }

    // Set callback for delta position logging
    setDeltaPositionCallback(callback) {
        this.deltaPositionCallback = callback;
    }

    // Physics engine access methods
    getPhysicsEngine() {
        return this.physicsEngine;
    }

    getPhysicsStats() {
        return this.physicsEngine ? this.physicsEngine.getStats() : null;
    }

    /**
     * Generate forecast for a dynamic mass
     * @param {DynamicMass|string} targetMass - The mass to forecast (or mass ID)
     * @param {Object} options - Forecast options
     * @returns {Object} Forecast data
     */
    generateForecast(targetMass, options = {}) {
        let mass = targetMass;
        
        // If targetMass is a string, find the entity by ID
        if (typeof targetMass === 'string') {
            mass = this.entities.get(targetMass);
            if (!mass) {
                throw new Error(`Mass with ID '${targetMass}' not found`);
            }
        }
        
        if (!mass) {
            throw new Error('Target mass is required for forecasting');
        }
        
        return this.physicsEngine.generateForecast(mass, options);
    }

    /**
     * Get forecast summary for a mass
     * @param {DynamicMass|string} targetMass - Target mass (or mass ID)
     * @param {Object} options - Forecast options
     * @returns {Object} Forecast summary
     */
    getForecastSummary(targetMass, options = {}) {
        let mass = targetMass;
        
        // If targetMass is a string, find the entity by ID
        if (typeof targetMass === 'string') {
            mass = this.entities.get(targetMass);
            if (!mass) {
                throw new Error(`Mass with ID '${targetMass}' not found`);
            }
        }
        
        if (!mass) {
            throw new Error('Target mass is required for forecasting');
        }
        
        return this.physicsEngine.getForecastSummary(mass, options);
    }

    /**
     * Clear forecast cache
     */
    clearForecastCache() {
        this.physicsEngine.clearForecastCache();
    }

    /**
     * Get forecast engine
     * @returns {ForecastEngine} The forecast engine
     */
    getForecastEngine() {
        return this.physicsEngine.getForecastEngine();
    }

    setPhysicsDebugOptions(options) {
        if (this.physicsEngine) {
            this.physicsEngine.setDebugOptions(options);
        }
    }

    togglePhysicsDebug() {
        if (this.physicsEngine) {
            this.physicsEngine.debugEnabled = !this.physicsEngine.debugEnabled;
            console.log(`🔬 Physics debug: ${this.physicsEngine.debugEnabled ? 'ON' : 'OFF'}`);
        }
    }

    // Simulation control
    start() {
        if (this.status === SimulationStatus.RUNNING) {
            return;
        }
        
        this.status = SimulationStatus.RUNNING;
        this.paused = false;
        this.lastUpdate = performance.now();
        
        // Start physics engine
        if (this.physicsEngine) {
            this.physicsEngine.start();
        }
        
        this.emit(EventType.SIMULATION_START, { world: this });
    }

    pause() {
        if (this.status !== SimulationStatus.RUNNING) {
            return;
        }
        
        this.status = SimulationStatus.PAUSED;
        this.paused = true;
        
        // Pause physics engine
        if (this.physicsEngine) {
            this.physicsEngine.pause();
        }
        
        this.emit(EventType.SIMULATION_PAUSE, { world: this });
    }

    resume() {
        if (this.status !== SimulationStatus.PAUSED) {
            return;
        }
        
        this.status = SimulationStatus.RUNNING;
        this.paused = false;
        this.lastUpdate = performance.now();
        
        // Resume physics engine
        if (this.physicsEngine) {
            this.physicsEngine.start();
        }
        
        this.emit(EventType.SIMULATION_RESUME, { world: this });
    }

    stop() {
        this.status = SimulationStatus.STOPPED;
        this.paused = true;
        this.currentTime = 0;
        
        // Stop physics engine
        if (this.physicsEngine) {
            this.physicsEngine.stop();
        }
        
        this.emit(EventType.SIMULATION_STOP, { world: this });
    }

    // Main update loop
    update(dt) {
        if (this.status !== SimulationStatus.RUNNING || this.paused) {
            return;
        }
        
        const startTime = performance.now();
        
        // Apply time scale
        const scaledDt = dt * this.timeScale;
        this.currentTime += scaledDt;
        
        // Update physics first (applies forces and integration)
        if (this.physicsEngine) {
            this.physicsEngine.update(scaledDt);
        }
        
        // Update all entities (for non-physics updates like rendering, controllers, etc.)
        this.updateEntities(scaledDt);
        
        // Call delta position logging callback if set
        if (this.deltaPositionCallback) {
            this.deltaPositionCallback();
        }
        
        // Clean up destroyed entities
        this.cleanupDestroyedEntities();
        
        // Update statistics
        this.updateStatistics(startTime);
        
        // Emit update event
        this.emit(EventType.ENTITY_UPDATED, { world: this, dt: scaledDt });
    }

    updateEntities(dt) {
        let updatedCount = 0;
        for (const entity of this.entities.values()) {
            if (!entity.destroyed && entity.status === EntityStatus.ACTIVE) {
                try {
                    entity.update(dt);
                    updatedCount++;
                } catch (error) {
                    console.error(`Error updating entity ${entity.name}:`, error);
                }
            }
        }
    }

    cleanupDestroyedEntities() {
        const toRemove = [];
        
        for (const entity of this.entities.values()) {
            if (entity.destroyed) {
                toRemove.push(entity);
            }
        }
        
        for (const entity of toRemove) {
            this.removeEntity(entity);
        }
    }

    updateStatistics(startTime) {
        const currentTime = performance.now();
        this.stats.updateTime = currentTime - startTime;
        this.stats.frameCount++;
        
        // Calculate FPS
        if (this.lastUpdate > 0) {
            const frameTime = currentTime - this.lastUpdate;
            this.stats.fps = 1000 / frameTime;
        }
        
        this.lastUpdate = currentTime;
    }

    // Event system
    addEventListener(event, callback) {
        if (!this.eventListeners.has(event)) {
            this.eventListeners.set(event, new Set());
        }
        this.eventListeners.get(event).add(callback);
    }

    removeEventListener(event, callback) {
        if (this.eventListeners.has(event)) {
            this.eventListeners.get(event).delete(callback);
        }
    }

    emit(event, data = null) {
        if (this.eventListeners.has(event)) {
            for (const callback of this.eventListeners.get(event)) {
                try {
                    callback(data);
                } catch (error) {
                    console.error(`Error in world event listener for ${event}:`, error);
                }
            }
        }
    }

    // Utility methods
    generateId() {
        return `world_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    getStats() {
        return { ...this.stats };
    }

    getEntityCount() {
        return this.entities.size;
    }

    getEntityCountByType() {
        const counts = {};
        for (const entity of this.entities.values()) {
            counts[entity.type] = (counts[entity.type] || 0) + 1;
        }
        return counts;
    }

    // Physics integration
    setPhysicsEngine(physicsEngine) {
        this.physicsEngine = physicsEngine;
    }

    // Time management
    setTimeScale(scale) {
        this.timeScale = Math.max(0, scale);
    }

    setTimeStep(step) {
        this.timeStep = Math.max(SIMULATION.MIN_TIME_STEP, Math.min(SIMULATION.MAX_TIME_STEP, step));
    }

    // Cleanup
    destroy() {
        // Stop simulation
        this.stop();
        
        // Destroy all entities
        for (const entity of this.entities.values()) {
            entity.destroy();
        }
        
        // Clear all collections
        this.entities.clear();
        this.staticMasses.clear();
        this.dynamicMasses.clear();
        this.controlledMasses.clear();
        this.cameras.clear();
        this.controllers.clear();
        this.trajectories.clear();
        this.particles.clear();
        
        // Clear event listeners
        this.eventListeners.clear();
        
        // Reset state
        this.status = SimulationStatus.STOPPED;
        this.currentTime = 0;
        this.stats = {
            totalEntities: 0,
            activeEntities: 0,
            destroyedEntities: 0,
            updateTime: 0,
            renderTime: 0,
            frameCount: 0,
            fps: 0
        };
    }

    // Serialization
    toJSON() {
        return {
            id: this.id,
            name: this.name,
            status: this.status,
            timeScale: this.timeScale,
            timeStep: this.timeStep,
            currentTime: this.currentTime,
            paused: this.paused,
            entityCount: this.entities.size,
            stats: this.stats,
            createdAt: this.createdAt
        };
    }

    // String representation
    toString() {
        return `World(${this.id}, ${this.name}, ${this.entities.size} entities)`;
    }
}
