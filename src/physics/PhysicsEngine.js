/**
 * PhysicsEngine.js
 * 
 * MISSION: Handles all physics calculations for the simulation.
 * Calculates gravitational forces, updates velocities and positions,
 * and manages the physical interactions between entities.
 */

import { Vector2D } from '../utils/Vector2D.js';
import { DynamicMass } from './DynamicMass.js';
import { StaticTrajectoryMass } from './StaticTrajectoryMass.js';
import { ForecastEngine } from './ForecastEngine.js';
import { PHYSICS, SIMULATION, TOLERANCE, DEBUG } from '../utils/Constants.js';
import { MassType } from '../types/EntityTypes.js';

// Integration method enumeration
export const IntegrationMethod = {
    EULER: 'euler',
    VERLET: 'verlet',
    RK4: 'rk4'
};

// Physics state enumeration
export const PhysicsState = {
    RUNNING: 'running',
    PAUSED: 'paused',
    STOPPED: 'stopped'
};

export class PhysicsEngine {
    constructor(options = {}) {
        // Physics configuration
        this.gravitationalConstant = options.gravitationalConstant || PHYSICS.G;
        this.integrationMethod = options.integrationMethod || SIMULATION.INTEGRATION_METHOD;
        this.timeStep = options.timeStep || SIMULATION.DEFAULT_TIME_STEP;
        this.minTimeStep = options.minTimeStep || SIMULATION.MIN_TIME_STEP;
        this.maxTimeStep = options.maxTimeStep || SIMULATION.MAX_TIME_STEP;
        this.enableGravity = options.enableGravity !== false;
        
        // Adaptive time stepping
        this.adaptiveTimeStep = options.adaptiveTimeStep || false;
        this.maxError = options.maxError || 1e-6;
        this.timeStepMultiplier = options.timeStepMultiplier || 1.1;
        
        // Performance settings
        this.maxPhysicsEntities = options.maxPhysicsEntities || 500;
        
        // Physics state
        this.state = PhysicsState.STOPPED;
        this.currentTime = 0;
        this.totalSteps = 0;
        this.totalTime = 0;
        
        // Entity tracking
        this.dynamicMasses = new Map();
        this.staticMasses = new Map();
        this.allMasses = new Map();
        
        // Statistics and debugging
        this.stats = {
            totalForceCalculations: 0,
            averageTimeStep: 0,
            minTimeStep: Infinity,
            maxTimeStep: 0,
            forceCalculationTime: 0,
            integrationTime: 0
        };
        
        // Debug visualization
        this.debugEnabled = DEBUG.SHOW_PHYSICS_DEBUG || false;
        this.showForceVectors = false;
        this.showTrajectories = false;
        
        // Event system
        this.listeners = new Map();
        
        // Forecast engine
        this.forecastEngine = new ForecastEngine(this, options.forecastOptions || {});
        
        // Initialize
        this.initialize();
    }

    /**
     * Initialize the physics engine
     */
    initialize() {
        console.log('🔬 Physics Engine initialized');
        console.log(`  Integration method: ${this.integrationMethod}`);
        console.log(`  Time step: ${this.timeStep}s`);
        console.log(`  Gravity enabled: ${this.enableGravity}`);
        
        this.state = PhysicsState.STOPPED;
        this.emit('initialized');
    }

    /**
     * Start the physics simulation
     */
    start() {
        if (this.state === PhysicsState.RUNNING) {
            return;
        }
        
        this.state = PhysicsState.RUNNING;
        this.currentTime = 0;
        console.log('▶️ Physics Engine started');
        this.emit('started');
    }

    /**
     * Pause the physics simulation
     */
    pause() {
        if (this.state !== PhysicsState.RUNNING) {
            return;
        }
        
        this.state = PhysicsState.PAUSED;
        console.log('⏸️ Physics Engine paused');
        this.emit('paused');
    }

    /**
     * Stop the physics simulation
     */
    stop() {
        this.state = PhysicsState.STOPPED;
        this.currentTime = 0;
        this.totalSteps = 0;
        this.totalTime = 0;
        console.log('⏹️ Physics Engine stopped');
        this.emit('stopped');
    }

    /**
     * Reset the physics simulation
     */
    reset() {
        this.stop();
        this.dynamicMasses.clear();
        this.staticMasses.clear();
        this.allMasses.clear();
        this.spatialGrid.clear();
        
        // Reset statistics
        this.stats = {
            totalForceCalculations: 0,
            averageTimeStep: 0,
            minTimeStep: Infinity,
            maxTimeStep: 0,
            forceCalculationTime: 0,
            integrationTime: 0
        };
        
        console.log('🔄 Physics Engine reset');
        this.emit('reset');
    }

    /**
     * Add a mass entity to the physics simulation
     * @param {DynamicMass|StaticTrajectoryMass} mass - Mass entity to add
     */
    addMass(mass) {
        if (!mass || !mass.id) {
            throw new Error('Invalid mass entity provided');
        }

        this.allMasses.set(mass.id, mass);
        
        if (mass instanceof DynamicMass || mass.massType === MassType.DYNAMIC) {
            this.dynamicMasses.set(mass.id, mass);
        } else if (mass instanceof StaticTrajectoryMass || mass.massType === MassType.TRAJECTORY) {
            this.staticMasses.set(mass.id, mass);
        }
        
        this.emit('mass_added', { mass });
    }

    /**
     * Remove a mass entity from the physics simulation
     * @param {string} massId - ID of the mass to remove
     */
    removeMass(massId) {
        const mass = this.allMasses.get(massId);
        if (!mass) {
            return;
        }

        this.allMasses.delete(massId);
        this.dynamicMasses.delete(massId);
        this.staticMasses.delete(massId);
        
        this.emit('mass_removed', { mass });
    }

    /**
     * Update the physics simulation by one time step
     * @param {number} dt - Time step in seconds
     */
    update(dt) {
        if (this.state !== PhysicsState.RUNNING || dt <= 0) {
            return;
        }

        const startTime = performance.now();
        
        // Use adaptive time stepping if enabled
        const actualTimeStep = this.adaptiveTimeStep ? this.calculateAdaptiveTimeStep(dt) : dt;
        
        // Update time tracking
        this.currentTime += actualTimeStep;
        this.totalSteps++;
        this.totalTime += actualTimeStep;
        
        // Update statistics
        this.updateStats(actualTimeStep);
        
        // Apply sub-stepping if the time step is too large for stable integration
        if (actualTimeStep > this.maxTimeStep) {
            this.updateWithSubstepping(actualTimeStep);
        } else {
            // Apply all forces to dynamic masses (gravitational, thrust, drag, etc.)
            this.applyAllForces(actualTimeStep);
            
            // Update positions and velocities using numerical integration
            this.updatePositions(actualTimeStep);
        }
        
        // Update total update time
        const updateTime = performance.now() - startTime;
        
        // Emit update event with timing information
        this.emit('updated', { 
            timeStep: actualTimeStep, 
            totalTime: this.totalTime,
            updateTime: updateTime,
            stats: this.getStats()
        });
    }

    /**
     * Update physics with sub-stepping for large time steps
     * @param {number} dt - Total time step in seconds
     */
    updateWithSubstepping(dt) {
        // Calculate number of sub-steps needed
        const numSteps = Math.ceil(dt / this.maxTimeStep);
        const subStep = dt / numSteps;
        
        // Store original time tracking values
        const originalCurrentTime = this.currentTime;
        const originalTotalSteps = this.totalSteps;
        const originalTotalTime = this.totalTime;
        
        // Reset time tracking for sub-steps
        this.currentTime = originalCurrentTime - dt;
        this.totalSteps = originalTotalSteps - 1;
        this.totalTime = originalTotalTime - dt;
        
        // Perform multiple sub-steps
        for (let i = 0; i < numSteps; i++) {
            // Update time tracking for each sub-step
            this.currentTime += subStep;
            this.totalSteps++;
            this.totalTime += subStep;
            
            // Apply all forces to dynamic masses
            this.applyAllForces(subStep);
            
            // Update positions and velocities using numerical integration
            this.updatePositions(subStep);
        }
        
        // Restore correct final time tracking values
        this.currentTime = originalCurrentTime;
        this.totalSteps = originalTotalSteps;
        this.totalTime = originalTotalTime;
    }

    /**
     * Apply all forces to dynamic masses (gravitational, thrust, drag, etc.)
     * @param {number} dt - Time step in seconds
     */
    applyAllForces(dt) {
        const startTime = performance.now();
        
        for (const [id, dynamicMass] of this.dynamicMasses) {
            if (dynamicMass.destroyed || dynamicMass.status !== 'active') {
                continue;
            }
            
            // Clear previous forces
            dynamicMass.appliedForces.clear();
            
            // Apply gravitational forces if enabled
            if (this.enableGravity) {
                let totalGravitationalForce = Vector2D.ZERO;
                
                // Calculate gravitational forces from all other masses
                for (const [otherId, otherMass] of this.allMasses) {
                    if (id === otherId || otherMass.destroyed || otherMass.status !== 'active') {
                        continue;
                    }
                    
                    const gravitationalForce = this.calculateGravitationalForceAtTime(dynamicMass, otherMass, this.currentTime);
                    totalGravitationalForce = totalGravitationalForce.add(gravitationalForce);
                    this.stats.totalForceCalculations++;
                }
                
                // Apply the total gravitational force
                dynamicMass.applyForce(totalGravitationalForce, 'gravity');
            }
            
            // Apply thrust forces (handled by DynamicMass.calculateThrustForce)
            const thrustForce = dynamicMass.calculateThrustForce();
            if (thrustForce.magnitude() > 0) {
                dynamicMass.applyForce(thrustForce, 'thrust');
            }
            
            // Apply drag forces (handled by DynamicMass.calculateDragForce)
            const dragForce = dynamicMass.calculateDragForce();
            if (dragForce.magnitude() > 0) {
                dynamicMass.applyForce(dragForce, 'drag');
            }
        }
        
        this.stats.forceCalculationTime += performance.now() - startTime;
    }

    /**
     * Apply gravitational forces to all dynamic masses
     * @param {number} dt - Time step in seconds
     */
    applyGravitationalForces(dt) {
        const startTime = performance.now();
        
        for (const [id, dynamicMass] of this.dynamicMasses) {
            if (dynamicMass.destroyed || dynamicMass.status !== 'active') {
                continue;
            }
            
            let totalGravitationalForce = Vector2D.ZERO;
            
            // Calculate gravitational forces from all other masses
            for (const [otherId, otherMass] of this.allMasses) {
                if (id === otherId || otherMass.destroyed || otherMass.status !== 'active') {
                    continue;
                }
                
                const gravitationalForce = this.calculateGravitationalForceAtTime(dynamicMass, otherMass, this.currentTime);
                totalGravitationalForce = totalGravitationalForce.add(gravitationalForce);
                this.stats.totalForceCalculations++;
            }
            
            // Apply the total gravitational force
            dynamicMass.applyForce(totalGravitationalForce, 'gravity');
        }
        
        this.stats.forceCalculationTime += performance.now() - startTime;
    }

    /**
     * Calculate gravitational force between two masses at a specific time
     * @param {DynamicMass} mass1 - First mass
     * @param {DynamicMass|StaticTrajectoryMass} mass2 - Second mass
     * @param {number} time - Time at which to calculate the force
     * @returns {Vector2D} Gravitational force vector
     */
    calculateGravitationalForceAtTime(mass1, mass2, time) {
        // Get positions at the specified time
        let mass1Position = mass1.position;
        let mass2Position;
        
        if (mass2 instanceof StaticTrajectoryMass) {
            // Use future position for StaticTrajectoryMass
            mass2Position = mass2.getPositionAtTime(time - this.currentTime, this.currentTime);
        } else {
            // Use current position for DynamicMass
            mass2Position = mass2.position;
        }
        
        const distance = mass1Position.distanceTo(mass2Position);
        
        // Avoid division by zero and extremely close masses
        if (distance < TOLERANCE.POSITION) {
            return Vector2D.ZERO;
        }
        
        // Calculate gravitational force magnitude: F = G * m1 * m2 / r²
        const forceMagnitude = this.gravitationalConstant * mass1.mass * mass2.mass / (distance * distance);
        
        // Calculate force direction (toward other mass)
        const direction = mass1Position.directionTo(mass2Position);
        
        return direction.multiply(forceMagnitude);
    }

    /**
     * Calculate gravitational force between two masses (backward compatibility)
     * @param {DynamicMass} mass1 - First mass
     * @param {DynamicMass|StaticTrajectoryMass} mass2 - Second mass
     * @returns {Vector2D} Gravitational force vector
     */
    calculateGravitationalForce(mass1, mass2) {
        // Use time-aware calculation for consistency with forecasting
        return this.calculateGravitationalForceAtTime(mass1, mass2, this.currentTime);
    }

    /**
     * Update positions and velocities of all dynamic masses using numerical integration
     * @param {number} dt - Time step in seconds
     */
    updatePositions(dt) {
        const startTime = performance.now();
        
        // Store previous states for integration methods that need them
        const previousStates = new Map();
        
        for (const [id, mass] of this.dynamicMasses) {
            if (mass.destroyed || mass.status !== 'active') {
                continue;
            }
            
            // Store previous state for integration methods
            previousStates.set(id, {
                position: mass.position.clone(),
                velocity: mass.velocity.clone(),
                acceleration: mass.acceleration.clone()
            });
        }
        
        // Apply integration method
        switch (this.integrationMethod.toLowerCase()) {
            case IntegrationMethod.EULER:
                this.eulerIntegration(dt);
                break;
            case IntegrationMethod.VERLET:
                this.verletIntegration(dt, previousStates);
                break;
            case IntegrationMethod.RK4:
                this.rungeKutta4Integration(dt);
                break;
            default:
                console.warn(`Unknown integration method: ${this.integrationMethod}. Using Euler.`);
                this.eulerIntegration(dt);
        }
        
        this.stats.integrationTime += performance.now() - startTime;
    }

    /**
     * Euler integration method (first-order)
     * Simple but less accurate for large time steps
     * @param {number} dt - Time step in seconds
     */
    eulerIntegration(dt) {
        for (const [id, mass] of this.dynamicMasses) {
            if (mass.destroyed || mass.status !== 'active') {
                continue;
            }
            
            // Calculate acceleration from forces
            const totalForce = mass.calculateTotalForce();
            mass.acceleration = totalForce.divide(mass.mass);
            
            // Update velocity: v = v + a * dt
            mass.velocity = mass.velocity.add(mass.acceleration.multiply(dt));
            
            // Update position: x = x + v * dt
            mass.position = mass.position.add(mass.velocity.multiply(dt));
            
            // Apply velocity limits
            mass.velocity = mass.limitVelocity(mass.velocity);
        }
    }

    /**
     * Verlet integration method (second-order)
     * Better energy conservation than Euler
     * @param {number} dt - Time step in seconds
     * @param {Map} previousStates - Previous states of masses
     */
    verletIntegration(dt, previousStates) {
        for (const [id, mass] of this.dynamicMasses) {
            if (mass.destroyed || mass.status !== 'active') {
                continue;
            }
            
            const prevState = previousStates.get(id);
            if (!prevState) continue;
            
            // Calculate acceleration from forces
            const totalForce = mass.calculateTotalForce();
            const acceleration = totalForce.divide(mass.mass);
            
            // Verlet integration: x(t+dt) = 2*x(t) - x(t-dt) + a(t)*dt²
            const newPosition = mass.position.multiply(2)
                .subtract(prevState.position)
                .add(acceleration.multiply(dt * dt));
            
            // Update velocity: v = (x(t+dt) - x(t-dt)) / (2*dt)
            const newVelocity = newPosition.subtract(prevState.position).divide(2 * dt);
            
            // Update mass state
            mass.position = newPosition;
            mass.velocity = mass.limitVelocity(newVelocity);
            mass.acceleration = acceleration;
        }
    }

    /**
     * Runge-Kutta 4th order integration method (fourth-order)
     * Most accurate but computationally expensive
     * @param {number} dt - Time step in seconds
     */
    rungeKutta4Integration(dt) {
        for (const [id, mass] of this.dynamicMasses) {
            if (mass.destroyed || mass.status !== 'active') {
                continue;
            }
            
            // Store initial state
            const x0 = mass.position.clone();
            const v0 = mass.velocity.clone();
            
            // Calculate k1 values
            const totalForce1 = mass.calculateTotalForce();
            const a1 = totalForce1.divide(mass.mass);
            const k1v = a1.multiply(dt);
            const k1x = v0.multiply(dt);
            
            // Calculate k2 values (at midpoint with k1)
            const tempPosition = x0.add(k1x.multiply(0.5));
            const tempVelocity = v0.add(k1v.multiply(0.5));
            
            // Temporarily set mass state for force calculation
            const originalPosition = mass.position;
            const originalVelocity = mass.velocity;
            mass.position = tempPosition;
            mass.velocity = tempVelocity;
            
            const totalForce2 = mass.calculateTotalForce();
            const a2 = totalForce2.divide(mass.mass);
            const k2v = a2.multiply(dt);
            const k2x = tempVelocity.multiply(dt);
            
            // Calculate k3 values (at midpoint with k2)
            const tempPosition2 = x0.add(k2x.multiply(0.5));
            const tempVelocity2 = v0.add(k2v.multiply(0.5));
            
            mass.position = tempPosition2;
            mass.velocity = tempVelocity2;
            
            const totalForce3 = mass.calculateTotalForce();
            const a3 = totalForce3.divide(mass.mass);
            const k3v = a3.multiply(dt);
            const k3x = tempVelocity2.multiply(dt);
            
            // Calculate k4 values (at endpoint with k3)
            const tempPosition3 = x0.add(k3x);
            const tempVelocity3 = v0.add(k3v);
            
            mass.position = tempPosition3;
            mass.velocity = tempVelocity3;
            
            const totalForce4 = mass.calculateTotalForce();
            const a4 = totalForce4.divide(mass.mass);
            const k4v = a4.multiply(dt);
            const k4x = tempVelocity3.multiply(dt);
            
            // Restore original state
            mass.position = originalPosition;
            mass.velocity = originalVelocity;
            
            // Calculate final values using RK4 formula
            const deltaV = k1v.add(k2v.multiply(2))
                .add(k3v.multiply(2))
                .add(k4v)
                .multiply(1/6);
            
            const deltaX = k1x.add(k2x.multiply(2))
                .add(k3x.multiply(2))
                .add(k4x)
                .multiply(1/6);
            
            // Update mass state
            mass.velocity = mass.limitVelocity(v0.add(deltaV));
            mass.position = x0.add(deltaX);
            mass.acceleration = a4; // Use final acceleration
        }
    }

    /**
     * Calculate adaptive time step based on system stability
     * @param {number} requestedDt - Requested time step
     * @returns {number} Actual time step to use
     */
    calculateAdaptiveTimeStep(requestedDt) {
        // Simple adaptive time stepping based on maximum velocity
        let maxVelocity = 0;
        
        for (const [id, mass] of this.dynamicMasses) {
            if (mass.destroyed || mass.status !== 'active') {
                continue;
            }
            
            const velocity = mass.velocity.magnitude();
            if (velocity > maxVelocity) {
                maxVelocity = velocity;
            }
        }
        
        // Adjust time step based on maximum velocity
        let adaptiveDt = requestedDt;
        
        if (maxVelocity > 1000) { // 1 km/s
            adaptiveDt *= 0.8;
        } else if (maxVelocity < 100) { // 100 m/s
            adaptiveDt *= 1.2;
        }
        
        // Clamp to valid range
        adaptiveDt = Math.max(this.minTimeStep, Math.min(this.maxTimeStep, adaptiveDt));
        
        return adaptiveDt;
    }

    /**
     * Update physics statistics
     * @param {number} timeStep - Current time step
     */
    updateStats(timeStep) {
        this.stats.minTimeStep = Math.min(this.stats.minTimeStep, timeStep);
        this.stats.maxTimeStep = Math.max(this.stats.maxTimeStep, timeStep);
        this.stats.averageTimeStep = (this.stats.averageTimeStep * (this.totalSteps - 1) + timeStep) / this.totalSteps;
    }

    /**
     * Get current physics statistics
     * @returns {Object} Statistics object
     */
    getStats() {
        return {
            ...this.stats,
            currentTime: this.currentTime,
            totalSteps: this.totalSteps,
            totalTime: this.totalTime,
            dynamicMasses: this.dynamicMasses.size,
            staticMasses: this.staticMasses.size,
            totalMasses: this.allMasses.size
        };
    }

    /**
     * Set debug visualization options
     * @param {Object} options - Debug options
     */
    setDebugOptions(options) {
        this.debugEnabled = options.debugEnabled !== false;
        this.showForceVectors = options.showForceVectors || false;
        this.showTrajectories = options.showTrajectories || false;
    }

    /**
     * Render debug visualization
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {Camera} camera - Camera for coordinate transformation
     */
    renderDebug(ctx, camera) {
        if (!this.debugEnabled) return;

        ctx.save();
        
        // Render force vectors
        if (this.showForceVectors) {
            this.renderForceVectors(ctx, camera);
        }
        
        // Render trajectories
        if (this.showTrajectories) {
            this.renderTrajectories(ctx, camera);
        }
        
        ctx.restore();
    }

    /**
     * Render force vectors for debugging
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {Camera} camera - Camera for coordinate transformation
     */
    renderForceVectors(ctx, camera) {
        ctx.strokeStyle = '#ff0000';
        ctx.lineWidth = 2;
        
        for (const [id, mass] of this.dynamicMasses) {
            if (mass.destroyed || mass.status !== 'active') continue;
            
            const gravityForce = mass.appliedForces.get('gravity');
            if (gravityForce && gravityForce.magnitude() > 0) {
                const screenPos = camera.worldToScreen(mass.position);
                const forceScale = 1e-10; // Scale down for visibility
                const forceScreen = gravityForce.multiply(forceScale * camera.zoom);
                
                ctx.beginPath();
                ctx.moveTo(screenPos.x, screenPos.y);
                ctx.lineTo(screenPos.x + forceScreen.x, screenPos.y + forceScreen.y);
                ctx.stroke();
            }
        }
    }


    /**
     * Render trajectories for debugging
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {Camera} camera - Camera for coordinate transformation
     */
    renderTrajectories(ctx, camera) {
        ctx.strokeStyle = '#00ff00';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        
        for (const [id, mass] of this.dynamicMasses) {
            if (mass.destroyed || mass.status !== 'active') continue;
            
            // Simple trajectory visualization - draw velocity vector
            const screenPos = camera.worldToScreen(mass.position);
            const velocityScale = 0.1;
            const velocityScreen = mass.velocity.multiply(velocityScale * camera.zoom);
            
            ctx.beginPath();
            ctx.moveTo(screenPos.x, screenPos.y);
            ctx.lineTo(screenPos.x + velocityScreen.x, screenPos.y + velocityScreen.y);
            ctx.stroke();
        }
        
        ctx.setLineDash([]);
    }

    /**
     * Event system methods
     */
    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(callback);
    }

    off(event, callback) {
        if (!this.listeners.has(event)) return;
        
        const callbacks = this.listeners.get(event);
        const index = callbacks.indexOf(callback);
        if (index > -1) {
            callbacks.splice(index, 1);
        }
    }

    emit(event, data = {}) {
        if (!this.listeners.has(event)) return;
        
        const callbacks = this.listeners.get(event);
        for (const callback of callbacks) {
            try {
                callback(data);
            } catch (error) {
                console.error(`Error in physics engine event handler for ${event}:`, error);
            }
        }
    }

    /**
     * Generate forecast for a dynamic mass
     * @param {DynamicMass} targetMass - The mass to forecast
     * @param {Object} options - Forecast options
     * @returns {Object} Forecast data
     */
    generateForecast(targetMass, options = {}) {
        return this.forecastEngine.generateForecast(targetMass, options);
    }

    /**
     * Get forecast summary for a mass
     * @param {DynamicMass} targetMass - Target mass
     * @param {Object} options - Forecast options
     * @returns {Object} Forecast summary
     */
    getForecastSummary(targetMass, options = {}) {
        return this.forecastEngine.getForecastSummary(targetMass, options);
    }

    /**
     * Clear forecast cache
     */
    clearForecastCache() {
        this.forecastEngine.clearCache();
    }

    /**
     * Get forecast engine
     * @returns {ForecastEngine} The forecast engine
     */
    getForecastEngine() {
        return this.forecastEngine;
    }

    /**
     * Compare force calculations between main physics and forecast engines
     * @param {DynamicMass} targetMass - Mass to compare forces for
     * @param {number} futureTime - Time in the future to compare
     * @returns {Object} Comparison results
     */
    compareForceCalculations(targetMass, futureTime = 0) {
        // Calculate total gravitational force using main physics engine
        let mainPhysicsForce = Vector2D.ZERO;
        for (const [otherId, otherMass] of this.allMasses) {
            if (targetMass.id === otherId || otherMass.destroyed || otherMass.status !== 'active') {
                continue;
            }
            const force = this.calculateGravitationalForceAtTime(targetMass, otherMass, this.currentTime + futureTime);
            mainPhysicsForce = mainPhysicsForce.add(force);
        }
        
        // Get forecast engine force calculation
        const forecast = this.forecastEngine.generateForecast(targetMass, {
            timeHorizon: futureTime,
            stepCount: 1,
            includeForces: true,
            useCache: false
        });
        
        const forecastForce = forecast.forces && forecast.forces.length > 0 ? 
            forecast.forces[0].totalForce : Vector2D.ZERO;
        
        const forceDifference = mainPhysicsForce.subtract(forecastForce);
        const relativeError = forecastForce.magnitude() > 0 ? 
            forceDifference.magnitude() / forecastForce.magnitude() : 0;
        
        return {
            mainPhysicsForce: mainPhysicsForce,
            forecastForce: forecastForce,
            forceDifference: forceDifference,
            relativeError: relativeError,
            time: this.currentTime + futureTime,
            targetMassId: targetMass.id
        };
    }

    /**
     * Cleanup and destroy the physics engine
     */
    destroy() {
        this.stop();
        this.reset();
        this.listeners.clear();
        if (this.forecastEngine) {
            this.forecastEngine.destroy();
        }
        console.log('🗑️ Physics Engine destroyed');
    }
}
