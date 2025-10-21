/**
 * StaticTrajectoryMass.js
 * 
 * MISSION: Defines a mass entity that follows a predefined mathematical trajectory.
 * This mass type is not affected by gravitational forces and follows a fixed path
 * defined by mathematical functions or scripted sequences.
 */

import { BaseEntity } from '../core/BaseEntity.js';
import { Vector2D } from '../utils/Vector2D.js';
import { EntityType, MassType } from '../types/EntityTypes.js';

// Trajectory type enumeration
export const TrajectoryType = {
    CIRCULAR: 'circular',
    ELLIPTICAL: 'elliptical',
    CUSTOM: 'custom'
};

export class StaticTrajectoryMass extends BaseEntity {
    constructor(options = {}) {
        super({
            ...options,
            type: options.type || EntityType.MASS
        });

        // Trajectory properties
        this.trajectoryType = options.trajectoryType || TrajectoryType.CIRCULAR;
        this.center = options.center ? new Vector2D(options.center.x, options.center.y) : Vector2D.ZERO;
        this.orbitRadius = options.orbitRadius || 0;
        this.period = options.period || 10; // seconds
        this.eccentricity = options.eccentricity || 0; // 0 = circular, 0-1 = elliptical
        this.phase = options.phase || 0; // starting angle in radians
        this.direction = options.direction || 1; // 1 = counterclockwise, -1 = clockwise
        
        // Dynamic center support for orbiting around moving entities
        this.dynamicCenter = options.dynamicCenter || false;
        this.centerEntity = options.centerEntity || null;
        
        // Set initial position based on trajectory
        this.setInitialPosition();
        
        // Visual properties
        this.radius = options.radius || 5;
        this.color = options.color || '#ffffff';
        
        // Time tracking
        this.startTime = Date.now();
        this.currentTime = 0;
        
        // Custom trajectory function (if trajectoryType is CUSTOM)
        this.customTrajectory = options.customTrajectory || null;
    }

    setInitialPosition() {
        // Set initial position based on trajectory type and phase
        switch (this.trajectoryType) {
            case TrajectoryType.CIRCULAR:
                const initialAngle = this.phase;
                const initialOffset = Vector2D.fromPolar(this.orbitRadius, initialAngle);
                this.position = this.center.add(initialOffset);
                break;
            case TrajectoryType.ELLIPTICAL:
                const initialAngleElliptical = this.phase;
                const effectiveRadius = this.orbitRadius * (1 - this.eccentricity * Math.cos(initialAngleElliptical));
                const initialOffsetElliptical = Vector2D.fromPolar(effectiveRadius, initialAngleElliptical);
                this.position = this.center.add(initialOffsetElliptical);
                break;
            case TrajectoryType.CUSTOM:
                if (this.customTrajectory && typeof this.customTrajectory === 'function') {
                    const result = this.customTrajectory(0, this);
                    if (result && result.position) {
                        this.position = new Vector2D(result.position.x, result.position.y);
                    }
                }
                break;
        }
    }

    update(dt) {
        this.currentTime += dt;
        
        // Calculate position based on trajectory type
        switch (this.trajectoryType) {
            case TrajectoryType.CIRCULAR:
                this.updateCircularTrajectory();
                break;
            case TrajectoryType.ELLIPTICAL:
                this.updateEllipticalTrajectory();
                break;
            case TrajectoryType.CUSTOM:
                this.updateCustomTrajectory();
                break;
        }
        
        this.updatedAt = Date.now();
    }

    updateCircularTrajectory() {
        // Update center position if using dynamic center
        if (this.dynamicCenter && this.centerEntity) {
            this.center = new Vector2D(this.centerEntity.position.x, this.centerEntity.position.y);
        }
        
        const angle = this.phase + (this.currentTime / this.period) * 2 * Math.PI * this.direction;
        const offset = Vector2D.fromPolar(this.orbitRadius, angle);
        this.position = this.center.add(offset);
        
        // Calculate velocity for smooth motion
        const velocityMagnitude = (2 * Math.PI * this.orbitRadius) / this.period;
        const velocityAngle = angle + (this.direction > 0 ? Math.PI / 2 : -Math.PI / 2);
        this.velocity = Vector2D.fromPolar(velocityMagnitude, velocityAngle);
        
    }

    updateEllipticalTrajectory() {
        // Update center position if using dynamic center
        if (this.dynamicCenter && this.centerEntity) {
            this.center = new Vector2D(this.centerEntity.position.x, this.centerEntity.position.y);
        }
        
        // Simplified elliptical orbit (for now, we'll use circular with eccentricity)
        const angle = this.phase + (this.currentTime / this.period) * 2 * Math.PI * this.direction;
        
        // Apply eccentricity to create elliptical shape
        const effectiveRadius = this.orbitRadius * (1 - this.eccentricity * Math.cos(angle));
        this.position = this.center.add(Vector2D.fromPolar(effectiveRadius, angle));
        
        // Calculate velocity
        const velocityMagnitude = (2 * Math.PI * effectiveRadius) / this.period;
        const velocityAngle = angle + (this.direction > 0 ? Math.PI / 2 : -Math.PI / 2);
        this.velocity = Vector2D.fromPolar(velocityMagnitude, velocityAngle);
    }

    updateCustomTrajectory() {
        if (this.customTrajectory && typeof this.customTrajectory === 'function') {
            const result = this.customTrajectory(this.currentTime, this);
            if (result && result.position) {
                this.position = new Vector2D(result.position.x, result.position.y);
                if (result.velocity) {
                    this.velocity = new Vector2D(result.velocity.x, result.velocity.y);
                }
            }
        }
    }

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

        // Set up rendering properties
        ctx.fillStyle = this.color;
        ctx.strokeStyle = this.color;
        
        // Calculate line width based on camera zoom
        let lineWidth = 2;
        if (camera && camera.getZoomLevel) {
            const zoom = camera.getZoomLevel();
            const minScreenLineWidth = 1; // Minimum line width in pixels
            const minWorldLineWidth = minScreenLineWidth / zoom;
            lineWidth = Math.max(0.5, minWorldLineWidth);
        }
        ctx.lineWidth = lineWidth;

        // Calculate minimum visible radius in world coordinates based on camera zoom
        let effectiveRadius = this.radius;
        if (camera && camera.getZoomLevel) {
            const zoom = camera.getZoomLevel();
            // Convert minimum screen radius to world radius
            const minScreenRadius = 3; // Minimum radius in pixels for visibility
            const minWorldRadius = minScreenRadius / zoom;
            effectiveRadius = Math.max(this.radius, minWorldRadius);
        }

        // Draw the mass as a circle (use effective radius for visibility)
        ctx.beginPath();
        ctx.arc(renderPosition.x, renderPosition.y, effectiveRadius, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();

        // Draw trajectory path (optional, for debugging)
        if (this.trajectoryType === TrajectoryType.CIRCULAR) {
            ctx.strokeStyle = this.color + '40'; // Semi-transparent
            // Calculate minimum line width based on camera zoom
            let lineWidth = 1;
            if (camera && camera.getZoomLevel) {
                const zoom = camera.getZoomLevel();
                const minScreenLineWidth = 0.5; // Minimum line width in pixels
                const minWorldLineWidth = minScreenLineWidth / zoom;
                lineWidth = Math.max(0.1, minWorldLineWidth);
            }
            ctx.lineWidth = lineWidth;
            
            // Convert center position to camera-relative coordinates
            let centerPosition = this.center;
            if (camera) {
                centerPosition = new Vector2D(
                    this.center.x - camera.position.x,
                    this.center.y - camera.position.y
                );
            }
            
            ctx.beginPath();
            ctx.arc(centerPosition.x, centerPosition.y, this.orbitRadius, 0, 2 * Math.PI);
            ctx.stroke();
        }

        // Draw name label - always visible with minimum size
        ctx.fillStyle = this.color;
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
            ctx.translate(renderPosition.x, renderPosition.y - effectiveRadius * 1.5);
            ctx.scale(labelScale, labelScale);
            ctx.fillText(this.name, 0, 0);
            ctx.restore();
        } else {
            // Position label above the object normally
            const labelY = renderPosition.y - effectiveRadius  * 1.01;
            ctx.fillText(this.name, renderPosition.x, labelY);
        }

        // Restore context state
        ctx.restore();
    }

    // Trajectory analysis methods
    getOrbitalVelocity() {
        return this.velocity.magnitude();
    }

    getOrbitalPeriod() {
        return this.period;
    }

    getDistanceFromCenter() {
        return this.position.distanceTo(this.center);
    }

    // Modify trajectory at runtime
    setTrajectoryParameters(params) {
        if (params.radius !== undefined) this.orbitRadius = params.radius;
        if (params.period !== undefined) this.period = params.period;
        if (params.eccentricity !== undefined) this.eccentricity = params.eccentricity;
        if (params.phase !== undefined) this.phase = params.phase;
        if (params.direction !== undefined) this.direction = params.direction;
    }

    // Reset trajectory
    resetTrajectory() {
        this.startTime = Date.now();
        this.currentTime = 0;
    }

    // Info window content for StaticTrajectoryMass
    getInfoWindowContent() {
        const baseContent = super.getInfoWindowContent();
        
        return {
            ...baseContent,
            basicInfo: [
                ...baseContent.basicInfo,
                { label: 'Visual Radius', value: `${this.radius.toExponential(2)} m` },
                { label: 'Color', value: this.color },
                { label: 'Orbital Velocity', value: `${this.getOrbitalVelocity().toExponential(2)} m/s` },
                { label: 'Distance from Center', value: `${this.getDistanceFromCenter().toExponential(2)} m` }
            ],
            sections: [
                {
                    title: 'Trajectory',
                    items: [
                        { label: 'Type', value: this.trajectoryType },
                        { label: 'Orbit Radius', value: `${this.orbitRadius.toExponential(2)} m` },
                        { label: 'Period', value: `${(this.period / 86400).toFixed(1)} days` },
                        { label: 'Eccentricity', value: this.eccentricity.toFixed(3) },
                        { label: 'Phase', value: `${(this.phase * 180 / Math.PI).toFixed(1)}°` },
                        { label: 'Direction', value: this.direction > 0 ? 'Counterclockwise' : 'Clockwise' }
                    ]
                },
                {
                    title: 'Orbital Mechanics',
                    items: [
                        { label: 'Center Position', value: `(${this.center.x.toExponential(2)}, ${this.center.y.toExponential(2)})` },
                        { label: 'Dynamic Center', value: this.dynamicCenter ? 'Yes' : 'No' },
                        { label: 'Center Entity', value: this.centerEntity ? this.centerEntity.name : 'None' },
                        { label: 'Current Time', value: `${(this.currentTime / 86400).toFixed(1)} days` }
                    ]
                }
            ]
        };
    }

    /**
     * Get position at a specific future time
     * @param {number} futureTime - Time in seconds from current simulation time
     * @param {number} baseTime - Base simulation time (optional, defaults to current time)
     * @returns {Vector2D} Position at the specified time
     */
    getPositionAtTime(futureTime, baseTime = null) {
        // Use provided base time or current simulation time
        const simulationTime = baseTime !== null ? baseTime : this.currentTime;
        // Calculate the time from the start of the trajectory
        const trajectoryTime = simulationTime + futureTime;
        
        switch (this.trajectoryType) {
            case TrajectoryType.CIRCULAR:
                return this.getCircularPositionAtTime(trajectoryTime);
            case TrajectoryType.ELLIPTICAL:
                return this.getEllipticalPositionAtTime(trajectoryTime);
            case TrajectoryType.CUSTOM:
                return this.getCustomPositionAtTime(trajectoryTime);
            default:
                return this.position.clone();
        }
    }

    /**
     * Get velocity at a specific future time
     * @param {number} futureTime - Time in seconds from current simulation time
     * @param {number} baseTime - Base simulation time (optional, defaults to current time)
     * @returns {Vector2D} Velocity at the specified time
     */
    getVelocityAtTime(futureTime, baseTime = null) {
        // Use provided base time or current simulation time
        const simulationTime = baseTime !== null ? baseTime : this.currentTime;
        const trajectoryTime = simulationTime + futureTime;
        
        switch (this.trajectoryType) {
            case TrajectoryType.CIRCULAR:
                return this.getCircularVelocityAtTime(trajectoryTime);
            case TrajectoryType.ELLIPTICAL:
                return this.getEllipticalVelocityAtTime(trajectoryTime);
            case TrajectoryType.CUSTOM:
                return this.getCustomVelocityAtTime(trajectoryTime);
            default:
                return this.velocity.clone();
        }
    }

    getCircularPositionAtTime(trajectoryTime) {
        // Update center position if using dynamic center
        let center = this.center;
        if (this.dynamicCenter && this.centerEntity) {
            center = new Vector2D(this.centerEntity.position.x, this.centerEntity.position.y);
        }
        
        const angle = this.phase + (trajectoryTime / this.period) * 2 * Math.PI * this.direction;
        const offset = Vector2D.fromPolar(this.orbitRadius, angle);
        return center.add(offset);
    }

    getCircularVelocityAtTime(trajectoryTime) {
        const angle = this.phase + (trajectoryTime / this.period) * 2 * Math.PI * this.direction;
        const velocityMagnitude = (2 * Math.PI * this.orbitRadius) / this.period;
        const velocityAngle = angle + (this.direction > 0 ? Math.PI / 2 : -Math.PI / 2);
        return Vector2D.fromPolar(velocityMagnitude, velocityAngle);
    }

    getEllipticalPositionAtTime(trajectoryTime) {
        // Update center position if using dynamic center
        let center = this.center;
        if (this.dynamicCenter && this.centerEntity) {
            center = new Vector2D(this.centerEntity.position.x, this.centerEntity.position.y);
        }
        
        const angle = this.phase + (trajectoryTime / this.period) * 2 * Math.PI * this.direction;
        
        // Apply eccentricity to create elliptical shape
        const effectiveRadius = this.orbitRadius * (1 - this.eccentricity * Math.cos(angle));
        return center.add(Vector2D.fromPolar(effectiveRadius, angle));
    }

    getEllipticalVelocityAtTime(trajectoryTime) {
        const angle = this.phase + (trajectoryTime / this.period) * 2 * Math.PI * this.direction;
        
        // Apply eccentricity to create elliptical shape
        const effectiveRadius = this.orbitRadius * (1 - this.eccentricity * Math.cos(angle));
        const velocityMagnitude = (2 * Math.PI * effectiveRadius) / this.period;
        const velocityAngle = angle + (this.direction > 0 ? Math.PI / 2 : -Math.PI / 2);
        return Vector2D.fromPolar(velocityMagnitude, velocityAngle);
    }

    getCustomPositionAtTime(trajectoryTime) {
        if (this.customTrajectory && typeof this.customTrajectory === 'function') {
            const result = this.customTrajectory(trajectoryTime, this);
            if (result && result.position) {
                return new Vector2D(result.position.x, result.position.y);
            }
        }
        return this.position.clone();
    }

    getCustomVelocityAtTime(trajectoryTime) {
        if (this.customTrajectory && typeof this.customTrajectory === 'function') {
            const result = this.customTrajectory(trajectoryTime, this);
            if (result && result.velocity) {
                return new Vector2D(result.velocity.x, result.velocity.y);
            }
        }
        return this.velocity.clone();
    }

    /**
     * Set the base simulation time for trajectory calculations
     * @param {number} simulationTime - Global simulation time
     */
    setBaseSimulationTime(simulationTime) {
        this.baseSimulationTime = simulationTime;
    }

    /**
     * Get the current trajectory time relative to the base simulation time
     * @param {number} currentSimulationTime - Current global simulation time
     * @returns {number} Trajectory time
     */
    getTrajectoryTime(currentSimulationTime) {
        if (this.baseSimulationTime !== undefined) {
            return currentSimulationTime - this.baseSimulationTime;
        }
        return this.currentTime;
    }

    // Get trajectory info
    getTrajectoryInfo() {
        return {
            type: this.trajectoryType,
            center: { x: this.center.x, y: this.center.y },
            radius: this.orbitRadius,
            period: this.period,
            eccentricity: this.eccentricity,
            phase: this.phase,
            direction: this.direction,
            baseSimulationTime: this.baseSimulationTime
        };
    }
}
