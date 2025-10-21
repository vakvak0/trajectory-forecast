/**
 * CanvasManager.js
 * 
 * MISSION: Manages canvas setup, resizing, and viewport coordination.
 * Handles canvas initialization, resize events, and viewport updates.
 */

export class CanvasManager {
    constructor(canvas, camera, renderer) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.camera = camera;
        this.renderer = renderer;
        
        // Resize handler reference for cleanup
        this.resizeHandler = null;
        
        // Initialize canvas
        this.setupCanvas();
        this.setupResizeHandler();
    }

    setupCanvas() {
        // Set canvas size to match its container
        this.resizeCanvas();
        
        // Ensure canvas is properly sized after a short delay
        setTimeout(() => {
            this.resizeCanvas();
        }, 100);
    }

    resizeCanvas() {
        const rect = this.canvas.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
        
        // Update camera viewport
        if (this.camera) {
            this.camera.setViewport(rect.width, rect.height);
        }
        
        // Update renderer size
        if (this.renderer) {
            this.renderer.setSize(rect.width, rect.height);
        }
        
        console.log(`📐 Canvas resized to ${rect.width}x${rect.height}`);
    }

    setupResizeHandler() {
        // Handle window resize
        this.resizeHandler = () => {
            this.resizeCanvas();
        };
        
        window.addEventListener('resize', this.resizeHandler);
    }

    getCanvas() {
        return this.canvas;
    }

    getContext() {
        return this.ctx;
    }

    getCanvasSize() {
        return {
            width: this.canvas.width,
            height: this.canvas.height
        };
    }

    destroy() {
        // Remove resize handler
        if (this.resizeHandler) {
            window.removeEventListener('resize', this.resizeHandler);
            this.resizeHandler = null;
        }
    }
}
