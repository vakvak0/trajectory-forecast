# Development Guidelines: Building Consistent and Structured Code

## 🎯 **Overview**

This document outlines best practices for building consistent, maintainable code that avoids integration issues and system inconsistencies. These guidelines help prevent bugs like the forecast engine integration issue we just fixed.

## 📋 **Table of Contents**

1. [System Architecture Principles](#system-architecture-principles)
2. [Code Organization Patterns](#code-organization-patterns)
3. [Integration Testing Strategies](#integration-testing-strategies)
4. [Debugging and Monitoring](#debugging-and-monitoring)
5. [Documentation Standards](#documentation-standards)
6. [Code Review Checklist](#code-review-checklist)

---

## 🏗️ **System Architecture Principles**

### **1. Single Source of Truth (SSOT)**

**❌ Bad: Multiple implementations of the same logic**
```javascript
// PhysicsEngine.js
calculateGravitationalForce(mass1, mass2) {
    return this.calculateGravitationalForceAtTime(mass1, mass2, this.currentTime);
}

// ForecastEngine.js  
calculateGravitationalForceAtTime(mass1, mass2, time) {
    // Different implementation!
    const distance = mass1.position.distanceTo(mass2.position);
    // ... different calculation
}
```

**✅ Good: Shared calculation logic**
```javascript
// ForceCalculator.js - Single source of truth
export class ForceCalculator {
    static calculateGravitationalForce(mass1, mass2, time, physicsEngine) {
        const mass1Position = mass1.position;
        let mass2Position;
        
        if (mass2 instanceof StaticTrajectoryMass) {
            mass2Position = mass2.getPositionAtTime(time - physicsEngine.currentTime, physicsEngine.currentTime);
        } else {
            mass2Position = mass2.position;
        }
        
        return this.calculateForceBetweenPositions(mass1Position, mass2Position, mass1.mass, mass2.mass, physicsEngine.gravitationalConstant);
    }
}

// PhysicsEngine.js
import { ForceCalculator } from './ForceCalculator.js';

calculateGravitationalForceAtTime(mass1, mass2, time) {
    return ForceCalculator.calculateGravitationalForce(mass1, mass2, time, this);
}

// ForecastEngine.js
import { ForceCalculator } from './ForceCalculator.js';

calculateGravitationalForceAtTime(mass1, mass2, time) {
    return ForceCalculator.calculateGravitationalForce(mass1, mass2, time, this.physicsEngine);
}
```

### **2. Interface Consistency**

**❌ Bad: Inconsistent method signatures**
```javascript
// PhysicsEngine
calculateGravitationalForce(mass1, mass2) { }

// ForecastEngine
calculateGravitationalForceAtTime(targetMass, forecastPhysics, currentTime) { }
```

**✅ Good: Consistent interfaces**
```javascript
// Base interface
interface ForceCalculator {
    calculateGravitationalForce(mass1: Mass, mass2: Mass, time?: number): Vector2D;
}

// PhysicsEngine
class PhysicsEngine implements ForceCalculator {
    calculateGravitationalForce(mass1, mass2, time = this.currentTime) {
        return ForceCalculator.calculateGravitationalForce(mass1, mass2, time, this);
    }
}

// ForecastEngine
class ForecastEngine implements ForceCalculator {
    calculateGravitationalForce(mass1, mass2, time = 0) {
        return ForceCalculator.calculateGravitationalForce(mass1, mass2, time, this.physicsEngine);
    }
}
```

### **3. Time-Aware Design**

**❌ Bad: Time-agnostic calculations**
```javascript
// Always uses current positions
getDistanceTo(other) {
    return this.position.distanceTo(other.position);
}
```

**✅ Good: Time-aware calculations**
```javascript
// Time-aware position calculation
getDistanceToAtTime(other, time) {
    const myPosition = this.getPositionAtTime(time);
    const otherPosition = other.getPositionAtTime(time);
    return myPosition.distanceTo(otherPosition);
}

// Backward compatibility
getDistanceTo(other) {
    return this.getDistanceToAtTime(other, this.currentTime);
}
```

---

## 📁 **Code Organization Patterns**

### **1. Layered Architecture**

```
src/
├── core/                    # Core business logic
│   ├── BaseEntity.js       # Base classes
│   ├── World.js            # World management
│   └── SimulationManager.js
├── physics/                 # Physics calculations
│   ├── PhysicsEngine.js   # Main physics engine
│   ├── ForceCalculator.js # Shared force calculations
│   ├── ForecastEngine.js  # Forecasting system
│   └── IntegrationEngine.js # Integration methods
├── utils/                 # Utility functions
│   ├── Vector2D.js
│   ├── MathUtils.js
│   └── Constants.js
└── types/                 # Type definitions
    ├── EntityTypes.js
    └── Interfaces.js
```

### **2. Dependency Injection Pattern**

**❌ Bad: Tight coupling**
```javascript
class PhysicsEngine {
    constructor() {
        this.forecastEngine = new ForecastEngine(this);
    }
    
    calculateForce(mass1, mass2) {
        // Direct dependency on ForecastEngine
        return this.forecastEngine.calculateForce(mass1, mass2);
    }
}
```

**✅ Good: Loose coupling with dependency injection**
```javascript
class PhysicsEngine {
    constructor(options = {}) {
        this.forceCalculator = options.forceCalculator || new DefaultForceCalculator();
        this.forecastEngine = options.forecastEngine || new ForecastEngine(this);
    }
    
    calculateForce(mass1, mass2, time) {
        return this.forceCalculator.calculateGravitationalForce(mass1, mass2, time, this);
    }
}

// Usage
const forceCalculator = new SharedForceCalculator();
const physicsEngine = new PhysicsEngine({ forceCalculator });
const forecastEngine = new ForecastEngine({ forceCalculator });
```

### **3. Configuration-Driven Design**

```javascript
// config/PhysicsConfig.js
export const PHYSICS_CONFIG = {
    forceCalculation: {
        method: 'timeAware',
        precision: 1e-6,
        enableLogging: DEBUG.FORCE_CALCULATIONS
    },
    integration: {
        method: 'rk4',
        timeStep: 0.1,
        adaptive: true
    },
    forecasting: {
        timeHorizon: 86400,
        stepCount: 1000,
        forceConsistency: true
    }
};

// PhysicsEngine.js
class PhysicsEngine {
    constructor(config = PHYSICS_CONFIG) {
        this.config = config;
        this.forceCalculator = new ForceCalculator(config.forceCalculation);
    }
}
```

---

## 🧪 **Integration Testing Strategies**

### **1. Cross-System Consistency Tests**

```javascript
// tests/integration/ForceConsistency.test.js
describe('Force Calculation Consistency', () => {
    test('PhysicsEngine and ForecastEngine produce identical forces', () => {
        const physicsEngine = new PhysicsEngine();
        const testMass = createTestMass();
        
        // Add masses to both systems
        physicsEngine.addMass(testMass);
        physicsEngine.addMass(createStaticMass());
        
        // Calculate forces using both systems
        const physicsForce = physicsEngine.calculateTotalForce(testMass);
        const forecast = physicsEngine.generateForecast(testMass, { timeHorizon: 1, stepCount: 1 });
        const forecastForce = forecast.forces[0].totalForce;
        
        // Assert consistency
        expect(physicsForce.distanceTo(forecastForce)).toBeLessThan(1e-6);
    });
    
    test('Trajectory consistency over time', () => {
        const physicsEngine = new PhysicsEngine();
        const testMass = createTestMass();
        
        // Generate forecast
        const forecast = physicsEngine.generateForecast(testMass, { 
            timeHorizon: 1000, 
            stepCount: 100 
        });
        
        // Simulate main physics
        for (let i = 0; i < 100; i++) {
            physicsEngine.update(10);
        }
        
        // Compare final positions
        const actualPosition = testMass.position;
        const forecastPosition = forecast.positions[forecast.positions.length - 1].position;
        
        expect(actualPosition.distanceTo(forecastPosition)).toBeLessThan(1000);
    });
});
```

### **2. Property-Based Testing**

```javascript
// tests/property/ForceCalculation.test.js
import { fc } from 'fast-check';

describe('Force Calculation Properties', () => {
    test('Force calculation is symmetric', () => {
        fc.assert(fc.property(
            fc.record({
                mass1: fc.record({ mass: fc.float({ min: 1e6, max: 1e12 }) }),
                mass2: fc.record({ mass: fc.float({ min: 1e6, max: 1e12 }) }),
                distance: fc.float({ min: 1e6, max: 1e12 })
            }),
            ({ mass1, mass2, distance }) => {
                const force1to2 = calculateGravitationalForce(mass1, mass2, distance);
                const force2to1 = calculateGravitationalForce(mass2, mass1, distance);
                
                // Forces should be equal in magnitude, opposite in direction
                expect(force1to2.magnitude()).toBeCloseTo(force2to1.magnitude());
                expect(force1to2.dot(force2to1)).toBeCloseTo(-force1to2.magnitude() * force2to1.magnitude());
            }
        ));
    });
});
```

### **3. Regression Testing**

```javascript
// tests/regression/ForceCalculationRegression.test.js
describe('Force Calculation Regression Tests', () => {
    test('Known good force calculations', () => {
        const testCases = [
            {
                name: 'Earth-Moon system',
                mass1: { mass: 5.97e24, position: { x: 0, y: 0 } },
                mass2: { mass: 7.34e22, position: { x: 3.84e8, y: 0 } },
                expectedForce: { x: 1.98e20, y: 0 }
            },
            // Add more known good cases
        ];
        
        testCases.forEach(({ name, mass1, mass2, expectedForce }) => {
            const actualForce = calculateGravitationalForce(mass1, mass2);
            expect(actualForce.x).toBeCloseTo(expectedForce.x, 1);
            expect(actualForce.y).toBeCloseTo(expectedForce.y, 1);
        });
    });
});
```

---

## 🔍 **Debugging and Monitoring**

### **1. Structured Logging**

```javascript
// utils/Logger.js
export class Logger {
    static logForceCalculation(context, mass1, mass2, time, result) {
        if (DEBUG.FORCE_CALCULATIONS) {
            console.log({
                type: 'force_calculation',
                context,
                mass1: { id: mass1.id, name: mass1.name, position: mass1.position },
                mass2: { id: mass2.id, name: mass2.name, position: mass2.position },
                time,
                result: { magnitude: result.magnitude(), direction: result.angle() },
                timestamp: Date.now()
            });
        }
    }
    
    static logSystemConsistency(physicsForce, forecastForce, difference) {
        if (difference.magnitude() > 1e-6) {
            console.warn({
                type: 'force_inconsistency',
                physicsForce: physicsForce.toJSON(),
                forecastForce: forecastForce.toJSON(),
                difference: difference.toJSON(),
                relativeError: difference.magnitude() / forecastForce.magnitude()
            });
        }
    }
}
```

### **2. Performance Monitoring**

```javascript
// utils/PerformanceMonitor.js
export class PerformanceMonitor {
    static measureForceCalculation(func, context) {
        const start = performance.now();
        const result = func();
        const end = performance.now();
        
        this.recordMetric('force_calculation_time', end - start, context);
        return result;
    }
    
    static recordMetric(name, value, context = {}) {
        if (DEBUG.PERFORMANCE_MONITORING) {
            console.log({
                type: 'performance_metric',
                name,
                value,
                context,
                timestamp: Date.now()
            });
        }
    }
}
```

### **3. Health Checks**

```javascript
// utils/HealthChecker.js
export class HealthChecker {
    static checkForceConsistency(physicsEngine) {
        const issues = [];
        
        for (const [id, mass] of physicsEngine.dynamicMasses) {
            const mainForce = physicsEngine.calculateTotalForce(mass);
            const forecast = physicsEngine.generateForecast(mass, { timeHorizon: 1, stepCount: 1 });
            const forecastForce = forecast.forces[0].totalForce;
            
            const difference = mainForce.subtract(forecastForce);
            if (difference.magnitude() > 1e-6) {
                issues.push({
                    type: 'force_inconsistency',
                    massId: id,
                    massName: mass.name,
                    difference: difference.magnitude(),
                    relativeError: difference.magnitude() / forecastForce.magnitude()
                });
            }
        }
        
        return issues;
    }
    
    static runHealthCheck(physicsEngine) {
        const issues = [
            ...this.checkForceConsistency(physicsEngine),
            ...this.checkPerformanceMetrics(physicsEngine),
            ...this.checkMemoryUsage(physicsEngine)
        ];
        
        if (issues.length > 0) {
            console.warn('Health check failed:', issues);
        }
        
        return issues;
    }
}
```

---

## 📚 **Documentation Standards**

### **1. API Documentation**

```javascript
/**
 * Calculates gravitational force between two masses at a specific time
 * 
 * @param {DynamicMass} mass1 - First mass object
 * @param {DynamicMass|StaticTrajectoryMass} mass2 - Second mass object
 * @param {number} time - Time at which to calculate the force (seconds)
 * @returns {Vector2D} Gravitational force vector in Newtons
 * 
 * @example
 * const force = physicsEngine.calculateGravitationalForceAtTime(earth, moon, 1000);
 * console.log(`Force magnitude: ${force.magnitude()} N`);
 * 
 * @throws {Error} When masses are too close (distance < TOLERANCE.POSITION)
 * 
 * @see {@link StaticTrajectoryMass.getPositionAtTime} for time-aware position calculation
 * @see {@link ForceCalculator.calculateGravitationalForce} for shared implementation
 */
calculateGravitationalForceAtTime(mass1, mass2, time) {
    // Implementation...
}
```

### **2. System Architecture Documentation**

```markdown
## Force Calculation System

### Overview
The force calculation system ensures consistent gravitational force calculations across the main physics engine and forecast engine.

### Components
- **ForceCalculator**: Shared calculation logic
- **PhysicsEngine**: Main simulation force calculations
- **ForecastEngine**: Forecast force calculations

### Data Flow
```
Mass Objects → ForceCalculator → Consistent Force Results
     ↓              ↓                    ↓
PhysicsEngine → Time-Aware → Main Simulation
ForecastEngine → Time-Aware → Forecast Trajectory
```

### Integration Points
- Both engines use the same ForceCalculator
- Time-aware position calculations for StaticTrajectoryMass
- Consistent force calculation methods
```

### **3. Decision Records**

```markdown
# ADR-001: Time-Aware Force Calculations

## Status
Accepted

## Context
The forecast engine and main physics engine were using different force calculation methods, causing trajectory divergence.

## Decision
Implement time-aware force calculations that use future positions for StaticTrajectoryMass objects.

## Consequences
- ✅ Consistent force calculations between engines
- ✅ Accurate forecast trajectories
- ✅ Backward compatibility maintained
- ⚠️ Slightly increased computational overhead
- ⚠️ More complex debugging required
```

---

## ✅ **Code Review Checklist**

### **Before Submitting Code**

- [ ] **Single Source of Truth**: Is this logic implemented in one place?
- [ ] **Interface Consistency**: Do similar methods have consistent signatures?
- [ ] **Time Awareness**: Are time-dependent calculations handled correctly?
- [ ] **Integration Tests**: Are there tests that verify cross-system consistency?
- [ ] **Documentation**: Is the API documented with examples?
- [ ] **Error Handling**: Are edge cases and errors handled gracefully?
- [ ] **Performance**: Are there performance implications?
- [ ] **Backward Compatibility**: Does this break existing functionality?

### **Review Questions**

1. **"What happens if this fails?"** - Error handling and edge cases
2. **"How does this integrate with other systems?"** - Cross-system dependencies
3. **"What are the performance implications?"** - Scalability and efficiency
4. **"Is this consistent with existing patterns?"** - Code style and architecture
5. **"How do we test this?"** - Testability and verification

### **Integration Review Checklist**

- [ ] **Force Calculations**: Are force calculations consistent across systems?
- [ ] **Time Handling**: Are time-dependent calculations handled uniformly?
- [ ] **Data Flow**: Is data flowing correctly between components?
- [ ] **State Management**: Are system states synchronized?
- [ ] **Error Propagation**: Do errors propagate correctly through the system?

---

## 🚀 **Implementation Roadmap**

### **Phase 1: Foundation (Week 1)**
- [ ] Create shared ForceCalculator class
- [ ] Implement time-aware position calculations
- [ ] Add basic integration tests

### **Phase 2: Integration (Week 2)**
- [ ] Update PhysicsEngine to use shared calculations
- [ ] Update ForecastEngine to use shared calculations
- [ ] Add comprehensive integration tests

### **Phase 3: Monitoring (Week 3)**
- [ ] Implement structured logging
- [ ] Add performance monitoring
- [ ] Create health check system

### **Phase 4: Documentation (Week 4)**
- [ ] Document all APIs
- [ ] Create architecture diagrams
- [ ] Write integration guides

---

## 📖 **Additional Resources**

- [System Design Patterns](./docs/SYSTEM_PATTERNS.md)
- [Testing Strategies](./docs/TESTING_STRATEGIES.md)
- [Performance Optimization](./docs/PERFORMANCE_GUIDE.md)
- [Debugging Techniques](./docs/DEBUGGING_GUIDE.md)

---

*This document is living and should be updated as the system evolves.*
