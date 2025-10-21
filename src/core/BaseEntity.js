/**
 * BaseEntity.js
 * 
 * MISSION: Abstract base class for all entities in the simulation world.
 * Provides common properties and methods that all entities must implement.
 */

import { Vector2D } from '../utils/Vector2D.js';
import { EntityType, EntityStatus } from '../types/EntityTypes.js';
import { ENTITY_DEFAULTS } from '../utils/Constants.js';

export class BaseEntity {
    constructor(options = {}) {
        // Validate that this is not being instantiated directly
        if (this.constructor === BaseEntity) {
            throw new Error('BaseEntity is abstract and cannot be instantiated directly');
        }

        // Core properties
        this.id = options.id || this.generateId();
        this.name = options.name || 'Unnamed Entity';
        this.type = options.type || EntityType.MASS;
        this.status = options.status || EntityStatus.ACTIVE;

        // Physical properties
        this.position = options.position ? new Vector2D(options.position.x, options.position.y) : Vector2D.ZERO;
        this.velocity = options.velocity ? new Vector2D(options.velocity.x, options.velocity.y) : Vector2D.ZERO;
        this.mass = options.mass || ENTITY_DEFAULTS.MASS.DEFAULT;

        // Hierarchical relationships
        this.parent = options.parent || null;
        this.children = new Set();

        // Lifecycle
        this.createdAt = Date.now();
        this.updatedAt = Date.now();
        this.destroyed = false;

        // Event system
        this.eventListeners = new Map();

        // Add to parent if specified
        if (this.parent) {
            this.parent.addChild(this);
        }
    }

    // Abstract methods that must be implemented by subclasses
    update(dt) {
        throw new Error(`update(dt) method must be implemented by ${this.constructor.name}`);
    }

    render(ctx) {
        throw new Error(`render(ctx) method must be implemented by ${this.constructor.name}`);
    }

    // Coordinate transformations
    getWorldPosition() {
        if (this.parent) {
            const parentWorldPos = this.parent.getWorldPosition();
            return parentWorldPos.add(this.position);
        }
        return this.position.clone();
    }

    getWorldVelocity() {
        if (this.parent) {
            const parentWorldVel = this.parent.getWorldVelocity();
            return parentWorldVel.add(this.velocity);
        }
        return this.velocity.clone();
    }

    // Hierarchical management
    addChild(child) {
        if (child === this) {
            throw new Error('Entity cannot be its own child');
        }
        if (child.parent === this) {
            return; // Already a child
        }
        
        // Remove from previous parent
        if (child.parent) {
            child.parent.removeChild(child);
        }
        
        this.children.add(child);
        child.parent = this;
    }

    removeChild(child) {
        if (this.children.has(child)) {
            this.children.delete(child);
            child.parent = null;
        }
    }

    // Entity lifecycle
    destroy() {
        if (this.destroyed) {
            return;
        }

        // Remove from parent
        if (this.parent) {
            this.parent.removeChild(this);
        }

        // Destroy all children
        for (const child of this.children) {
            child.destroy();
        }
        this.children.clear();

        // Clear event listeners
        this.eventListeners.clear();

        // Mark as destroyed
        this.destroyed = true;
        this.status = EntityStatus.DESTROYED;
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
                    console.error(`Error in event listener for ${event}:`, error);
                }
            }
        }
    }

    // Utility methods
    generateId() {
        return `${this.constructor.name.toLowerCase()}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    getDistanceTo(other) {
        return this.getWorldPosition().distanceTo(other.getWorldPosition());
    }

    getDirectionTo(other) {
        return this.getWorldPosition().directionTo(other.getWorldPosition());
    }

    // Validation
    validate() {
        if (!this.id || typeof this.id !== 'string') {
            throw new Error('Entity must have a valid id');
        }
        if (!this.name || typeof this.name !== 'string') {
            throw new Error('Entity must have a valid name');
        }
        if (!(this.position instanceof Vector2D)) {
            throw new Error('Entity position must be a Vector2D');
        }
        if (!(this.velocity instanceof Vector2D)) {
            throw new Error('Entity velocity must be a Vector2D');
        }
        if (typeof this.mass !== 'number' || this.mass <= 0) {
            throw new Error('Entity mass must be a positive number');
        }
        return true;
    }

    // Serialization
    toJSON() {
        return {
            id: this.id,
            name: this.name,
            type: this.type,
            status: this.status,
            position: { x: this.position.x, y: this.position.y },
            velocity: { x: this.velocity.x, y: this.velocity.y },
            mass: this.mass,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt,
            destroyed: this.destroyed
        };
    }

    // Info window system
    getInfoWindowContent() {
        // Override this method in subclasses to provide specific info
        return {
            title: this.name,
            type: this.type,
            status: this.status,
            basicInfo: [
                { label: 'ID', value: this.id },
                { label: 'Type', value: this.type },
                { label: 'Status', value: this.status },
                { label: 'Mass', value: `${this.mass.toExponential(2)} kg` },
                { label: 'Position', value: `(${this.position.x.toExponential(2)}, ${this.position.y.toExponential(2)})` },
                { label: 'Velocity', value: `${this.velocity.magnitude().toExponential(2)} m/s` }
            ],
            sections: []
        };
    }

    // String representation
    toString() {
        return `${this.constructor.name}(${this.id}, ${this.name})`;
    }
}
