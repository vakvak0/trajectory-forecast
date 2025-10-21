/**
 * Renderer.js
 * 
 * MISSION: Responsible for drawing all visible entities in the simulation.
 * Works with Camera for view transformations and provides rendering
 * capabilities for the entire world state.
 */

import { Vector2D } from '../utils/Vector2D.js';
import { RENDERING, RENDER_LAYERS, DEBUG } from '../utils/Constants.js';
import { EntityType, RenderLayer } from '../types/EntityTypes.js';
import { InfoWindow } from './InfoWindow.js';

export class Renderer {
    constructor(options = {}) {
        this.canvas = options.canvas || null;
        this.ctx = null;
        this.camera = options.camera || null;
        
        // Rendering settings
        this.width = options.width || RENDERING.DEFAULT_CANVAS_WIDTH;
        this.height = options.height || RENDERING.DEFAULT_CANVAS_HEIGHT;
        this.backgroundColor = options.backgroundColor || RENDERING.BACKGROUND_COLOR;
        this.gridColor = options.gridColor || RENDERING.GRID_COLOR;
        this.gridSize = options.gridSize || RENDERING.GRID_SIZE;
        
        // Performance settings
        this.cullingEnabled = options.cullingEnabled !== false;
        this.lodEnabled = options.lodEnabled !== false;
        this.showGrid = options.showGrid !== false;
        this.showDebugInfo = options.showDebugInfo || DEBUG.SHOW_RENDER_DEBUG;
        
        // Rendering state
        this.frameCount = 0;
        this.lastFrameTime = 0;
        this.fps = 0;
        this.renderTime = 0;
        
        // Layer management
        this.layers = new Map();
        this.initializeLayers();
        
        // Celestial bodies interface
        this.celestialBodiesInterface = null;
        this.selectedEntity = null;
        this.lastEntitiesHash = null;
        this.cameraControls = {
            freeCameraBtn: null,
            followModeBtn: null
        };
        
        // Info window system
        this.infoWindow = new InfoWindow({
            container: document.body,
            updateFrequency: 0.5
        });
        
        // Initialize canvas if provided
        if (this.canvas) {
            this.initializeCanvas();
        }
    }

    initializeCanvas() {
        if (!this.canvas) return;
        
        this.ctx = this.canvas.getContext('2d');
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        
        // Set up high DPI support
        const dpr = window.devicePixelRatio || 1;
        const rect = this.canvas.getBoundingClientRect();
        
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.ctx.scale(dpr, dpr);
        
        this.width = rect.width;
        this.height = rect.height;
    }

    initializeLayers() {
        // Initialize rendering layers
        for (const [name, layer] of Object.entries(RenderLayer)) {
            this.layers.set(layer, []);
        }
    }

    setCanvas(canvas) {
        this.canvas = canvas;
        this.initializeCanvas();
    }

    setCamera(camera) {
        this.camera = camera;
    }

    setWorld(world) {
        this.world = world;
        this.infoWindow.setWorld(world);
    }

    setSize(width, height) {
        this.width = width;
        this.height = height;
        
        if (this.canvas) {
            this.canvas.width = width;
            this.canvas.height = height;
        }
    }

    // Main rendering method
    render(world) {
        if (!this.ctx || !this.camera) return;

        const startTime = performance.now();
        
        // Clear canvas
        this.clear();
        
        // Apply camera transformation
        this.camera.applyTransform(this.ctx);
        
        // Render background
        this.renderBackground();
        
        // Render grid if enabled
        if (this.showGrid) {
            this.renderGrid();
        }
        
        // Render entities by layer
        this.renderEntities(world);
        
        // Restore camera transformation
        this.camera.restoreTransform(this.ctx);
        
        // Render UI and debug info
        this.renderUI();
        
        if (this.showDebugInfo) {
            this.renderDebugInfo();
        }
        
        // Update performance metrics
        this.updatePerformanceMetrics(startTime);
    }

    clear() {
        this.ctx.fillStyle = this.backgroundColor;
        this.ctx.fillRect(0, 0, this.width, this.height);
    }

    renderBackground() {
        // Render space background with stars
        this.ctx.fillStyle = this.backgroundColor;
        this.ctx.fillRect(0, 0, this.width, this.height);
        
        // Add some star field effect
        this.renderStarField();
    }

    renderStarField() {
        const viewBounds = this.camera.getViewBounds();
        // Use a fixed star count that doesn't depend on view bounds size
        // This ensures stars are always visible regardless of zoom level
        const starCount = 150;
        
        this.ctx.fillStyle = 'white';
        this.ctx.globalAlpha = 0.8;
        
        for (let i = 0; i < starCount; i++) {
            const x = viewBounds.min.x + Math.random() * viewBounds.size.x;
            const y = viewBounds.min.y + Math.random() * viewBounds.size.y;
            const size = Math.random() * 2;
            
            this.ctx.beginPath();
            this.ctx.arc(x, y, size, 0, Math.PI * 2);
            this.ctx.fill();
        }
        
        this.ctx.globalAlpha = 1.0;
    }

    renderGrid() {
        const viewBounds = this.camera.getViewBounds();
        const zoom = this.camera.getZoomLevel();
        
        // Only show grid if zoomed in enough
        if (zoom < 0.1) return;
        
        const gridSpacing = this.gridSize;
        const startX = Math.floor(viewBounds.min.x / gridSpacing) * gridSpacing;
        const startY = Math.floor(viewBounds.min.y / gridSpacing) * gridSpacing;
        const endX = viewBounds.max.x;
        const endY = viewBounds.max.y;
        
        this.ctx.strokeStyle = this.gridColor;
        this.ctx.lineWidth = 1 / zoom;
        this.ctx.globalAlpha = Math.min(1, zoom * 2);
        
        // Vertical lines
        for (let x = startX; x <= endX; x += gridSpacing) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, startY);
            this.ctx.lineTo(x, endY);
            this.ctx.stroke();
        }
        
        // Horizontal lines
        for (let y = startY; y <= endY; y += gridSpacing) {
            this.ctx.beginPath();
            this.ctx.moveTo(startX, y);
            this.ctx.lineTo(endX, y);
            this.ctx.stroke();
        }
        
        this.ctx.globalAlpha = 1.0;
    }

    renderEntities(world) {
        if (!world || !world.entities) return;
        
        // Get all entities and sort by render layer
        const entities = Array.from(world.entities.values());
        entities.sort((a, b) => (a.renderLayer || RenderLayer.ENTITIES) - (b.renderLayer || RenderLayer.ENTITIES));
        
        for (const entity of entities) {
            if (this.shouldRenderEntity(entity)) {
                this.renderEntity(entity);
            }
        }
    }

    shouldRenderEntity(entity) {
        if (!entity || entity.destroyed || entity.status !== 'active') {
            return false;
        }
        
        // Culling check
        if (this.cullingEnabled && this.camera) {
            const worldPos = entity.getWorldPosition();
            return this.camera.isInView(worldPos, 100); // 100px margin
        }
        
        return true;
    }

    renderEntity(entity) {
        if (!entity.render) return;
        
        try {
            entity.render(this.ctx, this.camera, this.world);
        } catch (error) {
            console.error(`Error rendering entity ${entity.name}:`, error);
        }
    }

    renderUI() {
        // Render UI elements that are not affected by camera transformation
        // This would include HUD elements, menus, etc.
    }

    renderDebugInfo() {
        if (!this.showDebugInfo) return;
        
        this.ctx.save();
        this.ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset transform for UI
        
        const debugInfo = [
            `FPS: ${this.fps.toFixed(1)}`,
            `Frame: ${this.frameCount}`,
            `Render Time: ${this.renderTime.toFixed(2)}ms`,
            `Camera Zoom: ${this.camera.getZoomLevel()}`,
            `Camera Pos: (${this.camera.getPosition().x.toFixed(0)}, ${this.camera.getPosition().y.toFixed(0)})`
        ];
        
        this.ctx.fillStyle = 'white';
        this.ctx.font = '12px monospace';
        this.ctx.textAlign = 'left';
        this.ctx.textBaseline = 'top';
        
        debugInfo.forEach((line, index) => {
            this.ctx.fillText(line, 10, this.height - 100 + index * 15);
        });
        
        this.ctx.restore();
    }

    updatePerformanceMetrics(startTime) {
        const currentTime = performance.now();
        this.renderTime = currentTime - startTime;
        
        this.frameCount++;
        
        if (this.lastFrameTime === 0) {
            this.lastFrameTime = currentTime;
        }
        
        // Calculate FPS every second
        if (currentTime - this.lastFrameTime >= 1000) {
            this.fps = this.frameCount * 1000 / (currentTime - this.lastFrameTime);
            this.frameCount = 0;
            this.lastFrameTime = currentTime;
        }
    }

    // Utility methods
    worldToScreen(worldPos) {
        if (!this.camera) return worldPos;
        return this.camera.worldToScreen(worldPos);
    }

    screenToWorld(screenPos) {
        if (!this.camera) return screenPos;
        return this.camera.screenToWorld(screenPos);
    }

    // Rendering helpers
    drawCircle(center, radius, color = 'white', fill = true) {
        this.ctx.beginPath();
        this.ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
        
        if (fill) {
            this.ctx.fillStyle = color;
            this.ctx.fill();
        } else {
            this.ctx.strokeStyle = color;
            this.ctx.stroke();
        }
    }

    drawLine(start, end, color = 'white', width = 1) {
        this.ctx.beginPath();
        this.ctx.moveTo(start.x, start.y);
        this.ctx.lineTo(end.x, end.y);
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = width;
        this.ctx.stroke();
    }

    drawText(text, position, color = 'white', size = 12) {
        this.ctx.fillStyle = color;
        this.ctx.font = `${size}px monospace`;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText(text, position.x, position.y);
    }

    // Performance methods
    getFPS() {
        return this.fps;
    }

    getRenderTime() {
        return this.renderTime;
    }

    // Celestial Bodies Interface Methods
    initializeCelestialBodiesInterface() {
        console.log('🌍 Initializing celestial bodies interface in renderer...');
        
        // Get the celestial bodies container
        const container = document.getElementById('celestial-bodies-list');
        if (!container) {
            console.warn('Celestial bodies container not found');
            return;
        }
        
        // Set up camera controls
        this.setupCameraControls();
        
        // Initialize with empty interface - will be populated when world is available
        this.createCelestialBodiesInterface(container, {});
        
        console.log('✅ Celestial bodies interface initialized in renderer');
    }

    updateCelestialBodiesInterface(world) {
        if (!world || !world.entities) return;
        
        // Get the celestial bodies container
        const container = document.getElementById('celestial-bodies-list');
        if (!container) return;
        
        // Create a simple hash based only on entity IDs and types (not all properties)
        const entityIds = Array.from(world.entities.keys()).sort();
        const currentHash = entityIds.join(',');
        
        // Only update if entity list has actually changed (added/removed entities)
        if (this.lastEntitiesHash !== currentHash) {
            this.lastEntitiesHash = currentHash;
            
            // Group entities by type
            const entitiesByType = this.groupEntitiesByType(world);
            
            // Create or update the interface
            this.createCelestialBodiesInterface(container, entitiesByType);
        }
    }

    groupEntitiesByType(world) {
        const groups = {
            'stars': [],
            'planets': [],
            'ships': []
        };
        
        // Get all entities from the world and group them by their type
        for (const [id, entity] of world.entities) {
            switch (entity.type) {
                case EntityType.STAR:
                    groups.stars.push(entity);
                    break;
                case EntityType.PLANET:
                    groups.planets.push(entity);
                    break;
                case EntityType.SHIP:
                    groups.ships.push(entity);
                    break;
                default:
                    break;
            }
        }
        
        // Remove empty groups
        Object.keys(groups).forEach(key => {
            if (groups[key].length === 0) {
                delete groups[key];
            }
        });
        
        return groups;
    }

    createCelestialBodiesInterface(container, entitiesByType) {
        container.innerHTML = '';
        
        // Define type display information
        const typeInfo = {
            'stars': { name: 'Stars', icon: '☀️', color: '#FFD700' },
            'planets': { name: 'Planets', icon: '🪐', color: '#00d4ff' },
            'ships': { name: 'Ships', icon: '🚀', color: '#00ff00' }
        };
        
        // Create groups for each type
        Object.entries(entitiesByType).forEach(([type, entities]) => {
            const typeData = typeInfo[type] || { name: type.charAt(0).toUpperCase() + type.slice(1), icon: '🔹', color: '#ffffff' };
            
            const groupElement = this.createGroupElement(type, typeData, entities);
            container.appendChild(groupElement);
        });
    }

    createGroupElement(type, typeData, entities) {
        const groupDiv = document.createElement('div');
        groupDiv.className = 'body-group';
        groupDiv.dataset.type = type;
        
        // Group header
        const header = document.createElement('div');
        header.className = 'group-header';
        header.innerHTML = `
            <span>${typeData.icon} ${typeData.name} (${entities.length})</span>
            <span class="group-toggle">▶</span>
        `;
        
        // Group content
        const content = document.createElement('div');
        content.className = 'group-content';
        
        // Add entities to the group
        entities.forEach(entity => {
            const itemElement = this.createEntityItemElement(entity);
            content.appendChild(itemElement);
        });
        
        // Toggle functionality
        header.addEventListener('click', () => {
            const isExpanded = content.classList.contains('expanded');
            content.classList.toggle('expanded');
            header.querySelector('.group-toggle').classList.toggle('expanded');
        });
        
        groupDiv.appendChild(header);
        groupDiv.appendChild(content);
        
        return groupDiv;
    }

    createEntityItemElement(entity) {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'body-item';
        itemDiv.dataset.entityId = entity.id;
        
        // Get entity icon based on name
        const icon = this.getEntityIcon(entity.name);
        
        itemDiv.innerHTML = `
            <div class="body-name">
                <span class="body-icon">${icon}</span>
                <span>${entity.name}</span>
                <span class="body-type">${entity.type}</span>
            </div>
        `;
        
        // Add click handler for selection
        itemDiv.addEventListener('click', () => {
            this.selectEntity(entity);
        });
        
        return itemDiv;
    }

    getEntityIcon(name) {
        const iconMap = {
            'Sun': '☀️',
            'Mercury': '☿️',
            'Venus': '♀️',
            'Earth': '🌍',
            'Mars': '♂️',
            'Jupiter': '♃',
            'Moon': '🌙',
            'Saturn': '♄',
            'Uranus': '♅',
            'Neptune': '♆'
        };
        
        return iconMap[name] || '🔹';
    }

    selectEntity(entity) {
        console.log(`🎯 Selecting entity: ${entity.name}`);
        
        // Remove previous selection
        document.querySelectorAll('.body-item.selected').forEach(item => {
            item.classList.remove('selected');
        });
        
        // Add selection to current item
        const itemElement = document.querySelector(`[data-entity-id="${entity.id}"]`);
        if (itemElement) {
            itemElement.classList.add('selected');
        }
        
        // Store selected entity
        this.selectedEntity = entity;
        
        // Show info window for selected entity
        this.infoWindow.show(entity, this.world);
        
        // Set camera to follow this entity with 1-second movement
        if (this.camera) {
            this.camera.setTarget(entity);
            this.camera.setMode('follow');
            this.camera.setAggressiveFollow(); // Start 1-second movement to target
            
            this.camera.setZoom(1/entity.radius * 100); // Closer zoom for the sun
        }
        
        // Update camera controls
        this.updateCameraControls('follow');
        
        console.log(`📷 Camera moving to ${entity.name} in 1 second`);
    }

    setupCameraControls() {
        this.cameraControls.freeCameraBtn = document.getElementById('free-camera');
        this.cameraControls.followModeBtn = document.getElementById('follow-mode');
        
        if (this.cameraControls.freeCameraBtn) {
            this.cameraControls.freeCameraBtn.addEventListener('click', () => {
                if (this.camera) {
                    this.camera.setTarget(null);
                    this.camera.setMode('free');
                }
                this.updateCameraControls('free');
                console.log('📷 Camera set to free mode');
            });
        }
        
        if (this.cameraControls.followModeBtn) {
            this.cameraControls.followModeBtn.addEventListener('click', () => {
                if (this.selectedEntity && this.camera) {
                    this.camera.setTarget(this.selectedEntity);
                    this.camera.setMode('follow');
                    this.camera.setAggressiveFollow(); // Start 1-second movement to target
                    this.updateCameraControls('follow');
                    console.log(`📷 Camera moving to ${this.selectedEntity.name} in 1 second`);
                } else {
                    console.log('⚠️ No entity selected for follow mode');
                }
            });
        }
    }

    updateCameraControls(mode) {
        if (this.cameraControls.freeCameraBtn && this.cameraControls.followModeBtn) {
            // Remove active class from both
            this.cameraControls.freeCameraBtn.classList.remove('active');
            this.cameraControls.followModeBtn.classList.remove('active');
            
            // Add active class to current mode
            if (mode === 'free') {
                this.cameraControls.freeCameraBtn.classList.add('active');
            } else if (mode === 'follow') {
                this.cameraControls.followModeBtn.classList.add('active');
            }
        }
    }

    getFrameCount() {
        return this.frameCount;
    }

    // Info Window System - delegated to InfoWindow class

    // Cleanup
    destroy() {
        this.infoWindow.destroy();
        this.ctx = null;
        this.canvas = null;
        this.camera = null;
        this.layers.clear();
    }
}
