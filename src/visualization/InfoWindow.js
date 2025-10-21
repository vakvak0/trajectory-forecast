/**
 * InfoWindow.js
 * 
 * MISSION: Manages the collapsible info window system for displaying entity information.
 * Provides a draggable, collapsible window that shows detailed information about selected entities.
 */

export class InfoWindow {
    constructor(options = {}) {
        this.container = options.container || document.body;
        this.updateFrequency = options.updateFrequency || 0.5; // Update every 0.5 seconds
        
        // Window state
        this.window = null;
        this.visible = false;
        this.selectedEntity = null;
        this.world = null;
        
        // Update tracking
        this.lastContent = null;
        this.updateInterval = 0;
        
        // Drag system
        this.isDragging = false;
        this.dragOffset = { x: 0, y: 0 };
    }

    setWorld(world) {
        this.world = world;
    }

    show(entity, world = null) {
        if (!entity) return;
        
        // Hide existing window
        this.hide();
        
        // Store references
        this.selectedEntity = entity;
        this.world = world || this.world;
        
        // Create window
        this.createWindow(entity);
        this.visible = true;
    }

    hide() {
        if (this.window) {
            this.window.remove();
            this.window = null;
        }
        this.visible = false;
        this.selectedEntity = null;
    }

    createWindow(entity) {
        const content = entity.getInfoWindowContent ? entity.getInfoWindowContent(this.world) : entity.getInfoWindowContent();
        
        // Create the window container
        this.window = document.createElement('div');
        this.window.className = 'entity-info-window';
        this.window.innerHTML = `
            <div class="info-header">
                <h3>${content.title}</h3>
                <button class="info-close-btn">&times;</button>
            </div>
            <div class="info-content">
                ${this.renderContent(content)}
            </div>
        `;
        
        // Add styles
        this.addStyles();
        
        // Add to container
        this.container.appendChild(this.window);
        
        // Add event listeners
        this.setupEvents();
    }

    renderContent(content) {
        let html = '';
        
        // Basic info section
        html += '<div class="info-section basic-info">';
        html += '<h4>Basic Information</h4>';
        html += '<div class="info-grid">';
        content.basicInfo.forEach(item => {
            html += `
                <div class="info-item">
                    <span class="info-label">${item.label}:</span>
                    <span class="info-value">${item.value}</span>
                </div>
            `;
        });
        html += '</div></div>';
        
        // Additional sections
        content.sections.forEach(section => {
            html += `<div class="info-section collapsible">`;
            html += `<div class="section-header">`;
            html += `<h4>${section.title}</h4>`;
            html += `<span class="section-toggle">▼</span>`;
            html += `</div>`;
            html += `<div class="section-content">`;
            html += '<div class="info-grid">';
            section.items.forEach(item => {
                html += `
                    <div class="info-item">
                        <span class="info-label">${item.label}:</span>
                        <span class="info-value">${item.value}</span>
                    </div>
                `;
            });
            html += '</div></div></div>';
        });
        
        return html;
    }

    addStyles() {
        if (document.getElementById('entity-info-styles')) return;
        
        const style = document.createElement('style');
        style.id = 'entity-info-styles';
        style.textContent = `
            .entity-info-window {
                position: absolute;
                top: 20px;
                right: 20px;
                width: 350px;
                max-height: 80vh;
                background: rgba(0, 0, 0, 0.9);
                border: 2px solid #00ff00;
                border-radius: 8px;
                color: #ffffff;
                font-family: 'Courier New', monospace;
                font-size: 12px;
                z-index: 1000;
                overflow: hidden;
                box-shadow: 0 4px 20px rgba(0, 255, 0, 0.3);
            }
            
            .info-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 10px 15px;
                background: rgba(0, 255, 0, 0.1);
                border-bottom: 1px solid #00ff00;
                cursor: move;
                user-select: none;
            }
            
            .info-header:hover {
                background: rgba(0, 255, 0, 0.2);
            }
            
            .info-header.dragging {
                background: rgba(0, 255, 0, 0.3);
            }
            
            .info-header h3 {
                margin: 0;
                color: #00ff00;
                font-size: 14px;
            }
            
            .info-close-btn {
                background: none;
                border: 1px solid #00ff00;
                color: #00ff00;
                cursor: pointer;
                padding: 2px 8px;
                border-radius: 3px;
                font-size: 16px;
                line-height: 1;
            }
            
            .info-close-btn:hover {
                background: #00ff00;
                color: #000000;
            }
            
            .info-content {
                max-height: 60vh;
                overflow-y: auto;
                padding: 10px;
            }
            
            .info-section {
                margin-bottom: 15px;
            }
            
            .info-section h4 {
                margin: 0 0 8px 0;
                color: #00ff00;
                font-size: 13px;
                border-bottom: 1px solid #333;
                padding-bottom: 3px;
            }
            
            .section-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                cursor: pointer;
                padding: 5px 0;
            }
            
            .section-header:hover {
                background: rgba(0, 255, 0, 0.1);
            }
            
            .section-toggle {
                color: #00ff00;
                font-size: 12px;
                transition: transform 0.2s;
            }
            
            .section-content {
                max-height: 0;
                overflow: hidden;
                transition: max-height 0.3s ease;
            }
            
            .section-content.expanded {
                max-height: 500px;
            }
            
            .section-toggle.expanded {
                transform: rotate(180deg);
            }
            
            .info-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 5px;
            }
            
            .info-item {
                display: flex;
                flex-direction: column;
                padding: 3px 0;
            }
            
            .info-label {
                color: #888;
                font-weight: bold;
                font-size: 12px;
                margin-bottom: 2px;
            }
            
            .info-value {
                color: #ffffff;
                font-size: 13px;
                word-break: break-all;
            }
            
            .basic-info .info-grid {
                grid-template-columns: 1fr;
            }
            
            .basic-info .info-item {
                flex-direction: row;
                justify-content: space-between;
                border-bottom: 1px solid #333;
                padding: 5px 0;
            }
            
            .basic-info .info-label {
                margin-bottom: 0;
            }
        `;
        
        document.head.appendChild(style);
    }

    setupEvents() {
        if (!this.window) return;
        
        // Close button
        const closeBtn = this.window.querySelector('.info-close-btn');
        closeBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent triggering drag
            this.hide();
        });
        
        // Drag functionality
        const header = this.window.querySelector('.info-header');
        if (header) {
            this.setupDragEvents(header);
        }
        
        // Collapsible sections
        const sectionHeaders = this.window.querySelectorAll('.section-header');
        sectionHeaders.forEach(header => {
            header.addEventListener('click', () => {
                const content = header.nextElementSibling;
                const toggle = header.querySelector('.section-toggle');
                
                content.classList.toggle('expanded');
                toggle.classList.toggle('expanded');
            });
        });
    }

    setupDragEvents(header) {
        let startX, startY, initialX, initialY;
        
        const startDrag = (e) => {
            // Only start drag if clicking on the header itself, not buttons
            if (e.target.classList.contains('info-close-btn')) {
                return;
            }
            
            this.isDragging = true;
            header.classList.add('dragging');
            
            // Get initial mouse position
            startX = e.clientX;
            startY = e.clientY;
            
            // Get initial window position
            const rect = this.window.getBoundingClientRect();
            initialX = rect.left;
            initialY = rect.top;
            
            // Store offset for smooth dragging
            this.dragOffset.x = startX - initialX;
            this.dragOffset.y = startY - initialY;
            
            // Prevent text selection during drag
            e.preventDefault();
        };
        
        const drag = (e) => {
            if (!this.isDragging) return;
            
            e.preventDefault();
            
            // Calculate new position
            const newX = e.clientX - this.dragOffset.x;
            const newY = e.clientY - this.dragOffset.y;
            
            // Apply position
            this.window.style.left = newX + 'px';
            this.window.style.top = newY + 'px';
            this.window.style.right = 'auto'; // Remove right positioning
        };
        
        const stopDrag = (e) => {
            if (!this.isDragging) return;
            
            this.isDragging = false;
            header.classList.remove('dragging');
        };
        
        // Mouse events
        header.addEventListener('mousedown', startDrag);
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', stopDrag);
        
        // Touch events for mobile support
        header.addEventListener('touchstart', (e) => {
            e.preventDefault();
            const touch = e.touches[0];
            startDrag({
                clientX: touch.clientX,
                clientY: touch.clientY,
                target: e.target,
                preventDefault: () => e.preventDefault()
            });
        });
        
        document.addEventListener('touchmove', (e) => {
            if (!this.isDragging) return;
            e.preventDefault();
            const touch = e.touches[0];
            drag({
                clientX: touch.clientX,
                clientY: touch.clientY,
                preventDefault: () => e.preventDefault()
            });
        });
        
        document.addEventListener('touchend', stopDrag);
    }

    updateIfNeeded(entity, dt) {
        if (!this.visible || this.selectedEntity !== entity) {
            return;
        }
        
        // Only update at specified intervals, not every frame
        this.updateInterval += dt;
        if (this.updateInterval < this.updateFrequency) {
            return;
        }
        
        // Reset the interval
        this.updateInterval = 0;
        
        // Get current content
        const currentContent = entity.getInfoWindowContent ? entity.getInfoWindowContent(this.world) : entity.getInfoWindowContent();
        
        // Check if content has actually changed
        const contentChanged = this.hasContentChanged(currentContent);
        
        if (contentChanged) {
            // Only update the window if content has changed
            this.updateContent(currentContent);
        }
    }

    hasContentChanged(newContent) {
        if (!this.lastContent) {
            this.lastContent = newContent;
            return true; // First time, always update
        }
        
        // Simple comparison - check if basic info values have changed
        const oldBasic = this.lastContent.basicInfo;
        const newBasic = newContent.basicInfo;
        
        if (oldBasic.length !== newBasic.length) {
            this.lastContent = newContent;
            return true;
        }
        
        for (let i = 0; i < oldBasic.length; i++) {
            if (oldBasic[i].value !== newBasic[i].value) {
                this.lastContent = newContent;
                return true;
            }
        }
        
        return false;
    }

    updateContent(content) {
        if (!this.window) return;
        
        // Preserve expanded state of sections before updating
        const expandedSections = this.getExpandedSections();
        
        // Update the content without recreating the entire window
        const contentElement = this.window.querySelector('.info-content');
        if (contentElement) {
            contentElement.innerHTML = this.renderContent(content);
            this.setupEvents(); // Re-setup events for new content
            
            // Restore expanded state
            this.restoreExpandedSections(expandedSections);
        }
    }

    getExpandedSections() {
        if (!this.window) return [];
        
        const expandedSections = [];
        const sectionHeaders = this.window.querySelectorAll('.section-header');
        
        sectionHeaders.forEach((header, index) => {
            const content = header.nextElementSibling;
            const toggle = header.querySelector('.section-toggle');
            
            if (content && content.classList.contains('expanded')) {
                expandedSections.push(index);
            }
        });
        
        return expandedSections;
    }

    restoreExpandedSections(expandedSections) {
        if (!this.window || !expandedSections) return;
        
        const sectionHeaders = this.window.querySelectorAll('.section-header');
        
        expandedSections.forEach(sectionIndex => {
            if (sectionIndex < sectionHeaders.length) {
                const header = sectionHeaders[sectionIndex];
                const content = header.nextElementSibling;
                const toggle = header.querySelector('.section-toggle');
                
                if (content && toggle) {
                    content.classList.add('expanded');
                    toggle.classList.add('expanded');
                }
            }
        });
    }

    // Public API
    isVisible() {
        return this.visible;
    }

    getSelectedEntity() {
        return this.selectedEntity;
    }

    // Cleanup
    destroy() {
        this.hide();
        this.container = null;
        this.world = null;
    }
}
