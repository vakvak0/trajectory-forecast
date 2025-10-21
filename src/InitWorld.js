/**
 * InitWorld.js
 * 
 * MISSION: Generic world initializer that can create simulation environments
 * based on configuration objects. Supports Earth-Moon system, Solar System,
 * and other custom world configurations.
 */

import { Vector2D } from './utils/Vector2D.js';
import { World } from './core/World.js';
import { Camera } from './visualization/Camera.js';
import { Renderer } from './visualization/Renderer.js';
import { AnimationManager } from './core/AnimationManager.js';
import { CanvasManager } from './core/CanvasManager.js';
import { SimulationManager } from './core/SimulationManager.js';
import { StaticTrajectoryMass, TrajectoryType } from './physics/StaticTrajectoryMass.js';
import { DynamicMass } from './physics/DynamicMass.js';
import { EntityType, TypeValidator, TypeHelpers } from './types/EntityTypes.js';

export class InitWorld {
    constructor(canvas, worldConfig) {
        this.canvas = canvas;
        this.worldConfig = worldConfig;
        
        // Throttling for UI updates (update every 500ms instead of every frame)
        this.lastUIUpdate = 0;
        this.uiUpdateInterval = 500; // milliseconds
        
        // Initialize core systems
        this.initializeWorld();
        this.initializeCamera();
        this.initializeRenderer();
        this.initializeManagers();
        
        // Set up camera with mouse controls
        this.camera.setCanvas(this.canvas);
        
        // Initialize the world based on configuration
        this.setupWorld();
        
        // Initialize celestial bodies interface in renderer (with small delay to ensure DOM is ready)
        setTimeout(() => {
            this.renderer.initializeCelestialBodiesInterface();
            // Update the interface with the world entities
            this.renderer.updateCelestialBodiesInterface(this.world);
        }, 200);
    }

    initializeWorld() {
        // Create world with configuration from worldConfig
        this.world = new World(this.worldConfig.world);
        this.world.start();
    }

    initializeCamera() {
        // Create camera with configuration from worldConfig
        const cameraConfig = {
            ...this.worldConfig.camera,
            viewportWidth: this.canvas.width,
            viewportHeight: this.canvas.height
        };
        this.camera = new Camera(cameraConfig);
    }

    initializeRenderer() {
        // Create renderer with proper configuration
        this.renderer = new Renderer({
            canvas: this.canvas,
            camera: this.camera,
            width: this.canvas.width,
            height: this.canvas.height
        });
        
        // Set world reference for info window
        this.renderer.setWorld(this.world);
    }

    initializeManagers() {
        // Create canvas manager
        this.canvasManager = new CanvasManager(this.canvas, this.camera, this.renderer);
        
        // Create animation manager
        this.animationManager = new AnimationManager(this.world, this.camera, this.renderer);
        
        // Create simulation manager
        this.simulationManager = new SimulationManager(this.world, this.animationManager);
        
    }

    setupWorld() {
        // Create entities directly from world configuration
        this.createEntitiesFromConfig();
    }

    createEntitiesFromConfig() {
        console.log(`🌍 Setting up ${this.worldConfig.name}...`);
        
        // Validate world configuration
        if (!this.worldConfig.entities || typeof this.worldConfig.entities !== 'object') {
            console.error('Invalid world configuration: missing or invalid entities');
            return;
        }
        
        // Create entities from configuration
        const entities = this.worldConfig.entities;
        const entityMap = new Map(); // Store references for orbit calculations
        
        // First pass: Create all entities
        for (const [entityId, entityConfig] of Object.entries(entities)) {
            // Validate entity configuration
            if (!this.validateEntityConfig(entityConfig, entityId)) {
                console.warn(`Skipping invalid entity configuration: ${entityId}`);
                continue;
            }
            
            const entity = this.createEntity(entityConfig, entityId);
            if (entity) {
                this.world.addEntity(entity);
                entityMap.set(entityId, entity);
                console.log(`✅ Created ${entity.name} (${entity.type})`, entity);
            }
        }
        
        // Second pass: Set up dynamic center references
        for (const [entityId, entityConfig] of Object.entries(entities)) {
            const entity = entityMap.get(entityId);
            if (entity && entity instanceof StaticTrajectoryMass && entityConfig.centerEntity) {
                const centerEntity = entityMap.get(entityConfig.centerEntity);
                if (centerEntity) {
                    entity.centerEntity = centerEntity;
                    entity.center = centerEntity.position.clone();
                    console.log(`✅ Set up ${entity.name} to orbit around ${centerEntity.name}`);
                } else {
                    console.warn(`Center entity '${entityConfig.centerEntity}' not found for ${entity.name}`);
                }
            }
        }
        
        console.log(`✅ ${this.worldConfig.name} setup complete`);
        
        // Log physics engine status
        const physicsStats = this.world.getPhysicsStats();
        console.log('🔬 Physics Engine Status:', {
            totalMasses: physicsStats.totalMasses,
            dynamicMasses: physicsStats.dynamicMasses,
            staticMasses: physicsStats.staticMasses,
            gravityEnabled: this.world.gravityEnabled,
            collisionDetection: this.world.collisionDetection
        });
    }

    /**
     * Create an entity from configuration
     * @param {Object} entityConfig - Entity configuration object
     * @param {string} entityId - Entity identifier
     * @returns {StaticTrajectoryMass|DynamicMass|null} Created entity or null if invalid
     */
    createEntity(entityConfig, entityId) {
        const entityType = entityConfig.type;
        
        // Validate entity type
        if (!TypeValidator.isValidEntityType(entityType)) {
            console.warn(`Invalid entity type: ${entityType}`);
            return null;
        }
        
        switch (entityType) {
            case EntityType.STAR:
            case EntityType.PLANET:
                return new StaticTrajectoryMass(entityConfig)
            case EntityType.SHIP:
                return new DynamicMass(entityConfig);
            default:
                console.warn(`Unsupported entity type for creation: ${entityType}`);
                return null;
        }
    }

    validateEntityConfig(entityConfig, entityId) {
        // Check required properties
        if (!entityConfig.name || typeof entityConfig.name !== 'string') {
            console.warn(`Entity ${entityId}: missing or invalid name`);
            return false;
        }
        
        if (!entityConfig.type || !TypeValidator.isValidEntityType(entityConfig.type)) {
            console.warn(`Entity ${entityId}: missing or invalid type`);
            return false;
        }
        
        if (typeof entityConfig.mass !== 'number' || entityConfig.mass <= 0) {
            console.warn(`Entity ${entityId}: missing or invalid mass`);
            return false;
        }
        
        // Type-specific validation
        if (entityConfig.type === EntityType.SHIP) {
            if (typeof entityConfig.radius !== 'number' || entityConfig.radius <= 0) {
                console.warn(`Spacecraft ${entityId}: missing or invalid radius`);
                return false;
            }
        } else if (entityConfig.type === EntityType.PLANET || entityConfig.type === EntityType.STAR) {
            if (typeof entityConfig.radius !== 'number' || entityConfig.radius <= 0) {
                console.warn(`Celestial body ${entityId}: missing or invalid visualRadius`);
                return false;
            }
        }
        
        return true;
    }

    start() {
        this.simulationManager.start();
    }

    pause() {
        this.simulationManager.pause();
    }

    resume() {
        this.simulationManager.resume();
    }

    stop() {
        this.simulationManager.stop();
    }

    // Time scale controls
    setTimeScale(scale) {
        this.simulationManager.setTimeScale(scale);
    }

    // Spacecraft controls (for future controller integration)
    getSpacecraft() {
        return this.spacecraft;
    }

    // Manual spacecraft control methods (for testing without controllers)
    setSpacecraftThrust(thrusterName, magnitude) {
        if (this.spacecraft) {
            this.spacecraft.setThrusterOutput(thrusterName, magnitude);
        }
    }

    applySpacecraftForce(force, source = 'manual') {
        if (this.spacecraft && force instanceof Vector2D) {
            this.spacecraft.applyForce(force, source);
        }
    }

    // Physics debug controls
    togglePhysicsDebug() {
        this.simulationManager.togglePhysicsDebug();
    }

    setPhysicsDebugOptions(options) {
        this.simulationManager.setPhysicsDebugOptions(options);
    }

    getPhysicsStats() {
        return this.simulationManager.getPhysicsStats();
    }

    /**
     * Generate forecast for a dynamic mass
     * @param {DynamicMass|string} targetMass - The mass to forecast (or mass ID)
     * @param {Object} options - Forecast options
     * @returns {Object} Forecast data
     */
    generateForecast(targetMass, options = {}) {
        return this.world.generateForecast(targetMass, options);
    }

    /**
     * Get forecast summary for a mass
     * @param {DynamicMass|string} targetMass - Target mass (or mass ID)
     * @param {Object} options - Forecast options
     * @returns {Object} Forecast summary
     */
    getForecastSummary(targetMass, options = {}) {
        return this.world.getForecastSummary(targetMass, options);
    }

    /**
     * Clear forecast cache
     */
    clearForecastCache() {
        this.world.clearForecastCache();
    }

    // Camera controls
    zoomIn() {
        this.camera.zoomIn();
    }

    zoomOut() {
        this.camera.zoomOut();
    }

    setCameraTarget(target) {
        this.camera.setTarget(target);
    }

    // Canvas resize handling
    resizeCanvas() {
        if (this.renderer) {
            this.renderer.resize(this.canvas.width, this.canvas.height);
        }
        if (this.camera) {
            this.camera.setViewport(this.canvas.width, this.canvas.height);
        }
    }

    // Get running state
    get isRunning() {
        return this.simulationManager ? this.simulationManager.isRunning : false;
    }

    destroy() {
        this.stop();
        
        // Clean up managers
        if (this.canvasManager) {
            this.canvasManager.destroy();
        }
        if (this.animationManager) {
            this.animationManager.stop();
        }
        
        // Clean up core systems
        if (this.world) {
            this.world.destroy();
        }
        if (this.camera) {
            this.camera.destroy();
        }
        if (this.renderer) {
            this.renderer.destroy();
        }
    }
}
