Architecture Description for Space Simulation Engine (JavaScript)

Overview:
The simulation engine represents a virtual universe containing various entities (masses, ships, cameras, etc.) managed by a central World class.
Each entity is modular and can be attached or removed from the world at runtime.

Core Components
1. World

Central manager that updates all entities each frame.

Handles time progression, physics updates, and rendering hooks.

Stores all objects in separate lists (e.g., staticMasses, controlledMasses, cameras, etc.).

Provides methods:

addEntity(entity)

removeEntity(entity)

update(dt)

render(ctx)

2. BaseEntity

Abstract base for all entities in the world.

Properties:

id, name

position, velocity, mass

parent (for hierarchical relationships, e.g., Earth → Moon)

Methods:

update(dt)

render(ctx)

getWorldPosition()

3. Mass

Extends BaseEntity.

Can be predefined trajectory mass or controlled mass.

Types:

StaticMass: e.g., Sun — no velocity or gravitational effects.

PredefinedTrajectoryMass: follows mathematical or scripted path (e.g., Earth around Sun).

ControlledMass: affected by gravity and has controllers for movement or thrust.

4. Controller

Abstract class defining control logic for ControlledMass.

Variants:

KeyboardController: user input steering (e.g., WASD or arrow keys).

TimedBurnController: executes predefined thrusts at specific times.

AIController: allows scripted or automated maneuvers.

5. PhysicsEngine

Calculates gravitational forces and updates velocities/positions for controlled masses.

Ignores predefined trajectories.

Methods:

applyGravity(controlledMass, allMasses, dt)

updatePositions(entities, dt)

6. Camera

Follows or focuses on specific entities.

Converts world coordinates to view coordinates.

Properties:

target, zoom, offset

Methods:

update(dt)

applyTransform(ctx)

7. Renderer

Responsible for drawing all visible entities.

Works with Camera for view transformations.

Supports 2D initially (Canvas API), extendable to WebGL.

Flow Example

World initializes with Sun, Earth, and Moon entities.

A Spaceship (controlled mass) with a KeyboardController is added.

On each frame:

World.update(dt) calls each entity’s update.

PhysicsEngine applies gravitational forces.

Controllers apply thrusts or steering.

Renderer draws all entities via Camera.