/**
 * SimulationManager.js
 * 
 * MISSION: Manages simulation state, time controls, and physics settings.
 * Handles start/stop/pause/resume operations and time scale management.
 */

export class SimulationManager {
    constructor(world, animationManager) {
        this.world = world;
        this.animationManager = animationManager;
        
        // Simulation state
        this.isRunning = false;
    }

    start() {
        if (this.isRunning) return;
        
        console.log('🚀 Starting simulation...');
        
        // Ensure canvas is properly sized before starting
        this.animationManager.start();
        
        this.isRunning = true;
    }

    pause() {
        if (!this.isRunning) return;
        
        console.log('⏸️ Pausing simulation...');
        this.animationManager.pause();
        this.isRunning = false;
    }

    resume() {
        if (this.isRunning) return;
        
        console.log('▶️ Resuming simulation...');
        this.animationManager.resume();
        this.isRunning = true;
    }

    stop() {
        console.log('⏹️ Stopping simulation...');
        this.animationManager.stop();
        this.isRunning = false;
    }

    // Time scale controls
    setTimeScale(scale) {
        this.world.setTimeScale(Math.max(0.1, Math.min(100, scale)));
        console.log(`⏱️ Time scale: ${this.world.timeScale}x`);
    }

    getTimeScale() {
        return this.world.timeScale;
    }

    // Physics debug controls
    togglePhysicsDebug() {
        this.world.togglePhysicsDebug();
    }

    setPhysicsDebugOptions(options) {
        this.world.setPhysicsDebugOptions(options);
    }

    getPhysicsStats() {
        return this.world.getPhysicsStats();
    }

    // Simulation state queries
    isSimulationRunning() {
        return this.isRunning;
    }

    getWorld() {
        return this.world;
    }

    getAnimationManager() {
        return this.animationManager;
    }
}
