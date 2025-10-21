/**
 * AnimationManager.js
 * 
 * MISSION: Manages the animation loop, rendering coordination, and frame timing.
 * Handles the main game loop that updates the world, camera, and renderer.
 */

export class AnimationManager {
    constructor(world, camera, renderer) {
        this.world = world;
        this.camera = camera;
        this.renderer = renderer;
        
        // Animation state
        this.isRunning = false;
        this.lastTime = 0;
        this.animationId = null;
        
        // Performance tracking
        this.frameCount = 0;
        this.fps = 0;
        this.lastFpsUpdate = 0;
    }

    start() {
        if (this.isRunning) return;
        
        console.log('🚀 Starting animation loop...');
        
        this.isRunning = true;
        this.lastTime = performance.now();
        this.lastFpsUpdate = this.lastTime;
        this.frameCount = 0;
        this.animate();
    }

    pause() {
        if (!this.isRunning) return;
        
        console.log('⏸️ Pausing animation loop...');
        this.isRunning = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }

    resume() {
        if (this.isRunning) return;
        
        console.log('▶️ Resuming animation loop...');
        this.isRunning = true;
        this.lastTime = performance.now();
        this.animate();
    }

    stop() {
        console.log('⏹️ Stopping animation loop...');
        this.isRunning = false;
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }

    animate() {
        if (!this.isRunning) return;
        
        const currentTime = performance.now();
        const dt = (currentTime - this.lastTime) / 1000; // Convert to seconds
        this.lastTime = currentTime;
        
        // Update performance metrics
        this.updatePerformanceMetrics(currentTime);
        
        // Update world (which handles time scaling internally)
        this.world.update(dt);
        
        // Update camera
        this.camera.update(dt);
        
        // Render the scene using the proper renderer
        this.renderer.render(this.world);
        
        // Render physics debug visualization if enabled
        const physicsEngine = this.world.getPhysicsEngine();
        if (physicsEngine && physicsEngine.debugEnabled) {
            physicsEngine.renderDebug(this.renderer.ctx, this.camera);
        }
        
        // Update info window if visible (only when data changes)
        if (this.renderer.infoWindow && this.renderer.infoWindow.isVisible() && this.renderer.infoWindow.getSelectedEntity()) {
            this.renderer.infoWindow.updateIfNeeded(this.renderer.infoWindow.getSelectedEntity(), dt);
        }
        
        // Continue animation
        this.animationId = requestAnimationFrame(() => this.animate());
    }

    updatePerformanceMetrics(currentTime) {
        this.frameCount++;
        
        // Update FPS every second
        if (currentTime - this.lastFpsUpdate >= 1000) {
            this.fps = this.frameCount;
            this.frameCount = 0;
            this.lastFpsUpdate = currentTime;
        }
    }

    getFps() {
        return this.fps;
    }

    getFrameCount() {
        return this.frameCount;
    }

    isAnimationRunning() {
        return this.isRunning;
    }
}
