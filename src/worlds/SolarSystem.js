/**
 * SolarSystem.js
 * 
 * MISSION: Configuration for full solar system environment.
 * Defines the complete solar system with all planets and moons.
 */

import { Vector2D } from '../utils/Vector2D.js';
import { EntityType } from '../types/EntityTypes.js';

export const SolarSystem = {
    name: 'Solar System',
    
    // World configuration
    world: {
        name: 'Solar System',
        timeScale: 1.0,
        integrationMethod: 'euler',
        timeStep: 0.016, // ~60 FPS
        enableGravity: true,
        enableCollisionDetection: false,
        physicsDebugEnabled: true
    },
    
    // Camera configuration
    camera: {
        name: 'Main Camera',
        position: new Vector2D(0, 0),
        zoom: 1e-10, // Zoom to show solar system (Neptune at ~4.5e12m should be visible)
    },
    
    // Environment entities
    entities: {
        sun: {
            name: 'Sun',
            type: EntityType.STAR,
            position: new Vector2D(0, 0),
            mass: 1.989e30, // Solar mass in kg
            color: '#FFD700',
            visualRadius: 6.96e8, // Real solar radius: 696,000 km
            isStatic: true
        },
        
        mercury: {
            name: 'Mercury',
            type: EntityType.PLANET,
            mass: 3.301e23, // Real mass in kg
            color: '#8C7853',
            visualRadius: 2.439e6, // Real Mercury radius: 2,439 km
            orbit: {
                center: 'sun',
                radius: 5.79e10, // 0.387 AU in meters
                period: 7.6e6, // 88 days in seconds
                phase: 0,
                direction: 1
            }
        },
        
        venus: {
            name: 'Venus',
            type: EntityType.PLANET,
            mass: 4.867e24, // Real mass in kg
            color: '#FFC649',
            visualRadius: 6.052e6, // Real Venus radius: 6,052 km
            orbit: {
                center: 'sun',
                radius: 1.08e11, // 0.723 AU in meters
                period: 1.94e7, // 225 days in seconds
                phase: Math.PI / 3,
                direction: 1
            }
        },
        
        earth: {
            name: 'Earth',
            type: EntityType.PLANET,
            mass: 5.972e24, // Real mass in kg
            color: '#6B93D6',
            visualRadius: 6.371e6, // Real Earth radius: 6,371 km
            orbit: {
                center: 'sun',
                radius: 1.496e11, // 1 AU in meters
                period: 3.16e7, // 365 days in seconds
                phase: Math.PI / 2,
                direction: 1
            }
        },
        
        moon: {
            name: 'Moon',
            type: EntityType.PLANET,
            mass: 7.342e22, // Real Moon mass in kg
            color: '#C0C0C0', // Silver color
            visualRadius: 1.737e6, // Real Moon radius: 1,737 km
            orbit: {
                center: 'earth', // Reference to Earth
                radius: 3.84e8, // Real lunar distance: 384,400 km
                period: 2.36e6, // Real lunar orbital period: 27.3 days
                phase: 0,
                direction: 1 // Counterclockwise
            }
        },
        
        mars: {
            name: 'Mars',
            type: EntityType.PLANET,
            mass: 6.417e23, // Real mass in kg
            color: '#CD5C5C',
            visualRadius: 3.390e6, // Real Mars radius: 3,390 km
            orbit: {
                center: 'sun',
                radius: 2.28e11, // 1.524 AU in meters
                period: 5.94e7, // 687 days in seconds
                phase: Math.PI,
                direction: 1
            }
        },
        
        jupiter: {
            name: 'Jupiter',
            type: EntityType.PLANET,
            mass: 1.898e27, // Real mass in kg
            color: '#D8CA9D',
            visualRadius: 6.991e7, // Real Jupiter radius: 69,911 km
            orbit: {
                center: 'sun',
                radius: 7.78e11, // 5.203 AU in meters
                period: 3.74e8, // 11.86 years in seconds
                phase: Math.PI * 1.5,
                direction: 1
            }
        },
        
        saturn: {
            name: 'Saturn',
            type: EntityType.PLANET,
            mass: 5.683e26, // Real mass in kg
            color: '#D8CA9D',
            visualRadius: 5.823e7, // Real Saturn radius: 58,232 km
            orbit: {
                center: 'sun',
                radius: 1.43e12, // 9.537 AU in meters
                period: 9.29e8, // 29.46 years in seconds
                phase: Math.PI * 2,
                direction: 1
            }
        },
        
        uranus: {
            name: 'Uranus',
            type: EntityType.PLANET,
            mass: 8.681e25, // Real mass in kg
            color: '#4FD0E7',
            visualRadius: 2.536e7, // Real Uranus radius: 25,362 km
            orbit: {
                center: 'sun',
                radius: 2.87e12, // 19.19 AU in meters
                period: 2.65e9, // 84.01 years in seconds
                phase: Math.PI * 3,
                direction: 1
            }
        },
        
        neptune: {
            name: 'Neptune',
            type: EntityType.PLANET,
            mass: 1.024e26, // Real mass in kg
            color: '#4B70DD',
            visualRadius: 2.462e7, // Real Neptune radius: 24,622 km
            orbit: {
                center: 'sun',
                radius: 4.50e12, // 30.07 AU in meters
                period: 5.20e9, // 164.8 years in seconds
                phase: Math.PI * 4,
                direction: 1
            }
        },
        
        pluto: {
            name: 'Pluto',
            type: EntityType.PLANET,
            mass: 1.303e22, // Real mass in kg
            color: '#D8CA9D',
            visualRadius: 1.188e6, // Real Pluto radius: 1,188 km
            orbit: {
                center: 'sun',
                radius: 5.91e12, // 39.48 AU in meters
                period: 7.82e9, // 248 years in seconds
                phase: Math.PI * 5,
                direction: 1
            }
        }
    }
};
