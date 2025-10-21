/**
 * main.js
 * 
 * MISSION: Entry point for the trajectory simulator application.
 * Initializes the simulation world, sets up the rendering system,
 * and coordinates all major components of the application.
 */

import { InitWorld } from './InitWorld.js';
import { Vector2D } from './utils/Vector2D.js';
import { EarthEnvironmentConfig } from './worlds/Earth.js';

// Application state
let app = null;

// Initialize the application
function init() {
    console.log('🚀 Initializing Trajectory Simulator...');
    
    try {
        // Get the canvas element
        const canvas = document.getElementById('simulation-canvas');
        if (!canvas) {
            throw new Error('Canvas element not found');
        }
        
        // Create app with Earth environment by default
        app = new InitWorld(canvas, EarthEnvironmentConfig);
        
        // Set up UI controls
        setupUIControls();
        
        // Start the demo
        app.start();
        
        console.log('✅ Application initialized successfully');
        
    } catch (error) {
        console.error('❌ Application initialization failed:', error);
        showErrorMessage('Failed to initialize application: ' + error.message);
    }
}

// Set up UI controls
function setupUIControls() {
    // Play/Pause button
    const playPauseBtn = document.getElementById('play-pause');
    if (playPauseBtn) {
        playPauseBtn.addEventListener('click', () => {
            if (app.isRunning) {
                app.pause();
                playPauseBtn.textContent = '▶️';
                playPauseBtn.title = 'Resume Simulation';
            } else {
                app.resume();
                playPauseBtn.textContent = '⏸️';
                playPauseBtn.title = 'Pause Simulation';
            }
        });
    }
    
    // Reset button
    const resetBtn = document.getElementById('reset-simulation');
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            app.stop();
            app.start();
            console.log('🔄 Simulation reset');
        });
    }
    
    // Zoom controls
    const zoomInBtn = document.getElementById('zoom-in');
    if (zoomInBtn) {
        zoomInBtn.addEventListener('click', () => {
            app.zoomIn();
        });
    }
    
    const zoomOutBtn = document.getElementById('zoom-out');
    if (zoomOutBtn) {
        zoomOutBtn.addEventListener('click', () => {
            app.zoomOut();
        });
    }
    
    // Reset view button
    const resetViewBtn = document.getElementById('reset-view');
    if (resetViewBtn) {
        resetViewBtn.addEventListener('click', () => {
            app.camera.setZoom(0.5);
            app.camera.lookAt(new Vector2D(0, 0));
        });
    }
    
    // Solar system view button
    const solarSystemViewBtn = document.getElementById('solar-system-view');
    if (solarSystemViewBtn) {
        solarSystemViewBtn.addEventListener('click', () => {
            // Reset zoom to show entire solar system
            app.camera.setZoom(1e-10); // Same zoom level as initial demo setup
            app.camera.lookAt(new Vector2D(0, 0)); // Center on the sun
            app.camera.setMode('free'); // Set to free camera mode for overview
            console.log('🌌 Viewing entire solar system');
        });
    }
    
    // Speed controls
    const speedBtns = document.querySelectorAll('.speed-btn');
    speedBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const speed = parseFloat(btn.dataset.speed);
            app.world.setTimeScale(speed);
            updateSpeedDisplay(speed);
        });
    });
    
    // Body center buttons
    const centerBtns = document.querySelectorAll('.center-btn');
    centerBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove active class from all buttons
            centerBtns.forEach(b => b.classList.remove('active'));
            // Add active class to clicked button
            btn.classList.add('active');
            
            // Center camera on selected body
            const bodyName = btn.id.replace('center-', '');
            centerOnBody(bodyName);
        });
    });
    
    // Environment switching buttons
    const earthEnvBtn = document.getElementById('earth-environment');
    if (earthEnvBtn) {
        earthEnvBtn.addEventListener('click', () => {
            switchEnvironment('earth');
            updateEnvironmentButtons('earth');
        });
    }
    
    const solarSystemEnvBtn = document.getElementById('solar-system-environment');
    if (solarSystemEnvBtn) {
        solarSystemEnvBtn.addEventListener('click', () => {
            switchEnvironment('solar-system');
            updateEnvironmentButtons('solar-system');
        });
    }
}

// Update environment button states
function updateEnvironmentButtons(environment) {
    const earthBtn = document.getElementById('earth-environment');
    const solarSystemBtn = document.getElementById('solar-system-environment');
    
    if (earthBtn && solarSystemBtn) {
        // Remove active class from all buttons
        earthBtn.classList.remove('active');
        solarSystemBtn.classList.remove('active');
        
        // Add active class to current environment button
        if (environment === 'earth') {
            earthBtn.classList.add('active');
        } else {
            solarSystemBtn.classList.add('active');
        }
    }
}

// Switch between environments
function switchEnvironment(environment) {
    if (currentEnvironment === environment) {
        console.log(`Already in ${environment} environment`);
        return;
    }
    
    console.log(`🔄 Switching to ${environment} environment...`);
    
    // Clean up current app
    if (app) {
        app.destroy();
    }
    
    // Update current environment
    currentEnvironment = environment;
    
    // Get the canvas element
    const canvas = document.getElementById('simulation-canvas');
    if (!canvas) {
        console.error('Canvas element not found');
        return;
    }
    
    try {
        // Create the appropriate environment
        if (currentEnvironment === 'earth') {
            app = new InitWorld(canvas, EarthEnvironmentConfig);
        } else {
            app = new InitWorld(canvas, SolarSystem);
        }
        
        // Set up UI controls
        setupUIControls();
        
        // Start the new environment
        app.start();
        
        console.log(`✅ Switched to ${environment} environment`);
        
    } catch (error) {
        console.error('❌ Environment switch failed:', error);
        showErrorMessage('Failed to switch environment: ' + error.message);
    }
}

// Center camera on specific celestial body
function centerOnBody(bodyName) {
    if (!app) return;
    
    const entities = Array.from(app.world.entities.values());
    const body = entities.find(e => e.name.toLowerCase() === bodyName.toLowerCase());
    
    if (body) {
        app.setCameraTarget(body);
        console.log(`🎯 Centered on ${body.name}`);
    }
}

// Update speed display
function updateSpeedDisplay(speed) {
    const speedDisplay = document.getElementById('simulation-speed');
    if (speedDisplay) {
        if (speed >= 86400) {
            speedDisplay.textContent = `Speed: ${speed / 86400} day/s`;
        } else if (speed >= 3600) {
            speedDisplay.textContent = `Speed: ${speed / 3600} hour/s`;
        } else if (speed >= 60) {
            speedDisplay.textContent = `Speed: ${speed / 60} min/s`;
        } else {
            speedDisplay.textContent = `Speed: ${speed}x`;
        }
    }
}

// Trigger forecast for a dynamic mass
function triggerForecast() {
    if (!app) return;
    
    // Find the first dynamic mass in the world
    const entities = Array.from(app.world.entities.values());
    const dynamicMass = entities.find(e => e.constructor.name === 'DynamicMass' && !e.destroyed);
    
    if (!dynamicMass) {
        console.log('❌ No dynamic mass found for forecasting');
        showErrorMessage('No dynamic mass found for forecasting');
        return;
    }
    
    console.log(`🔮 Generating forecast for ${dynamicMass.name}...`);
    
    try {
        // Generate forecast for 2 days with 100 steps
        const forecast = app.generateForecast(dynamicMass, {
            //timeHorizon: 168000, // 2 days in seconds
            timeHorizon: 305000,
            stepCount: 10000,
            includeForces: true,
            useCache: false
        });
        
        // Find the largest gravitational influence for relative positioning
        const largestMass = dynamicMass.findLargestAffectingMass(app.world);
        
        // Set forecast trajectory visualization on the mass
        dynamicMass.setForecastTrajectory(forecast, largestMass);
    } catch (error) {
        console.error('❌ Forecast generation failed:', error);
        showErrorMessage('Forecast generation failed: ' + error.message);
    }
}

// Toggle forecast trajectory visibility
function toggleForecastTrajectory() {
    if (!app) return;
    
    // Find the first dynamic mass with a forecast trajectory
    const entities = Array.from(app.world.entities.values());
    const dynamicMass = entities.find(e => 
        e.constructor.name === 'DynamicMass' && 
        !e.destroyed && 
        e.forecastTrajectory
    );
    
    if (!dynamicMass) {
        console.log('❌ No forecast trajectory found to toggle');
        showErrorMessage('No forecast trajectory found. Press F to generate one first.');
        return;
    }
    
    dynamicMass.toggleForecastTrajectory();
    console.log(`🎯 Forecast trajectory visibility: ${dynamicMass.showForecastTrajectory ? 'ON' : 'OFF'}`);
}

// Show error message to user
function showErrorMessage(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-message';
    errorDiv.textContent = message;
    errorDiv.style.cssText = `
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        background: #ff4444;
        color: white;
        padding: 10px 20px;
        border-radius: 5px;
        z-index: 1000;
        font-family: monospace;
    `;
    document.body.appendChild(errorDiv);
    
    // Remove after 5 seconds
    setTimeout(() => {
        if (errorDiv.parentNode) {
            errorDiv.parentNode.removeChild(errorDiv);
        }
    }, 5000);
}

// Handle window resize
function handleResize() {
    if (app && app.resizeCanvas) {
        app.resizeCanvas();
    }
}

// Handle keyboard shortcuts
function handleKeydown(event) {
    if (!app) return;
    
    switch(event.key) {
        case ' ':
            event.preventDefault();
            if (app.isRunning) {
                app.pause();
            } else {
                app.resume();
            }
            break;
        case '+':
        case '=':
            event.preventDefault();
            app.zoomIn();
            break;
        case '-':
            event.preventDefault();
            app.zoomOut();
            break;
        case 'r':
        case 'R':
            event.preventDefault();
            app.stop();
            app.start();
            break;
        case 'Escape':
            event.preventDefault();
            app.camera.setMode('free');
            break;
        case 'f':
        case 'F':
            event.preventDefault();
            triggerForecast();
            break;
        case 't':
        case 'T':
            event.preventDefault();
            toggleForecastTrajectory();
            break;
    }
}

// Cleanup on page unload
function cleanup() {
    if (app) {
        app.destroy();
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', init);

// Handle window events
window.addEventListener('resize', handleResize);
window.addEventListener('keydown', handleKeydown);
window.addEventListener('beforeunload', cleanup);

// Export for debugging
window.TrajectorySimulator = {
    app,
    init,
    cleanup
};
