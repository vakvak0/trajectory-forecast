/**
 * DynamicMass.js
 * 
 * MISSION: Defines a mass entity that is affected by gravitational forces and
 * can have dynamic behavior including thrust, controllers, and physical interactions.
 * This is the main type of mass that responds to physics and can be controlled.
 */

import { BaseEntity } from '../core/BaseEntity.js';
import { Vector2D } from '../utils/Vector2D.js';
import { EntityType, MassType } from '../types/EntityTypes.js';
import { ENTITY_DEFAULTS, PHYSICS, TOLERANCE } from '../utils/Constants.js';

export class DynamicMass extends BaseEntity {
    constructor(options = {}) {
        // Call parent constructor with dynamic mass type
        super({
            ...options,
            type: options.type || EntityType.MASS
        });

        // Mass-specific properties
        this.massType = MassType.DYNAMIC;
        this.radius = options.radius || ENTITY_DEFAULTS.SIZE.DEFAULT;
        this.density = options.density || 1000; // kg/m³ (water density as default)
        
        // Physics state
        this.acceleration = options.acceleration ? new Vector2D(options.acceleration.x, options.acceleration.y) : Vector2D.ZERO;
        this.angularVelocity = options.angularVelocity || 0; // rad/s
        this.angularAcceleration = options.angularAcceleration || 0; // rad/s²
        this.rotation = options.rotation || 0; // radians
        
        // Force and thrust system
        this.appliedForces = new Map(); // Force name -> Vector2D
        this.thrustVectors = new Map(); // Thruster name -> {direction: Vector2D, magnitude: number, active: boolean}
        this.maxThrust = options.maxThrust || 10000; // N
        this.thrustEfficiency = options.thrustEfficiency || 0.8; // 0-1
        
        // Fuel and energy system
        this.fuelCapacity = options.fuelCapacity || 1000; // kg
        this.currentFuel = options.currentFuel || this.fuelCapacity; // kg
        this.fuelConsumptionRate = options.fuelConsumptionRate || 0.1; // kg/s per 1000N thrust
        this.energyCapacity = options.energyCapacity || 10000; // J
        this.currentEnergy = options.currentEnergy || this.energyCapacity; // J
        this.energyConsumptionRate = options.energyConsumptionRate || 100; // J/s
        
        // Controller system (for future controller integration)
        this.controller = null;
        this.controllerType = options.controllerType || null;
        this.controlMode = options.controlMode || 'manual'; // 'manual', 'automatic', 'ai'
        
        // Propulsion system
        this.propulsionType = options.propulsionType || 'chemical'; // 'chemical', 'ion', 'nuclear', 'electric'
        this.specificImpulse = options.specificImpulse || this.getDefaultSpecificImpulse();
        this.exhaustVelocity = options.exhaustVelocity || this.calculateExhaustVelocity();
        
        // Collision detection
        this.collisionRadius = options.collisionRadius || this.radius * 1.1; // Slightly larger than visual radius
        this.collisionEnabled = options.collisionEnabled !== false; // Default true
        this.elasticity = options.elasticity || 0.8; // 0-1, 1 = perfectly elastic
        
        // Dynamic behavior properties
        this.maxVelocity = options.maxVelocity || ENTITY_DEFAULTS.VELOCITY.MAX;
        this.maxAngularVelocity = options.maxAngularVelocity || Math.PI; // rad/s
        this.dragCoefficient = options.dragCoefficient || 0.1; // For atmospheric drag
        this.crossSectionalArea = options.crossSectionalArea || Math.PI * this.radius * this.radius;
        
        // State tracking
        this.isThrusting = false;
        this.lastThrustTime = 0;
        this.totalThrustTime = 0;
        this.totalDeltaV = 0; // Total delta-v expended
        
        // Forecast visualization
        this.forecastTrajectory = null;
        this.showForecastTrajectory = false;
        this.forecastRelativeTo = null; // Reference mass for relative positioning
        
        // Initialize thrust vectors if provided
        if (options.thrusters) {
            this.initializeThrusters(options.thrusters);
        }
        
        // Validate the entity
        this.validate();
    }

    /**
     * Update the dynamic mass based on applied forces and time step
     * @param {number} dt - Time step in seconds
     */
    update(dt) {
        if (this.destroyed || this.status !== 'active') {
            return;
        }

        // Update controller if attached
        if (this.controller && typeof this.controller.update === 'function') {
            this.controller.update(dt);
        }

        // NOTE: All physics calculations (forces, integration) are handled by PhysicsEngine
        // This method only handles non-physics updates like fuel, energy, tracking, etc.
        
        // Update angular motion
        this.updateAngularMotion(dt);
        
        // Update fuel and energy
        this.updateFuelAndEnergy(dt);
        
        // Update thrust tracking
        this.updateThrustTracking(dt);
        
        // Update timestamp
        this.updatedAt = Date.now();
        
        // Emit update event
        this.emit('updated', { dt });
    }

    /**
     * Render the dynamic mass
     * @param {CanvasRenderingContext2D} ctx - Canvas rendering context
     * @param {Camera} camera - Camera for coordinate transformation
     * @param {World} world - World reference for accessing other entities
     */
    render(ctx, camera = null, world = null) {
        if (this.destroyed) return;

        // Save context state
        ctx.save();

        // Convert world position to camera-relative position
        let renderPosition = this.position;
        if (camera) {
            // Calculate position relative to camera to avoid precision issues with large numbers
            renderPosition = new Vector2D(
                this.position.x - camera.position.x,
                this.position.y - camera.position.y
            );
        }

        // Calculate minimum visible radius in world coordinates based on camera zoom
        let effectiveRadius = this.radius;
        if (camera && camera.getZoomLevel) {
            const zoom = camera.getZoomLevel();
            // Convert minimum screen radius to world radius
            const minScreenRadius = 3; // Minimum factory in pixels for visibility
            const minWorldRadius = minScreenRadius / zoom;
            effectiveRadius = Math.max(this.radius, minWorldRadius);
        }

        // Calculate line width based on camera zoom
        let lineWidth = 2;
        if (camera && camera.getZoomLevel) {
            const zoom = camera.getZoomLevel();
            const minScreenLineWidth = 1; // Minimum line width in pixels
            const minWorldLineWidth = minScreenLineWidth / zoom;
            lineWidth = Math.max(0.5, minWorldLineWidth);
        }
        
        // Set rendering properties based on mass characteristics
        this.setRenderingProperties(ctx, lineWidth);
        
        // Draw the main body
        this.drawBody(ctx, renderPosition, effectiveRadius);
        
        // Draw thrust indicators if thrusting
        if (this.isThrusting) {
            this.drawThrustIndicators(ctx, renderPosition, camera);
        }
        
        // Draw velocity vector if enabled
        if (this.shouldShowVelocityVector()) {
            this.drawVelocityVector(ctx, renderPosition, camera, world);
        }
        
        // Draw fuel/energy indicators
        this.drawStatusIndicators(ctx, renderPosition, effectiveRadius);
        
        // Draw name label with minimum size scaling
        this.drawNameLabel(ctx, renderPosition, effectiveRadius, camera);
        
        // Draw forecast trajectory if enabled
        if (this.showForecastTrajectory && this.forecastTrajectory) {
            this.drawForecastTrajectory(ctx, renderPosition, camera, world);
        }
        
        // Restore context state
        ctx.restore();
    }

    /**
     * Apply a force to the mass
     * @param {Vector2D} force - Force vector in Newtons
     * @param {string} source - Source identifier for the force
     */
    applyForce(force, source = 'external') {
        if (!(force instanceof Vector2D)) {
            throw new Error('Force must be a Vector2D instance');
        }
        
        this.appliedForces.set(source, force);
        
        // Emit force application event
        this.emit('force_applied', { force, source });
    }

    /**
     * Remove a force from the mass
     * @param {string} source - Source identifier for the force
     */
    removeForce(source) {
        this.appliedForces.delete(source);
    }

    /**
     * Add or update a thruster
     * @param {string} name - Thruster identifier
     * @param {Vector2D} direction - Thrust direction (normalized)
     * @param {number} maxMagnitude - Maximum thrust magnitude in Newtons
     */
    addThruster(name, direction, maxMagnitude = 1000) {
        if (!(direction instanceof Vector2D)) {
            throw new Error('Direction must be a Vector2D instance');
        }
        
        this.thrustVectors.set(name, {
            direction: direction.normalize(),
            magnitude: 0,
            maxMagnitude: maxMagnitude,
            active: false
        });
        
        this.emit('thruster_added', { name, direction, maxMagnitude });
    }

    /**
     * Set thruster output
     * @param {string} name - Thruster identifier
     * @param {number} magnitude - Thrust magnitude (0-1, where 1 is max thrust)
     */
    setThrusterOutput(name, magnitude) {
        const thruster = this.thrustVectors.get(name);
        if (!thruster) {
            console.warn(`Thruster '${name}' not found`);
            return;
        }
        
        // Clamp magnitude to 0-1 range
        magnitude = Math.max(0, Math.min(1, magnitude));
        
        thruster.magnitude = magnitude;
        thruster.active = magnitude > 0;
        
        // Update thrusting state
        this.updateThrustingState();
        
        this.emit('thruster_output_changed', { name, magnitude });
    }

    /**
     * Attach a controller to this mass
     * @param {Controller} controller - Controller instance
     */
    attachController(controller) {
        if (this.controller) {
            this.detachController();
        }
        
        this.controller = controller;
        this.controllerType = controller.constructor.name;
        
        // Initialize controller with this mass
        if (typeof controller.attachTo === 'function') {
            controller.attachTo(this);
        }
        
        this.emit('controller_attached', { controller });
    }

    /**
     * Detach the current controller
     */
    detachController() {
        if (this.controller) {
            if (typeof this.controller.detachFrom === 'function') {
                this.controller.detachFrom(this);
            }
            
            const oldController = this.controller;
            this.controller = null;
            this.controllerType = null;
            
            this.emit('controller_detached', { controller: oldController });
        }
    }

    /**
     * Calculate gravitational force from another mass
     * @param {DynamicMass|Object} otherMass - Other mass object
     * @returns {Vector2D} Gravitational force vector
     */
    calculateGravitationalForce(otherMass) {
        const distance = this.getDistanceTo(otherMass);
        
        // Avoid division by zero and extremely close masses
        if (distance < TOLERANCE.POSITION) {
            return Vector2D.ZERO;
        }
        
        // Calculate gravitational force magnitude: F = G * m1 * m2 / r²
        const forceMagnitude = PHYSICS.G * this.mass * otherMass.mass / (distance * distance);
        
        // Calculate force direction (toward other mass)
        const direction = this.getDirectionTo(otherMass);
        
        return direction.multiply(forceMagnitude);
    }

    /**
     * Check for collision with another mass
     * @param {DynamicMass|Object} otherMass - Other mass to check collision with
     * @returns {boolean} True if collision detected
     */
    checkCollision(otherMass) {
        if (!this.collisionEnabled || !otherMass.collisionEnabled) {
            return false;
        }
        
        const distance = this.getDistanceTo(otherMass);
        const collisionDistance = this.collisionRadius + otherMass.collisionRadius;
        
        return distance <= collisionDistance;
    }

    // Private helper methods

    calculateTotalForce() {
        let totalForce = Vector2D.ZERO;
        
        // Add all applied forces
        for (const [source, force] of this.appliedForces) {
            totalForce = totalForce.add(force);
        }
        
        // Add thrust forces
        totalForce = totalForce.add(this.calculateThrustForce());
        
        // Add drag force (simplified atmospheric drag)
        totalForce = totalForce.add(this.calculateDragForce());
        
        return totalForce;
    }

    calculateThrustForce() {
        let thrustForce = Vector2D.ZERO;
        
        for (const [name, thruster] of this.thrustVectors) {
            if (thruster.active && this.hasFuel()) {
                const actualThrust = thruster.magnitude * thruster.maxMagnitude * this.thrustEfficiency;
                thrustForce = thrustForce.add(thruster.direction.multiply(actualThrust));
            }
        }
        
        return thrustForce;
    }

    calculateDragForce() {
        // Simplified atmospheric drag calculation
        const velocityMagnitude = this.velocity.magnitude();
        if (velocityMagnitude < TOLERANCE.VELOCITY) {
            return Vector2D.ZERO;
        }
        
        // F_drag = 0.5 * ρ * v² * C_d * A
        // Using simplified values for space simulation
        const airDensity = 1.225e-12; // Very low density in space
        const dragMagnitude = 0.5 * airDensity * velocityMagnitude * velocityMagnitude * 
                             this.dragCoefficient * this.crossSectionalArea;
        
        const dragDirection = this.velocity.normalize().multiply(-1); // Opposite to velocity
        return dragDirection.multiply(dragMagnitude);
    }

    updateAngularMotion(dt) {
        // Update angular velocity
        this.angularVelocity += this.angularAcceleration * dt;
        
        // Apply angular velocity limits
        this.angularVelocity = Math.max(-this.maxAngularVelocity, Math.min(this.maxAngularVelocity, this.angularVelocity));
        
        // Update rotation
        this.rotation += this.angularVelocity * dt;
        
        // Normalize rotation to [0, 2π)
        this.rotation = ((this.rotation % (2 * Math.PI)) + (2 * Math.PI)) % (2 * Math.PI);
    }

    updateFuelAndEnergy(dt) {
        if (this.isThrusting) {
            // Calculate total thrust magnitude
            let totalThrust = 0;
            for (const [name, thruster] of this.thrustVectors) {
                if (thruster.active) {
                    totalThrust += thruster.magnitude * thruster.maxMagnitude;
                }
            }
            
            // Consume fuel based on thrust
            const fuelConsumed = (totalThrust / 1000) * this.fuelConsumptionRate * dt;
            this.currentFuel = Math.max(0, this.currentFuel - fuelConsumed);
            
            // Consume energy
            const energyConsumed = this.energyConsumptionRate * dt;
            this.currentEnergy = Math.max(0, this.currentEnergy - energyConsumed);
        }
    }

    updateThrustTracking(dt) {
        if (this.isThrusting) {
            this.totalThrustTime += dt;
            this.lastThrustTime = Date.now();
            
            // Calculate delta-v expended
            const totalThrust = this.calculateThrustForce().magnitude();
            const deltaV = (totalThrust / this.mass) * dt;
            this.totalDeltaV += deltaV;
        }
    }

    updateThrustingState() {
        this.isThrusting = false;
        for (const [name, thruster] of this.thrustVectors) {
            if (thruster.active) {
                this.isThrusting = true;
                break;
            }
        }
    }

    initializeThrusters(thrusterConfigs) {
        // Handle both object and array formats
        if (Array.isArray(thrusterConfigs)) {
            for (const config of thrusterConfigs) {
                this.addThruster(config.name, config.direction, config.maxMagnitude);
            }
        } else if (typeof thrusterConfigs === 'object' && thrusterConfigs !== null) {
            // Handle object format (from world configs)
            for (const [name, config] of Object.entries(thrusterConfigs)) {
                this.addThruster(name, config.direction, config.maxThrust);
            }
        }
    }

    getDefaultSpecificImpulse() {
        const impulseMap = {
            'chemical': 300, // s
            'ion': 3000,
            'nuclear': 1000,
            'electric': 5000
        };
        return impulseMap[this.propulsionType] || 300;
    }

    calculateExhaustVelocity() {
        // v_e = I_sp * g_0
        const g0 = 9.81; // Standard gravity
        return this.specificImpulse * g0;
    }

    hasFuel() {
        return this.currentFuel > 0;
    }

    hasEnergy() {
        return this.currentEnergy > 0;
    }

    limitVelocity(velocity) {
        const magnitude = velocity.magnitude();
        if (magnitude > this.maxVelocity) {
            return velocity.normalize().multiply(this.maxVelocity);
        }
        return velocity;
    }

    limitAcceleration(acceleration) {
        // Simple acceleration limiting to prevent unrealistic values
        const maxAcceleration = this.maxThrust / this.mass;
        const magnitude = acceleration.magnitude();
        if (magnitude > maxAcceleration) {
            return acceleration.normalize().multiply(maxAcceleration);
        }
        return acceleration;
    }

    setRenderingProperties(ctx, lineWidth = 2) {
        // Set color based on fuel level and thrusting state
        const fuelRatio = this.currentFuel / this.fuelCapacity;
        // Use a more visible color scheme - bright blue to red
        let baseColor = `hsl(${240 - (fuelRatio * 120)}, 80%, 60%)`; // Blue to red based on fuel
        
        if (this.isThrusting) {
            ctx.shadowColor = '#ffaa00';
            ctx.shadowBlur = 10;
            baseColor = '#00ffff'; // Bright cyan when thrusting
        }
        
        ctx.fillStyle = baseColor;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = lineWidth;
    }

    drawBody(ctx, position, radius) {
        // Draw main body
        ctx.beginPath();
        ctx.arc(position.x, position.y, radius, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
        
        // Draw direction indicator with minimum line width
        ctx.strokeStyle = '#ffff00';
        const directionLineWidth = Math.max(1, ctx.lineWidth * 1.5); // Scale with current line width
        ctx.lineWidth = directionLineWidth;
        const direction = Vector2D.fromPolar(radius * 1.5, this.rotation);
        ctx.beginPath();
        ctx.moveTo(position.x, position.y);
        ctx.lineTo(position.x + direction.x, position.y + direction.y);
        ctx.stroke();
    }

    drawThrustIndicators(ctx, position, camera) {
        ctx.strokeStyle = '#ff6600';
        
        // Calculate minimum line width for thrust indicators
        let thrustLineWidth = 6;
        if (camera && camera.getZoomLevel) {
            const zoom = camera.getZoomLevel();
            const minScreenLineWidth = 2; // Minimum line width in pixels for thrust
            const minWorldLineWidth = minScreenLineWidth / zoom;
            thrustLineWidth = Math.max(1, minWorldLineWidth);
        }
        ctx.lineWidth = thrustLineWidth;
        
        for (const [name, thruster] of this.thrustVectors) {
            if (thruster.active) {
                // Calculate thrust vector in world coordinates
                const thrustWorld = thruster.direction.multiply(thruster.magnitude * thruster.maxMagnitude * 0.01);
                
                // Convert thrust vector to screen coordinates using camera zoom
                const thrustScreen = thrustWorld.multiply(camera.zoom);
                
                ctx.beginPath();
                ctx.moveTo(position.x, position.y);
                ctx.lineTo(position.x - thrustScreen.x, position.y - thrustScreen.y);
                ctx.stroke();
            }
        }
    }

    drawVelocityVector(ctx, position, camera, world = null) {
        // Find the largest affecting mass by calculating gravitational forces
        const largestAffectingMass = this.findLargestAffectingMass(world);
        
        // Calculate velocity relative to the largest affecting mass
        let relativeVelocity = this.velocity;
        if (largestAffectingMass) {
            // Calculate velocity relative to the largest affecting mass
            relativeVelocity = this.velocity.subtract(largestAffectingMass.velocity);
        }
        
        // Calculate velocity vector in screen coordinates using camera zoom
        const zoom = camera ? camera.zoom : 1;
        // Use a larger scaling factor to make velocity vector visible at all zoom levels
        const scaleFactor = 0.01; // Increased from 0.1 to make it more visible
        const velocityScreen = relativeVelocity.multiply(scaleFactor * (1 / zoom));
        if (velocityScreen.magnitude() > 2) { // Reduced threshold from 5 to 2
            ctx.strokeStyle = '#00ff00';
            
            // Calculate minimum line width for velocity vector
            let velocityLineWidth = 2;
            if (camera && camera.getZoomLevel) {
                const zoomLevel = camera.getZoomLevel();
                const minScreenLineWidth = 1; // Minimum line width in pixels for velocity
                const minWorldLineWidth = minScreenLineWidth / zoomLevel;
                velocityLineWidth = Math.max(0.5, minWorldLineWidth);
            }
            ctx.lineWidth = velocityLineWidth;
            ctx.setLineDash([5* (1 / zoom), 5* (1 / zoom)]);
            
            ctx.beginPath();
            ctx.moveTo(position.x, position.y);
            ctx.lineTo(position.x + velocityScreen.x + 1, position.y + velocityScreen.y);
            ctx.stroke();
            
            ctx.setLineDash([]);
        }
    }

    drawStatusIndicators(ctx, position, radius) {
        // Draw fuel indicator
        const fuelRatio = this.currentFuel / this.fuelCapacity;
        const fuelBarWidth = radius * 2;
        const fuelBarHeight = 4;
        
        ctx.fillStyle = '#333333';
        ctx.fillRect(position.x - fuelBarWidth/2, position.y + radius + 5, 
                    fuelBarWidth, fuelBarHeight);
        
        ctx.fillStyle = fuelRatio > 0.3 ? '#00ff00' : '#ff0000';
        ctx.fillRect(position.x - fuelBarWidth/2, position.y + radius + 5, 
                    fuelBarWidth * fuelRatio, fuelBarHeight);
    }

    shouldShowVelocityVector() {
        // Show velocity vector if velocity is significant
        return this.velocity.magnitude() > 100; // 100 m/s - reduced threshold for better visibility
    }

    /**
     * Find the mass that has the largest gravitational influence on this mass
     * @param {World} world - World reference to access all entities
     * @returns {DynamicMass|StaticTrajectoryMass|null} The largest affecting mass or null if none found
     */
    findLargestAffectingMass(world = null) {
        if (!world || !world.entities) {
            return null;
        }
        
        let largestForce = 0;
        let largestAffectingMass = null;
        
        // Iterate through all entities to find the one with the largest gravitational force
        for (const entity of world.entities.values()) {
            if (entity === this || entity.destroyed || entity.status !== 'active') {
                continue;
            }
            
            // Only consider mass entities
            if (!entity.mass || entity.mass <= 0) {
                continue;
            }
            
            // Calculate gravitational force from this entity
            const distance = this.position.distanceTo(entity.position);
            if (distance > 0) {
                const force = this.calculateGravitationalForce(entity);
                const forceMagnitude = force.magnitude();
                
                if (forceMagnitude > largestForce) {
                    largestForce = forceMagnitude;
                    largestAffectingMass = entity;
                }
            }
        }
        
        return largestAffectingMass;
    }

    /**
     * Set forecast trajectory data for visualization
     * @param {Object} forecastData - Forecast data from ForecastEngine
     * @param {DynamicMass|StaticTrajectoryMass} relativeTo - Mass to show trajectory relative to
     */
    setForecastTrajectory(forecastData, relativeTo = null) {
        this.forecastTrajectory = forecastData;
        this.forecastRelativeTo = relativeTo;
        this.showForecastTrajectory = true;
        
        this.emit('forecast_trajectory_set', { 
            forecastData, 
            relativeTo: relativeTo?.name || 'absolute' 
        });
    }

    /**
     * Clear forecast trajectory visualization
     */
    clearForecastTrajectory() {
        this.forecastTrajectory = null;
        this.forecastRelativeTo = null;
        this.showForecastTrajectory = false;
        
        this.emit('forecast_trajectory_cleared');
    }

    /**
     * Toggle forecast trajectory visualization
     */
    toggleForecastTrajectory() {
        this.showForecastTrajectory = !this.showForecastTrajectory;
        
        this.emit('forecast_trajectory_toggled', { 
            visible: this.showForecastTrajectory 
        });
    }

    /**
     * Draw forecast trajectory relative to the largest gravitational influence
     * @param {CanvasRenderingContext2D} ctx - Canvas rendering context
     * @param {Vector2D} renderPosition - Current render position
     * @param {Camera} camera - Camera for coordinate transformation
     * @param {World} world - World reference
     */
    drawForecastTrajectory(ctx, renderPosition, camera, world) {
        if (!this.forecastTrajectory || !this.forecastTrajectory.positions) {
            return;
        }

        // Determine reference point (largest gravitational influence or specified relative mass)
        let referencePosition = new Vector2D(0, 0);
        let referenceName = 'origin';
        let useFuturePositions = false;
        
        if (this.forecastRelativeTo) {
            referencePosition = this.forecastRelativeTo.position;
            referenceName = this.forecastRelativeTo.name;
        } else if (world) {
            // Find the largest affecting mass if no specific reference is set
            const largestMass = this.findLargestAffectingMass(world);
            if (largestMass) {
                referencePosition = largestMass.position;
                referenceName = largestMass.name;
                
                // Check if we have future positions for this mass in the forecast data
                if (this.forecastTrajectory.masses && this.forecastTrajectory.masses.length > 0) {
                    useFuturePositions = true;
                }
            }
        }
        // Calculate scale factor for trajectory visibility
        const zoom = camera ? camera.zoom : 1;
        
        // Set up trajectory rendering properties
        ctx.save();
        ctx.strokeStyle = '#ff00ff'; // Magenta color for forecast trajectory
        ctx.lineWidth = Math.max(1, 2 / zoom);
        ctx.setLineDash([10 / zoom, 5 / zoom]); // Dashed line pattern
        
        // Draw trajectory points relative to reference
        ctx.beginPath();
        const scaleFactor = 1;
        let firstPoint = true;
        
        for (let i = 0; i < this.forecastTrajectory.positions.length; i++) {
            const positionData = this.forecastTrajectory.positions[i];
            const force = this.forecastTrajectory.forces[i].totalForce
            const mass = this.forecastTrajectory.masses[i].masses[1].position;
            
            // Get the reference position for this time step
            let currentReferencePosition = referencePosition;
            if (useFuturePositions && this.forecastTrajectory.masses && this.forecastTrajectory.masses[i]) {
                // Find the reference mass in the future positions
                const massesAtTime = this.forecastTrajectory.masses[i].masses;
                const referenceMassData = massesAtTime.find(mass => mass.name === referenceName);
                if (referenceMassData) {
                    currentReferencePosition = referenceMassData.position;
                }
            }
            
            // Calculate position relative to reference mass (using future position if available)
            const relativePosition = positionData.position.subtract(currentReferencePosition);
            
            // Convert to screen coordinates
            const screenPosition = {
                x: renderPosition.x + relativePosition.x * scaleFactor - this.position.x,
                y: renderPosition.y + relativePosition.y * scaleFactor - this.position.y
            };
            
            if (firstPoint) {
                ctx.moveTo(screenPosition.x, screenPosition.y);
                firstPoint = false;
            } else {
                ctx.lineTo(screenPosition.x, screenPosition.y);
                /* if (i % 500 === 0) {
                    // Save current state before drawing force vector
                    ctx.save();
                    
                    // Draw force vector
                    ctx.moveTo(screenPosition.x, screenPosition.y);
                    ctx.lineTo(mass.x - camera.position.x, mass.y - camera.position.y);
                    ctx.strokeStyle = '#ff00ff';
                    ctx.lineWidth = Math.max(1, 1 / zoom);
                    ctx.setLineDash([]); // Solid line for force vectors
                    ctx.stroke();
                    
                    // Restore state for trajectory drawing
                    ctx.restore();
                }  */
            }
        }
        
        ctx.stroke();
        
        // Draw forecast endpoint marker
        if (this.forecastTrajectory.positions.length > 0) {
            const lastPositionData = this.forecastTrajectory.positions[this.forecastTrajectory.positions.length - 1];
            
            // Get the reference position for the last time step
            let lastReferencePosition = referencePosition;
            if (useFuturePositions && this.forecastTrajectory.masses && this.forecastTrajectory.masses.length > 0) {
                const lastMassesAtTime = this.forecastTrajectory.masses[this.forecastTrajectory.masses.length - 1].masses;
                const lastReferenceMassData = lastMassesAtTime.find(mass => mass.name === referenceName);
                if (lastReferenceMassData) {
                    lastReferencePosition = lastReferenceMassData.position;
                }
            }
            
            const relativeEndPosition = lastPositionData.position.subtract(lastReferencePosition);
            const screenEndPosition = {
                x: renderPosition.x + relativeEndPosition.x * scaleFactor - this.position.x,
                y: renderPosition.y + relativeEndPosition.y * scaleFactor - this.position.y
            };
            
            // Draw endpoint circle
            ctx.fillStyle = '#ff00ff';
            ctx.beginPath();
            ctx.arc(screenEndPosition.x, screenEndPosition.y, Math.max(3, 6 / zoom), 0, 2 * Math.PI);
            ctx.fill();
            
            // Draw time label at endpoint
            ctx.fillStyle = '#ffffff';
            ctx.font = `${Math.max(10, 12 / zoom)}px Arial`;
            ctx.textAlign = 'left';
            const timeHours = this.forecastTrajectory.timeHorizon / 3600;
            ctx.fillText(`${timeHours.toFixed(1)}h`, screenEndPosition.x + 5, screenEndPosition.y - 5);
        }
        
        // Draw reference indicator
        ctx.fillStyle = '#ffff00';
        ctx.font = `${Math.max(8, 10 / zoom)}px Arial`;
        ctx.textAlign = 'center';
        const referenceText = useFuturePositions ? 
            `Relative to ${referenceName} (future positions)` : 
            `Relative to ${referenceName}`;
        ctx.fillText(referenceText, renderPosition.x, renderPosition.y - 20);
        
        // Draw reference mass future trajectory if available
        if (useFuturePositions && this.forecastTrajectory.masses && this.forecastTrajectory.masses.length > 0) {
            this.drawReferenceMassTrajectory(ctx, renderPosition, camera, referenceName);
        }
        
        ctx.restore();
    }

    /**
     * Draw the future trajectory of the reference mass
     * @param {CanvasRenderingContext2D} ctx - Canvas rendering context
     * @param {Vector2D} renderPosition - Current render position
     * @param {Camera} camera - Camera for coordinate transformation
     * @param {string} referenceName - Name of the reference mass
     */
    drawReferenceMassTrajectory(ctx, renderPosition, camera, referenceName) {
        if (!this.forecastTrajectory.masses || this.forecastTrajectory.masses.length === 0) {
            return;
        }

        const zoom = camera ? camera.zoom : 1;
        
        // Set up trajectory rendering properties for reference mass
        ctx.save();
        ctx.strokeStyle = '#00ff00'; // Green color for reference mass trajectory
        ctx.lineWidth = Math.max(0.5, 1 / zoom);
        ctx.setLineDash([5 / zoom, 3 / zoom]); // Different dash pattern
        
        // Draw reference mass trajectory
        ctx.beginPath();
        let firstPoint = true;
        
        for (let i = 0; i < this.forecastTrajectory.masses.length; i++) {
            const massesAtTime = this.forecastTrajectory.masses[i].masses;
            const referenceMassData = massesAtTime.find(mass => mass.name === referenceName);
            
            if (referenceMassData) {
                // Calculate position relative to current reference position
                const relativePosition = referenceMassData.position.subtract(this.position);
                
                // Convert to screen coordinates
                const screenPosition = {
                    x: renderPosition.x + relativePosition.x - this.position.x,
                    y: renderPosition.y + relativePosition.y - this.position.y
                };
                
                if (firstPoint) {
                    ctx.moveTo(screenPosition.x, screenPosition.y);
                    firstPoint = false;
                } else {
                    ctx.lineTo(screenPosition.x, screenPosition.y);
                }
            }
        }
        
        ctx.stroke();
        ctx.restore();
    }

    drawNameLabel(ctx, position, radius, camera = null) {
        if (!this.name) return;

        // Set up label properties
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        
        // Calculate label font size based on zoom level
        let fontSize = 12;
        if (camera && camera.getZoomLevel) {
            const zoom = camera.getZoomLevel();
            fontSize = Math.max(8, Math.min(16, 12 / zoom));
        }
        
        ctx.font = `${fontSize}px Arial`;
        
        // Calculate minimum label size in world coordinates
        let labelScale = 1;
        if (camera && camera.getZoomLevel) {
            const zoom = camera.getZoomLevel();
            const minScreenLabelSize = 30; // Minimum label size in pixels
            const minWorldLabelSize = minScreenLabelSize / zoom;
            const textMetrics = ctx.measureText(this.name);
            const textWidth = textMetrics.width;
            const textHeight = fontSize; // Approximate text height
            const currentLabelSize = Math.max(textWidth, textHeight);
            
            if (currentLabelSize < minWorldLabelSize) {
                labelScale = minWorldLabelSize / currentLabelSize;
            }
        }
        
        // Apply label scaling if needed
        if (labelScale > 1) {
            ctx.save();
            ctx.translate(position.x, position.y - radius - 20);
            ctx.scale(labelScale, labelScale);
            ctx.fillText(this.name, 0, 0);
            ctx.restore();
        } else {
            // Position label above the object normally
            const labelY = position.y - radius - 20;
            ctx.fillText(this.name, position.x, labelY);
        }
    }

    // Validation methods
    validate() {
        super.validate();
        
        if (typeof this.radius !== 'number' || this.radius <= 0) {
            throw new Error('DynamicMass radius must be a positive number');
        }
        if (typeof this.density !== 'number' || this.density <= 0) {
            throw new Error('DynamicMass density must be a positive number');
        }
        if (typeof this.maxThrust !== 'number' || this.maxThrust <= 0) {
            throw new Error('DynamicMass maxThrust must be a positive number');
        }
        if (typeof this.fuelCapacity !== 'number' || this.fuelCapacity < 0) {
            throw new Error('DynamicMass fuelCapacity must be a non-negative number');
        }
        if (typeof this.currentFuel !== 'number' || this.currentFuel < 0 || this.currentFuel > this.fuelCapacity) {
            throw new Error('DynamicMass currentFuel must be between 0 and fuelCapacity');
        }
        
        return true;
    }

    // Info window content for DynamicMass
    getInfoWindowContent(world = null) {
        const baseContent = super.getInfoWindowContent();
        
        return {
            ...baseContent,
            basicInfo: [
                ...baseContent.basicInfo,
                { label: 'Radius', value: `${this.radius.toExponential(2)} m` },
                { label: 'Density', value: `${this.density.toExponential(2)} kg/m³` },
                { label: 'Rotation', value: `${(this.rotation * 180 / Math.PI).toFixed(1)}°` },
                { label: 'Angular Velocity', value: `${(this.angularVelocity * 180 / Math.PI).toFixed(2)}°/s` }
            ],
            sections: [
                {
                    title: 'Propulsion System',
                    items: [
                        { label: 'Max Thrust', value: `${this.maxThrust.toExponential(2)} N` },
                        { label: 'Thrust Efficiency', value: `${(this.thrustEfficiency * 100).toFixed(1)}%` },
                        { label: 'Propulsion Type', value: this.propulsionType },
                        { label: 'Specific Impulse', value: `${this.specificImpulse.toFixed(0)} s` },
                        { label: 'Exhaust Velocity', value: `${this.exhaustVelocity.toExponential(2)} m/s` }
                    ]
                },
                {
                    title: 'Fuel & Energy',
                    items: [
                        { label: 'Fuel Level', value: `${(this.currentFuel / this.fuelCapacity * 100).toFixed(1)}%` },
                        { label: 'Current Fuel', value: `${this.currentFuel.toExponential(2)} kg` },
                        { label: 'Fuel Capacity', value: `${this.fuelCapacity.toExponential(2)} kg` },
                        { label: 'Energy Level', value: `${(this.currentEnergy / this.energyCapacity * 100).toFixed(1)}%` },
                        { label: 'Current Energy', value: `${this.currentEnergy.toExponential(2)} J` },
                        { label: 'Energy Capacity', value: `${this.energyCapacity.toExponential(2)} J` }
                    ]
                },
                {
                    title: 'Physics',
                    items: [
                        { label: 'Acceleration', value: `${this.acceleration.magnitude().toExponential(2)} m/s²` },
                        { label: 'Max Velocity', value: `${this.maxVelocity.toExponential(2)} m/s` },
                        { label: 'Collision Enabled', value: this.collisionEnabled ? 'Yes' : 'No' },
                        { label: 'Elasticity', value: `${(this.elasticity * 100).toFixed(1)}%` },
                        { label: 'Drag Coefficient', value: this.dragCoefficient.toFixed(3) }
                    ]
                },
                {
                    title: 'Applied Forces',
                    items: this.getAppliedForcesInfo()
                },
                {
                    title: 'Gravitational Influences',
                    items: world ? this.getAffectedMassesInfo(world) : [{ label: 'Gravitational Influences', value: 'No world reference' }]
                },
                {
                    title: 'Thrusters',
                    items: this.getThrusterInfo()
                },
                {
                    title: 'Statistics',
                    items: [
                        { label: 'Is Thrusting', value: this.isThrusting ? 'Yes' : 'No' },
                        { label: 'Total Thrust Time', value: `${this.totalThrustTime.toFixed(1)} s` },
                        { label: 'Total Delta-V', value: `${this.totalDeltaV.toExponential(2)} m/s` },
                        { label: 'Controller Type', value: this.controllerType || 'None' },
                        { label: 'Control Mode', value: this.controlMode }
                    ]
                }
            ]
        };
    }

    getThrusterInfo() {
        const thrusterInfo = [];
        for (const [name, thruster] of this.thrustVectors) {
            thrusterInfo.push({
                label: name,
                value: `${(thruster.magnitude * 100).toFixed(1)}% (${(thruster.magnitude * thruster.maxMagnitude).toExponential(2)} N)`
            });
        }
        return thrusterInfo.length > 0 ? thrusterInfo : [{ label: 'Thrusters', value: 'None' }];
    }

    getAffectedMassesInfo(world) {
        if (!world) return [{ label: 'Affected Masses', value: 'No world reference' }];
        
        const affectedMasses = [];
        const entities = world.getEntities();
        
        for (const entity of entities) {
            if (entity === this || entity.destroyed) continue;
            
            // Calculate gravitational force from this entity
            const distance = this.getDistanceTo(entity);
            if (distance > 0) {
                const force = this.calculateGravitationalForce(entity);
                const forceMagnitude = force.magnitude();
                
                if (forceMagnitude > 1e-10000) { // Only show significant forces
                    affectedMasses.push({
                        label: entity.name,
                        value: `${forceMagnitude.toExponential(2)} N (${distance.toExponential(2)} m)`
                    });
                }
            }
        }
        
        return affectedMasses.length > 0 ? affectedMasses : [{ label: 'Affected Masses', value: 'None detected' }];
    }

    getAppliedForcesInfo() {
        const forcesInfo = [];
        
        // Add all applied forces
        for (const [source, force] of this.appliedForces) {
            const magnitude = force.magnitude();
            forcesInfo.push({
                label: source,
                value: `${magnitude.toExponential(2)} N`
            });
        }
        
        // Add thrust forces
        const thrustForce = this.calculateThrustForce();
        if (thrustForce.magnitude() > 0) {
            forcesInfo.push({
                label: 'Total Thrust',
                value: `${thrustForce.magnitude().toExponential(2)} N`
            });
        }
        
        // Add drag force
        const dragForce = this.calculateDragForce();
        if (dragForce.magnitude() > 0) {
            forcesInfo.push({
                label: 'Drag Force',
                value: `${dragForce.magnitude().toExponential(2)} N`
            });
        }
        
        return forcesInfo.length > 0 ? forcesInfo : [{ label: 'Applied Forces', value: 'None' }];
    }

    // Serialization
    toJSON() {
        return {
            ...super.toJSON(),
            massType: this.massType,
            radius: this.radius,
            density: this.density,
            acceleration: { x: this.acceleration.x, y: this.acceleration.y },
            angularVelocity: this.angularVelocity,
            angularAcceleration: this.angularAcceleration,
            rotation: this.rotation,
            maxThrust: this.maxThrust,
            thrustEfficiency: this.thrustEfficiency,
            fuelCapacity: this.fuelCapacity,
            currentFuel: this.currentFuel,
            fuelConsumptionRate: this.fuelConsumptionRate,
            energyCapacity: this.energyCapacity,
            currentEnergy: this.currentEnergy,
            energyConsumptionRate: this.energyConsumptionRate,
            controllerType: this.controllerType,
            controlMode: this.controlMode,
            propulsionType: this.propulsionType,
            specificImpulse: this.specificImpulse,
            exhaustVelocity: this.exhaustVelocity,
            collisionRadius: this.collisionRadius,
            collisionEnabled: this.collisionEnabled,
            elasticity: this.elasticity,
            maxVelocity: this.maxVelocity,
            maxAngularVelocity: this.maxAngularVelocity,
            dragCoefficient: this.dragCoefficient,
            crossSectionalArea: this.crossSectionalArea,
            isThrusting: this.isThrusting,
            totalThrustTime: this.totalThrustTime,
            totalDeltaV: this.totalDeltaV
        };
    }
}
