/**
 * Vector2D.js
 * 
 * MISSION: Provides 2D vector mathematics utilities for position, velocity,
 * and force calculations throughout the simulation.
 */

export class Vector2D {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    // Basic arithmetic operations (immutable)
    add(other) {
        return new Vector2D(this.x + other.x, this.y + other.y);
    }

    subtract(other) {
        return new Vector2D(this.x - other.x, this.y - other.y);
    }

    multiply(scalar) {
        return new Vector2D(this.x * scalar, this.y * scalar);
    }

    divide(scalar) {
        if (scalar === 0) throw new Error('Division by zero');
        return new Vector2D(this.x / scalar, this.y / scalar);
    }

    // Vector properties
    magnitude() {
        return Math.sqrt(this.x * this.x + this.y * this.y);
    }

    magnitudeSquared() {
        return this.x * this.x + this.y * this.y;
    }

    normalize() {
        const mag = this.magnitude();
        if (mag === 0) return Vector2D.ZERO;
        return this.divide(mag);
    }

    // Vector operations
    dot(other) {
        return this.x * other.x + this.y * other.y;
    }

    cross(other) {
        return this.x * other.y - this.y * other.x;
    }

    // Rotation and angles
    rotate(angle) {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        return new Vector2D(
            this.x * cos - this.y * sin,
            this.x * sin + this.y * cos
        );
    }

    angle() {
        return Math.atan2(this.y, this.x);
    }

    angleTo(other) {
        return Math.atan2(other.y - this.y, other.x - this.x);
    }

    // Distance and direction
    distanceTo(other) {
        return this.subtract(other).magnitude();
    }

    distanceSquaredTo(other) {
        return this.subtract(other).magnitudeSquared();
    }

    directionTo(other) {
        return other.subtract(this).normalize();
    }

    // Interpolation
    lerp(other, t) {
        return new Vector2D(
            this.x + (other.x - this.x) * t,
            this.y + (other.y - this.y) * t
        );
    }

    // Coordinate conversion
    toPolar() {
        return {
            r: this.magnitude(),
            theta: this.angle()
        };
    }

    static fromPolar(r, theta) {
        return new Vector2D(r * Math.cos(theta), r * Math.sin(theta));
    }

    // Utility methods
    clone() {
        return new Vector2D(this.x, this.y);
    }

    equals(other, tolerance = 1e-10) {
        return Math.abs(this.x - other.x) < tolerance && 
               Math.abs(this.y - other.y) < tolerance;
    }

    toString() {
        return `Vector2D(${this.x.toFixed(3)}, ${this.y.toFixed(3)})`;
    }

    // Static constants
    static get ZERO() {
        return new Vector2D(0, 0);
    }

    static get UNIT_X() {
        return new Vector2D(1, 0);
    }

    static get UNIT_Y() {
        return new Vector2D(0, 1);
    }

    static get ONE() {
        return new Vector2D(1, 1);
    }
}
