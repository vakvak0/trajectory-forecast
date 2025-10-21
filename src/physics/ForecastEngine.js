/**
 * ForecastEngine.js
 * 
 * MISSION: Provides trajectory forecasting capabilities for dynamic masses.
 * Calculates future positions and gravitational forces for planning and analysis.
 * 
 * REQUIREMENTS:
 * - Calculate future positions of dynamic masses using physics simulation
 * - Predict gravitational forces from all masses at future time points
 * - Support configurable forecast parameters (time horizon, step count)
 * - Provide accurate trajectory predictions using same physics as main simulation
 * - Handle multiple masses and their interactions
 * - Support different integration methods for consistency
 * - Provide detailed force analysis for each time point
 * - Handle edge cases (collisions, extreme velocities)
 * - Optimize performance for real-time forecasting
 */

import { Vector2D } from '../utils/Vector2D.js';
import { DynamicMass } from './DynamicMass.js';
import { StaticTrajectoryMass } from './StaticTrajectoryMass.js';
import { PhysicsEngine, IntegrationMethod } from './PhysicsEngine.js';
import { PHYSICS, TOLERANCE } from '../utils/Constants.js';

export class ForecastEngine {
    constructor(physicsEngine, options = {}) {
        this.physicsEngine = physicsEngine;
        
        // Forecast configuration
        this.defaultTimeHorizon = options.defaultTimeHorizon || 86400; // 1 day in seconds
        this.defaultStepCount = options.defaultStepCount || 5000;
        this.maxTimeHorizon = options.maxTimeHorizon || 86400 * 7; // 1 week max
        this.maxStepCount = options.maxStepCount || 10000;
        
        // Forecast state
        this.activeForecasts = new Map(); // massId -> forecast data
        this.forecastCache = new Map(); // cache for repeated forecasts
        
        // Performance settings
        this.cacheTimeout = options.cacheTimeout || 5000; // 5 seconds
        this.maxConcurrentForecasts = options.maxConcurrentForecasts || 10;
        
        console.log('🔮 Forecast Engine initialized');
    }

    /**
     * Generate a forecast for a dynamic mass
     * @param {DynamicMass} targetMass - The mass to forecast
     * @param {Object} options - Forecast options
     * @param {number} options.timeHorizon - Time horizon in seconds (default: 1 day)
     * @param {number} options.stepCount - Number of forecast points (default: 100)
     * @param {boolean} options.includeForces - Include force analysis (default: true)
     * @param {boolean} options.useCache - Use cached results if available (default: true)
     * @returns {Object} Forecast data
     */
    generateForecast(targetMass, options = {}) {
        if (!targetMass || !(targetMass instanceof DynamicMass)) {
            throw new Error('Target mass must be a DynamicMass instance');
        }

        const forecastOptions = {
            timeHorizon: Math.min(options.timeHorizon || this.defaultTimeHorizon, this.maxTimeHorizon),
            stepCount: Math.min(options.stepCount || this.defaultStepCount, this.maxStepCount),
            includeForces: options.includeForces !== false,
            useCache: options.useCache !== false
        };

        // Check cache first
        if (forecastOptions.useCache) {
            const cacheKey = this.generateCacheKey(targetMass, forecastOptions);
            const cached = this.forecastCache.get(cacheKey);
            if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
                return cached.data;
            }
        }

        // Generate new forecast
        const forecast = this.calculateForecast(targetMass, forecastOptions);
        
        // Cache the result
        if (forecastOptions.useCache) {
            const cacheKey = this.generateCacheKey(targetMass, forecastOptions);
            this.forecastCache.set(cacheKey, {
                data: forecast,
                timestamp: Date.now()
            });
        }

        return forecast;
    }

    /**
     * Calculate the actual forecast using physics simulation
     * @param {DynamicMass} targetMass - The mass to forecast
     * @param {Object} options - Forecast options
     * @returns {Object} Forecast data
     */
    calculateForecast(targetMass, options) {
        const startTime = performance.now();
        
        // Create snapshot of current world state
        const worldSnapshot = this.createWorldSnapshot();
        
        // Create forecast-specific physics engine
        const forecastPhysics = this.createForecastPhysicsEngine();
        
        // Add all masses to forecast physics engine
        for (const [id, mass] of worldSnapshot.masses) {
            // Set the base simulation time for StaticTrajectoryMass objects
            if (mass instanceof StaticTrajectoryMass) {
                mass.setBaseSimulationTime(this.physicsEngine.currentTime);
            }
            forecastPhysics.addMass(mass);
        }

        const forecast = {
            targetMassId: targetMass.id,
            targetMassName: targetMass.name,
            timeHorizon: options.timeHorizon,
            stepCount: options.stepCount,
            timeStep: options.timeHorizon / options.stepCount,
            generatedAt: Date.now(),
            generatedAtSimulationTime: this.physicsEngine.currentTime,
            positions: [],
            velocities: [],
            forces: options.includeForces ? [] : null,
            masses: options.includeForces ? [] : null,
            calculationTime: 0,
            metadata: {
                integrationMethod: forecastPhysics.integrationMethod,
                gravitationalConstant: forecastPhysics.gravitationalConstant,
                totalMasses: worldSnapshot.masses.size
            }
        };

        // Run forecast simulation
        forecastPhysics.start();
        
        for (let step = 0; step < options.stepCount; step++) {
            const currentTime = step * forecast.timeStep;
            const timeStep = forecast.timeStep;
            
            // Store current state
            const targetMassState = this.getMassState(targetMass, forecastPhysics);
            forecast.positions.push({
                time: currentTime,
                position: targetMassState.position.clone(),
                velocity: targetMassState.velocity.clone(),
                acceleration: targetMassState.acceleration.clone()
            });
            
            forecast.velocities.push(targetMassState.velocity.clone());
            
            // Calculate forces if requested
            if (options.includeForces) {
                const forces = this.calculateForcesAtTime(targetMass, forecastPhysics, currentTime);
                forecast.forces.push({
                    time: currentTime,
                    totalForce: forces.totalForce.clone(),
                    gravitationalForces: forces.gravitationalForces,
                    otherForces: forces.otherForces
                });
                
                // Store positions of all other masses at the current forecast time
                const massesAtTime = [];
                for (const [id, mass] of forecastPhysics.allMasses) {
                    if (id !== targetMass.id) {
                        // Get position at current forecast time
                        let massPosition;
                        if (mass instanceof StaticTrajectoryMass) {
                            // Use global simulation time for StaticTrajectoryMass
                            const globalSimulationTime = this.physicsEngine.currentTime;
                            massPosition = mass.getPositionAtTime(currentTime, globalSimulationTime);
                            
                        } else {
                            massPosition = mass.position;
                        }
                        
                        massesAtTime.push({
                            id: mass.id,
                            name: mass.name,
                            position: massPosition.clone(),
                            mass: mass.mass,
                            isStaticTrajectory: mass instanceof StaticTrajectoryMass
                        });
                    }
                }
                forecast.masses.push({
                    time: currentTime,
                    masses: massesAtTime
                });
            }
            
            // Advance physics simulation
            forecastPhysics.update(timeStep);
        }
        
        forecastPhysics.stop();
        forecast.calculationTime = performance.now() - startTime;
        
        console.log('forecast', forecast);
        return forecast;
    }

    /**
     * Create a snapshot of the current world state for forecasting
     * @returns {Object} World snapshot
     */
    createWorldSnapshot() {
        const snapshot = {
            masses: new Map(),
            currentTime: this.physicsEngine.currentTime
        };

        // Clone all masses with their current state
        for (const [id, mass] of this.physicsEngine.allMasses) {
            if (mass.destroyed || mass.status !== 'active') {
                continue;
            }

            const massSnapshot = this.cloneMassForForecast(mass);
            snapshot.masses.set(id, massSnapshot);
        }

        return snapshot;
    }

    /**
     * Clone a mass for forecast simulation
     * @param {DynamicMass|StaticTrajectoryMass} originalMass - Original mass
     * @returns {DynamicMass|StaticTrajectoryMass} Cloned mass
     */
    cloneMassForForecast(originalMass) {
        if (originalMass instanceof DynamicMass) {
            return new DynamicMass({
                id: originalMass.id,
                name: originalMass.name,
                mass: originalMass.mass,
                position: originalMass.position.clone(),
                velocity: originalMass.velocity.clone(),
                acceleration: originalMass.acceleration.clone(),
                radius: originalMass.radius,
                density: originalMass.density,
                maxThrust: originalMass.maxThrust,
                thrustEfficiency: originalMass.thrustEfficiency,
                fuelCapacity: originalMass.fuelCapacity,
                currentFuel: originalMass.currentFuel,
                fuelConsumptionRate: originalMass.fuelConsumptionRate,
                energyCapacity: originalMass.energyCapacity,
                currentEnergy: originalMass.currentEnergy,
                energyConsumptionRate: originalMass.energyConsumptionRate,
                propulsionType: originalMass.propulsionType,
                specificImpulse: originalMass.specificImpulse,
                exhaustVelocity: originalMass.exhaustVelocity,
                collisionRadius: originalMass.collisionRadius,
                collisionEnabled: originalMass.collisionEnabled,
                elasticity: originalMass.elasticity,
                maxVelocity: originalMass.maxVelocity,
                maxAngularVelocity: originalMass.maxAngularVelocity,
                dragCoefficient: originalMass.dragCoefficient,
                crossSectionalArea: originalMass.crossSectionalArea,
                angularVelocity: originalMass.angularVelocity,
                angularAcceleration: originalMass.angularAcceleration,
                rotation: originalMass.rotation
            });
        } else if (originalMass instanceof StaticTrajectoryMass) {
            return new StaticTrajectoryMass({
                id: originalMass.id,
                name: originalMass.name,
                mass: originalMass.mass,
                position: originalMass.position.clone(),
                velocity: originalMass.velocity.clone(),
                radius: originalMass.radius,
                density: originalMass.density,
                trajectoryType: originalMass.trajectoryType,
                center: originalMass.center.clone(),
                orbitRadius: originalMass.orbitRadius,
                period: originalMass.period,
                eccentricity: originalMass.eccentricity,
                phase: originalMass.phase,
                direction: originalMass.direction,
                dynamicCenter: originalMass.dynamicCenter,
                centerEntity: originalMass.centerEntity,
                customTrajectory: originalMass.customTrajectory,
                currentTime: originalMass.currentTime,
                color: originalMass.color
            });
        }
        
        throw new Error('Unknown mass type for cloning');
    }

    /**
     * Create a physics engine for forecast calculations
     * @returns {PhysicsEngine} Forecast physics engine
     */
    createForecastPhysicsEngine() {
        return new PhysicsEngine({
            gravitationalConstant: this.physicsEngine.gravitationalConstant,
            integrationMethod: this.physicsEngine.integrationMethod,
            timeStep: this.physicsEngine.timeStep,
            minTimeStep: this.physicsEngine.minTimeStep,
            maxTimeStep: this.physicsEngine.maxTimeStep,
            enableCollisionDetection: false, // Disable collisions for forecasting
            enableGravity: this.physicsEngine.enableGravity,
            adaptiveTimeStep: false // Use fixed time steps for consistent forecasting
        });
    }

    /**
     * Get current state of a mass in the forecast physics engine
     * @param {DynamicMass} targetMass - Target mass
     * @param {PhysicsEngine} forecastPhysics - Forecast physics engine
     * @returns {Object} Mass state
     */
    getMassState(targetMass, forecastPhysics) {
        const mass = forecastPhysics.allMasses.get(targetMass.id);
        if (!mass) {
            throw new Error('Target mass not found in forecast simulation');
        }

        return {
            position: mass.position.clone(),
            velocity: mass.velocity.clone(),
            acceleration: mass.acceleration.clone()
        };
    }

    /**
     * Calculate forces acting on target mass at current time
     * @param {DynamicMass} targetMass - Target mass
     * @param {PhysicsEngine} forecastPhysics - Forecast physics engine
     * @param {number} currentTime - Current time in the forecast simulation
     * @returns {Object} Force analysis
     */
    calculateForcesAtTime(targetMass, forecastPhysics, currentTime = 0) {
        const mass = forecastPhysics.allMasses.get(targetMass.id);
        if (!mass) {
            throw new Error('Target mass not found in forecast simulation');
        }

        const forces = {
            totalForce: Vector2D.ZERO,
            gravitationalForces: [],
            otherForces: []
        };

        // Calculate gravitational forces from all other masses
        for (const [otherId, otherMass] of forecastPhysics.allMasses) {
            if (otherId === targetMass.id) {
                continue;
            }

            // Get the position of the other mass at the current forecast time
            let otherMassPosition;
            if (otherMass instanceof StaticTrajectoryMass) {
                // Use future position for StaticTrajectoryMass with global simulation time
                const globalSimulationTime = this.physicsEngine.currentTime;
                otherMassPosition = otherMass.getPositionAtTime(currentTime, globalSimulationTime);
            } else {
                // Use current position for DynamicMass
                otherMassPosition = otherMass.position;
            }

            const distance = mass.position.distanceTo(otherMassPosition);
            if (distance < TOLERANCE.POSITION) {
                continue;
            }

            // Calculate gravitational force using the future position
            const gravitationalForce = this.calculateGravitationalForceAtPosition(
                mass, otherMass, otherMassPosition
            );
            const forceMagnitude = gravitationalForce.magnitude();

            if (forceMagnitude > 1e-10000) { // Only include significant forces
                forces.gravitationalForces.push({
                    fromMassId: otherId,
                    fromMassName: otherMass.name,
                    force: gravitationalForce.clone(),
                    magnitude: forceMagnitude,
                    distance: distance,
                    isStaticTrajectory: otherMass instanceof StaticTrajectoryMass
                });
            }

            forces.totalForce = forces.totalForce.add(gravitationalForce);
        }

        // Calculate other forces (thrust, drag, etc.)
        const thrustForce = mass.calculateThrustForce();
        if (thrustForce.magnitude() > 0) {
            forces.otherForces.push({
                type: 'thrust',
                force: thrustForce.clone(),
                magnitude: thrustForce.magnitude()
            });
            forces.totalForce = forces.totalForce.add(thrustForce);
        }

        const dragForce = mass.calculateDragForce();
        if (dragForce.magnitude() > 0) {
            forces.otherForces.push({
                type: 'drag',
                force: dragForce.clone(),
                magnitude: dragForce.magnitude()
            });
            forces.totalForce = forces.totalForce.add(dragForce);
        }

        return forces;
    }

    /**
     * Calculate gravitational force between two masses at specific positions
     * @param {DynamicMass} mass1 - First mass
     * @param {DynamicMass|StaticTrajectoryMass} mass2 - Second mass
     * @param {Vector2D} mass2Position - Position of second mass
     * @returns {Vector2D} Gravitational force vector
     */
    calculateGravitationalForceAtPosition(mass1, mass2, mass2Position) {
        const distance = mass1.position.distanceTo(mass2Position);
        
        // Avoid division by zero and extremely close masses
        if (distance < TOLERANCE.POSITION) {
            return Vector2D.ZERO;
        }
        
        // Calculate gravitational force magnitude: F = G * m1 * m2 / r²
        const forceMagnitude = this.physicsEngine.gravitationalConstant * mass1.mass * mass2.mass / (distance * distance);
        
        // Calculate force direction (toward other mass)
        const direction = mass1.position.directionTo(mass2Position);
        
        return direction.multiply(forceMagnitude);
    }

    /**
     * Generate cache key for forecast
     * @param {DynamicMass} targetMass - Target mass
     * @param {Object} options - Forecast options
     * @returns {string} Cache key
     */
    generateCacheKey(targetMass, options) {
        const massState = {
            id: targetMass.id,
            position: {
                x: targetMass.position.x.toFixed(2),
                y: targetMass.position.y.toFixed(2)
            },
            velocity: {
                x: targetMass.velocity.x.toFixed(2),
                y: targetMass.velocity.y.toFixed(2)
            },
            mass: targetMass.mass
        };
        
        return `${targetMass.id}_${JSON.stringify(massState)}_${options.timeHorizon}_${options.stepCount}_${options.includeForces}`;
    }

    /**
     * Get forecast summary for a mass
     * @param {DynamicMass} targetMass - Target mass
     * @param {Object} options - Forecast options
     * @returns {Object} Forecast summary
     */
    getForecastSummary(targetMass, options = {}) {
        const forecast = this.generateForecast(targetMass, options);
        
        const summary = {
            targetMassId: forecast.targetMassId,
            targetMassName: forecast.targetMassName,
            timeHorizon: forecast.timeHorizon,
            stepCount: forecast.stepCount,
            generatedAt: forecast.generatedAt,
            calculationTime: forecast.calculationTime,
            initialPosition: forecast.positions[0]?.position,
            finalPosition: forecast.positions[forecast.positions.length - 1]?.position,
            positionChange: forecast.positions[forecast.positions.length - 1]?.position.subtract(forecast.positions[0]?.position),
            initialVelocity: forecast.positions[0]?.velocity,
            finalVelocity: forecast.positions[forecast.positions.length - 1]?.velocity,
            velocityChange: forecast.positions[forecast.positions.length - 1]?.velocity.subtract(forecast.positions[0]?.velocity),
            maxDistanceFromStart: 0,
            averageForce: Vector2D.ZERO,
            maxForce: 0,
            dominantForceSource: null
        };

        // Calculate additional statistics
        let totalForceMagnitude = 0;
        let maxForceMagnitude = 0;
        let dominantForceSource = null;

        if (forecast.forces && forecast.forces.length > 0) {
            for (const forceData of forecast.forces) {
                const forceMag = forceData.totalForce.magnitude();
                totalForceMagnitude += forceMag;
                
                if (forceMag > maxForceMagnitude) {
                    maxForceMagnitude = forceMag;
                }

                // Find dominant gravitational force source
                if (forceData.gravitationalForces.length > 0) {
                    const dominantGravForce = forceData.gravitationalForces.reduce((max, current) => 
                        current.magnitude > max.magnitude ? current : max
                    );
                    
                    if (!dominantForceSource || dominantGravForce.magnitude > dominantForceSource.magnitude) {
                        dominantForceSource = dominantGravForce;
                    }
                }
            }

            summary.averageForce = forecast.forces.reduce((sum, forceData) => 
                sum.add(forceData.totalForce), Vector2D.ZERO
            ).divide(forecast.forces.length);
            
            summary.maxForce = maxForceMagnitude;
            summary.dominantForceSource = dominantForceSource;
        }

        // Calculate maximum distance from start
        for (const positionData of forecast.positions) {
            const distance = positionData.position.distanceTo(forecast.positions[0].position);
            if (distance > summary.maxDistanceFromStart) {
                summary.maxDistanceFromStart = distance;
            }
        }

        return summary;
    }

    /**
     * Clear forecast cache
     */
    clearCache() {
        this.forecastCache.clear();
        console.log('🗑️ Forecast cache cleared');
    }

    /**
     * Get cache statistics
     * @returns {Object} Cache statistics
     */
    getCacheStats() {
        return {
            cacheSize: this.forecastCache.size,
            maxCacheSize: this.maxConcurrentForecasts,
            cacheTimeout: this.cacheTimeout
        };
    }

    /**
     * Cleanup and destroy the forecast engine
     */
    destroy() {
        this.activeForecasts.clear();
        this.forecastCache.clear();
        console.log('🗑️ Forecast Engine destroyed');
    }
}
