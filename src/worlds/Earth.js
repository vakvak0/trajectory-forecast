/**
 * Earth.js
 * 
 * MISSION: Configuration for Earth-Moon system environment.
 * Defines the Earth-Moon system with Earth at center, Moon orbiting, and spacecraft.
 */

import { Vector2D } from '../utils/Vector2D.js';
import { EntityType } from '../types/EntityTypes.js';

export const EarthEnvironmentConfig = {
    name: 'Earth-Moon System',
    
    // World configuration
    world: {
        name: 'Earth-Moon System',
        timeScale: 1.0,
        integrationMethod: 'euler',
        timeStep: 0.016, // ~60 FPS
        enableGravity: true,
        enableCollisionDetection: false,
        physicsDebugEnabled: true
    },
    
    // Camera configuration
    camera: {
        name: 'Earth Camera',
        position: new Vector2D(0, 0),
        zoom: 1e-6, // Zoom to show Earth-Moon system (Moon at ~3.84e8m should be visible)
    },
    
    // Environment entities
    entities: {
        earth: {
            name: 'Earth',
            type: EntityType.PLANET,
            mass: 5.972e24, // Earth mass in kg
            radius: 6.371e6, // Earth radius: 6,371 km
            color: '#6B93D6',
        },
        
        moon: {
            name: 'Moon',
            type: EntityType.PLANET,
            mass: 7.342e23, // Moon mass in kg
            radius: 1.737e6, // Moon radius: 1,737 km
            color: '#C0C0C0', // Silver color
            trajectoryType: 'circular',
            center: new Vector2D(0, 0), // Will be updated to Earth's position
            period: 2.36e6, // Lunar orbital period: 27.3 days in seconds
            orbitRadius: 3.84e8, // Lunar distance: 384,400 km
            phase: 2.375,
            direction: 1, // Counterclockwise
            dynamicCenter: true,
            centerEntity: 'earth' // Reference to Earth entity
        },
        
        spacecraft: {
            name: 'Spacecraft',
            position: new Vector2D(6.371e6 + 500000, 0),
            //velocity: new Vector2D(0, 7600),
            velocity: new Vector2D(0, 10805),
            radius: 5, // 5 meter physical radius
            type: EntityType.SHIP,
            mass: 1000, // 1 ton spacecraft
            color: '#FF6B6B',
            forecastRelativeTo: 'moon',
        }
    }
};
