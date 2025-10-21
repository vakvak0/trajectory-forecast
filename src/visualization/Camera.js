/**
 * Camera.js
 * 
 * MISSION: Manages the viewport and coordinate transformations for rendering.
 * Follows or focuses on specific entities and converts world coordinates
 * to view coordinates for proper rendering.
 */

import { BaseEntity } from '../core/BaseEntity.js';
import { Vector2D } from '../utils/Vector2D.js';
import { EntityType, EntityStatus } from '../types/EntityTypes.js';
import { CAMERA_MODES, RENDERING } from '../utils/Constants.js';

export class Camera extends BaseEntity {
    constructor(options = {}) {
        super({
            ...options,
            type: EntityType.CAMERA,
            name: options.name || 'Camera'
        });

        // Camera-specific properties
        this.target = options.target || null;
        this.zoom = options.zoom || RENDERING.DEFAULT_ZOOM;
        this.offset = options.offset ? new Vector2D(options.offset.x, options.offset.y) : Vector2D.ZERO;
        this.mode = options.mode || CAMERA_MODES.FREE;

        // Following properties
        this.followSpeed = options.followSpeed || 25.0; // Much more aggressive following
        this.followDistance = options.followDistance || 0;
        this.followOffset = options.followOffset ? new Vector2D(options.followOffset.x, options.followOffset.y) : Vector2D.ZERO;

        // Smoothing properties
        this.smoothing = options.smoothing !== false; // Default to true
        this.smoothingFactor = options.smoothingFactor || 0.3; // More aggressive smoothing

        // Viewport properties
        this.viewportWidth = options.viewportWidth || RENDERING.DEFAULT_CANVAS_WIDTH;
        this.viewportHeight = options.viewportHeight || RENDERING.DEFAULT_CANVAS_HEIGHT;

        // Constraints
        this.minZoom = options.minZoom || RENDERING.MIN_ZOOM;
        this.maxZoom = options.maxZoom || RENDERING.MAX_ZOOM;
        this.bounds = options.bounds || null; // { min: Vector2D, max: Vector2D }

        // Camera state
        this.isShaking = false;
        this.shakeIntensity = 0;
        this.shakeDuration = 0;
        this.shakeTimer = 0;
        
        // Aggressive following for initial target selection
        this.aggressiveFollow = true;
        this.aggressiveFollowTimer = 0;

        // Debug properties
        this.showDebugInfo = options.showDebugInfo || false;

        // Mouse controls
        this.canvas = options.canvas || null;
        this.mouseControlsEnabled = options.mouseControlsEnabled !== false; // Default to true
        this.mouseState = {
            isDragging: false,
            lastMousePos: new Vector2D(0, 0),
            dragStartPos: new Vector2D(0, 0)
        };
    }

    update(dt) {
        if (this.destroyed) return;

        // Update camera based on mode
        switch (this.mode) {
            case CAMERA_MODES.FOLLOW:
                this.updateFollow(dt);
                break;
            case CAMERA_MODES.FREE:
                this.updateFree(dt);
                break;
            case CAMERA_MODES.FIXED:
                // Fixed camera doesn't move
                break;
            case CAMERA_MODES.ORBITAL:
                this.updateOrbital(dt);
                break;
        }

        // Update shake effect
        this.updateShake(dt);

        // Apply constraints
        this.applyConstraints();

        // Update timestamp
        this.updatedAt = Date.now();
    }

    updateFollow(dt) {
        if (!this.target) return;

        const targetPos = this.target.getWorldPosition();
        const desiredPosition = targetPos.add(this.followOffset);

        // Update aggressive follow timer
        if (this.aggressiveFollow) {
            this.aggressiveFollowTimer += dt;
            
            // Move to target in exactly 1 second
            if (this.aggressiveFollowTimer < 1.0) {
                // Linear interpolation over 1 second
                const t = this.aggressiveFollowTimer / 1.0; // 0 to 1 over 1 second
                this.position = this.position.lerp(desiredPosition, t);
            } else {
                // After 1 second, stay perfectly fixed on target
                this.position = desiredPosition;
                this.aggressiveFollow = false;
            }
        } else {
            // Stay perfectly fixed on target
            this.position = desiredPosition;
        }
    }

    updateFree(dt) {
        // Free camera can be controlled by input
        // This would typically be handled by input controllers
    }

    updateOrbital(dt) {
        if (!this.target) return;

        const targetPos = this.target.getWorldPosition();
        const distance = this.followDistance;
        const angle = this.position.angleTo(targetPos) + dt * 0.5; // Slow rotation

        this.position = targetPos.add(Vector2D.fromPolar(distance, angle));
    }

    updateShake(dt) {
        if (this.isShaking && this.shakeTimer > 0) {
            this.shakeTimer -= dt;
            
            if (this.shakeTimer <= 0) {
                this.isShaking = false;
                this.shakeIntensity = 0;
            }
        }
    }

    applyConstraints() {
        // Apply zoom constraints
        this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoom));

        // Apply position bounds
        if (this.bounds) {
            this.position.x = Math.max(this.bounds.min.x, Math.min(this.bounds.max.x, this.position.x));
            this.position.y = Math.max(this.bounds.min.y, Math.min(this.bounds.max.y, this.position.y));
        }
    }

    // Coordinate transformation methods
    applyTransform(ctx) {
        ctx.save();

        // Apply camera shake
        if (this.isShaking) {
            const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
            const shakeY = (Math.random() - 0.5) * this.shakeIntensity;
            ctx.translate(shakeX, shakeY);
        }

        // Apply camera transformation
        ctx.translate(this.viewportWidth / 2, this.viewportHeight / 2);
        ctx.scale(this.zoom, this.zoom);
        
        // Use relative coordinates to avoid precision issues with large numbers
        // Instead of translating by -this.position.x, we'll handle this in the entity rendering
        ctx.translate(this.offset.x, this.offset.y);
    }

    restoreTransform(ctx) {
        ctx.restore();
    }

    // World to screen coordinate conversion
    worldToScreen(worldPos) {
        // Use relative coordinates to avoid precision issues with large numbers
        const relativeX = worldPos.x - this.position.x;
        const relativeY = worldPos.y - this.position.y;
        
        const screenX = (relativeX + this.offset.x) * this.zoom + this.viewportWidth / 2;
        const screenY = (relativeY + this.offset.y) * this.zoom + this.viewportHeight / 2;
        return new Vector2D(screenX, screenY);
    }

    // Screen to world coordinate conversion
    screenToWorld(screenPos) {
        const relativeX = (screenPos.x - this.viewportWidth / 2) / this.zoom - this.offset.x;
        const relativeY = (screenPos.y - this.viewportHeight / 2) / this.zoom - this.offset.y;
        
        const worldX = relativeX + this.position.x;
        const worldY = relativeY + this.position.y;
        return new Vector2D(worldX, worldY);
    }

    // Camera control methods
    setTarget(target) {
        this.target = target;
        
        // If we're setting a new target, start the 1-second movement timer
        if (target) {
            this.aggressiveFollow = true;
            this.aggressiveFollowTimer = 0; // Start at 0, will reach 1.0 in 1 second
        }
    }

    setMode(mode) {
        if (Object.values(CAMERA_MODES).includes(mode)) {
            this.mode = mode;
        }
    }

    // Start 1-second movement to target
    setAggressiveFollow() {
        this.aggressiveFollow = true;
        this.aggressiveFollowTimer = 0; // Start the 1-second timer
    }

    // Set follow speed dynamically
    setFollowSpeed(speed) {
        this.followSpeed = speed;
    }

    // Check if camera is currently moving to target
    isMovingToTarget() {
        return this.aggressiveFollow && this.aggressiveFollowTimer < 1.0;
    }

    // Get progress of movement to target (0.0 to 1.0)
    getMovementProgress() {
        if (!this.aggressiveFollow) return 1.0;
        return Math.min(1.0, this.aggressiveFollowTimer);
    }

    setZoom(zoom) {
        this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, zoom));
    }

    zoomIn(factor = 1.1) {
        this.setZoom(this.zoom * factor);
    }

    zoomOut(factor = 1.1) {
        this.setZoom(this.zoom / factor);
    }

    pan(delta) {
        this.position = this.position.add(delta);
    }

    lookAt(worldPos) {
        this.position = worldPos.clone();
    }

    // Camera effects
    shake(intensity, duration) {
        this.isShaking = true;
        this.shakeIntensity = intensity;
        this.shakeDuration = duration;
        this.shakeTimer = duration;
    }

    // Viewport management
    setViewport(width, height) {
        this.viewportWidth = width;
        this.viewportHeight = height;
    }

    // Mouse controls
    setCanvas(canvas) {
        this.canvas = canvas;
        if (this.mouseControlsEnabled) {
            this.setupMouseControls();
        }
    }

    setupMouseControls() {
        if (!this.canvas) return;

        // Mouse wheel event for zooming
        this.canvas.addEventListener('wheel', (event) => {
            event.preventDefault();
            this.handleMouseWheel(event);
        });

        // Mouse down event for starting drag
        this.canvas.addEventListener('mousedown', (event) => {
            event.preventDefault();
            this.handleMouseDown(event);
        });

        // Mouse move event for dragging
        this.canvas.addEventListener('mousemove', (event) => {
            event.preventDefault();
            this.handleMouseMove(event);
        });

        // Mouse up event for ending drag
        this.canvas.addEventListener('mouseup', (event) => {
            event.preventDefault();
            this.handleMouseUp(event);
        });

        // Prevent context menu on right click
        this.canvas.addEventListener('contextmenu', (event) => {
            event.preventDefault();
        });

        // Handle mouse leave to stop dragging
        this.canvas.addEventListener('mouseleave', (event) => {
            this.handleMouseUp(event);
        });
    }

    handleMouseWheel(event) {
        const rect = this.canvas.getBoundingClientRect();
        const mousePos = new Vector2D(
            event.clientX - rect.left,
            event.clientY - rect.top
        );

        // Convert screen coordinates to world coordinates
        const worldPos = this.screenToWorld(mousePos);

        // Determine zoom direction and factor
        const zoomFactor = event.deltaY > 0 ? 0.9 : 1.1;
        const newZoom = this.zoom * zoomFactor;

        // Clamp zoom to camera limits
        const clampedZoom = Math.max(this.minZoom, Math.min(this.maxZoom, newZoom));
        
        if (clampedZoom !== this.zoom) {
            // Calculate the world position that should remain under the mouse cursor
            const oldWorldPos = this.screenToWorld(mousePos);
            
            // Apply new zoom
            this.setZoom(clampedZoom);
            
            // Calculate new camera position to keep the same world position under cursor
            const newScreenPos = this.worldToScreen(oldWorldPos);
            const offset = new Vector2D(
                mousePos.x - newScreenPos.x,
                mousePos.y - newScreenPos.y
            );
            
            // Convert screen offset to world offset and apply to camera
            const worldOffset = new Vector2D(
                offset.x / -clampedZoom,
                offset.y / -clampedZoom
            );
            
            this.pan(worldOffset);
        }
    }

    handleMouseDown(event) {
        const rect = this.canvas.getBoundingClientRect();
        const mousePos = new Vector2D(
            event.clientX - rect.left,
            event.clientY - rect.top
        );

        this.mouseState.isDragging = true;
        this.mouseState.lastMousePos = mousePos.clone();
        this.mouseState.dragStartPos = mousePos.clone();

        // Change cursor to indicate dragging
        this.canvas.style.cursor = 'grabbing';
    }

    handleMouseMove(event) {
        const rect = this.canvas.getBoundingClientRect();
        const mousePos = new Vector2D(
            event.clientX - rect.left,
            event.clientY - rect.top
        );

        // Update cursor coordinates display
        this.updateCursorCoordinates(mousePos);

        if (this.mouseState.isDragging) {
            // Calculate drag delta
            const delta = mousePos.subtract(this.mouseState.lastMousePos);
            
            // Convert screen delta to world delta
            const worldDelta = new Vector2D(
                -delta.x / this.zoom,
                -delta.y / this.zoom
            );
            
            // Apply pan to camera
            this.pan(worldDelta);
            
            // Update last mouse position
            this.mouseState.lastMousePos = mousePos.clone();
        } else {
            // Change cursor to indicate it can be dragged
            this.canvas.style.cursor = 'grab';
        }
    }

    handleMouseUp(event) {
        if (this.mouseState.isDragging) {
            this.mouseState.isDragging = false;
            
            // Change cursor back to default
            this.canvas.style.cursor = 'grab';
        }
    }

    updateCursorCoordinates(mousePos) {
        // Convert screen coordinates to world coordinates
        const worldPos = this.screenToWorld(mousePos);
        
        // Update the cursor coordinates display
        const coordsDisplay = document.getElementById('cursor-coords');
        if (coordsDisplay) {
            coordsDisplay.textContent = `X: ${worldPos.x.toFixed(1)}, Y: ${worldPos.y.toFixed(1)}`;
        }
    }

    isInView(worldPos, margin = 0) {
        const screenPos = this.worldToScreen(worldPos);
        return screenPos.x >= -margin && 
               screenPos.x <= this.viewportWidth + margin &&
               screenPos.y >= -margin && 
               screenPos.y <= this.viewportHeight + margin;
    }

    getViewBounds() {
        const topLeft = this.screenToWorld(Vector2D.ZERO);
        const bottomRight = this.screenToWorld(new Vector2D(this.viewportWidth, this.viewportHeight));
        
        return {
            min: topLeft,
            max: bottomRight,
            center: this.position,
            size: new Vector2D(
                (bottomRight.x - topLeft.x),
                (bottomRight.y - topLeft.y)
            )
        };
    }

    // Camera rendering
    render(ctx) {
        if (this.destroyed || this.status !== EntityStatus.ACTIVE) return;

        if (this.showDebugInfo) {
            this.renderDebugInfo(ctx);
        }
    }

    renderDebugInfo(ctx) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset transform for UI rendering

        const debugInfo = [
            `Camera: ${this.name}`,
            `Mode: ${this.mode}`,
            `Position: (${this.position.x.toFixed(2)}, ${this.position.y.toFixed(2)})`,
            `Zoom: ${this.zoom.toFixed(3)}`,
            `Target: ${this.target ? this.target.name : 'None'}`,
            `Viewport: ${this.viewportWidth}x${this.viewportHeight}`
        ];

        ctx.fillStyle = 'white';
        ctx.font = '12px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        debugInfo.forEach((line, index) => {
            ctx.fillText(line, 10, 10 + index * 15);
        });

        ctx.restore();
    }

    // Utility methods
    getZoomLevel() {
        return this.zoom;
    }

    getPosition() {
        return this.position.clone();
    }

    getTarget() {
        return this.target;
    }

    getMode() {
        return this.mode;
    }

    // Serialization
    toJSON() {
        return {
            ...super.toJSON(),
            target: this.target ? this.target.id : null,
            zoom: this.zoom,
            offset: { x: this.offset.x, y: this.offset.y },
            mode: this.mode,
            followSpeed: this.followSpeed,
            followDistance: this.followDistance,
            followOffset: { x: this.followOffset.x, y: this.followOffset.y },
            smoothing: this.smoothing,
            smoothingFactor: this.smoothingFactor,
            viewportWidth: this.viewportWidth,
            viewportHeight: this.viewportHeight,
            minZoom: this.minZoom,
            maxZoom: this.maxZoom,
            bounds: this.bounds ? {
                min: { x: this.bounds.min.x, y: this.bounds.min.y },
                max: { x: this.bounds.max.x, y: this.bounds.max.y }
            } : null
        };
    }
}
