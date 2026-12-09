# CesiumJS Certification: Satellite Communications Explorer

**Author:** Nathan Thorn

## Project Summary

Connectivity of satellite constellations is useful to know  in the study of the possibility for satellites to communicate with one another, their ability to communicate with ground stations, and their ability to facilitate communication between ground stations. This application visualizes intersatellite connectivity, ground-satellite connectivity, and evaluates connectivity between ground stations.

This application simulates the motion of real satellites and evaluates their connectivity over time. It includes interactively adjustable constraints on allowable connection distance between satellites, as well as the minimum required elevation for a satellite to access a ground station.

## Quick Start

From the repository root, start a local server:

```sh
python -m http.server 8000
```

Open [the local demo](http://localhost:8000/final.html). The app loads its Cesium libraries and map assets over the internet.

[Watch the quick demo](https://youtu.be/evhdkDCfrpg) or see the [demo instructions](#demo-instructions) for what to try.

## Project Narrative

### Overview

The globe shows satellites, two ground stations, and the active links between them. The ground stations are located at Lane Stadium in Blacksburg, Virginia and Buckingham Palace in London, England. The satellites are selected members of SpaceX's Starlink communications constellation. The ground station buttons and satellite selector to change the camera view, and the timeline can be used to inspect how the links change over the simulation duration.

### Project Goal

The goal of this project is to create a utility for visualizing connectivity and routing of satellite communications constellations. Eventually, I hope to further expand the application into a visualizer for SpaceNet, a satellite communications testbed that I am working on with the Satellite Instrumentation and Systems Lab at Virginia Tech. This submission shows whether the ground stations are connected and, if so, finds a fewest-hop route under the selected constraints at the current simulation time.

### Development

#### Technology used

This application is developed using JavaScript, served as a web page using HTML and CSS. CesiumJS provides the framework for animation and geospatial analysis. To propagate satellite motion, [satellite.js](https://github.com/shashwatak/satellite-js) was used in conjunction with two-line element (TLE) data collected from [CelesTrak](https://celestrak.org/). Satellites are drawn as labeled dots. The ground station dish model comes from NASA's [3D resources repository](https://science.nasa.gov/3d-resources/) and is hosted with Cesium ion. Google Photorealistic 3D Tiles provide the basemap for the Earth's surface.

#### Development process

**Inspiration:**
Through my PhD research at Virginia Tech, I'm on the team developing [SpaceNet](https://github.com/SpaceNetTestbed-public), a satellite communications testbed. Our visualization capabilities, while adequate for the moment, are still rather limited in the context of a problem as dynamic as space-based networks. When the opportunity came up to complete a Cesium certification project for another class at VT, creating an alternate visualization scheme for SpaceNet came to mind.

**Initial implementation:**
The first iteration of this project was to create a tool in which I could visualize inter-satellite links (ISLs) between a few satellites, and their accesses, or ground-satellite links (GSLs) to a single ground station. The ISLs were subject to a maximum distance requirement, and the GSLs were subject to a minimum elevation requirement. Additionally, the elevation constraint was visualized with a cone made from a modified Cylinder entity located at the ground station.

**Extension for Certification Submission:**
Extending my initial implementation started by making the connectivity constraints interactively adjustable.

I then added support for multiple satellites and an additional ground station.

Finally, I added a check on connectivity between the two ground stations.

### Result

This project resulted in a Cesium application that is helpful for space mission analysis, including visualizing intersatellite links, ground-satellite links, and connections between ground stations.

#### CesiumJS/ion certification features

- **Time dynamic data/animation:** animates propagated satellites from TLEs and draws accesses when they exist.
- **Geospatial analysis:** determines when accesses occur based on the position of satellites relative to each other and their positions relative to ground stations.
- **Advanced camera control:** contains options to center the camera on all included satellites, and contains buttons to fly the camera between ground stations.

### Next Steps

This app utilizes a maximum distance constraint to determine whether or not inter-satellite links are successful. While convenient for this implementation, increasing this value enough can result in predicted connections where none should exist due to the curvature of the Earth. In a future version of this application, I hope to build in a check for if a connection is possible, or if Earth occultation blocks line of sight between two candidate satellites.

Real satellites cannot maintain infinite connections to other satellites in their constellation. Instead, they select a few (for example, 4) nearby satellites to establish links with. In the future, I would like to consider how links are selected in a constellation.

This version of the application simulates 11 satellites from the Starlink constellation and 2 fictional ground stations. In the future, I would like to support the study of an entire constellation, as well as incorporate existing ground stations.

## Architecture

```mermaid
flowchart LR
    TLE[Bundled TLEs] --> Propagate[satellite.js orbit propagation]
    Propagate --> Positions[Cesium sampled positions]
    Clock[Cesium simulation clock] --> Positions
    Positions --> Access[Active links]
    Controls[Elevation and distance controls] --> Access
    Access --> Route[Relay search and access panel]
    Positions --> Scene[Cesium 3D scene]
    Route --> Scene
    Assets[Cesium ion and Google Photorealistic 3D Tiles] --> Scene
```

| Component | Responsibility |
| --- | --- |
| [final.html](./final.html) | Loads browser modules and defines the globe container and controls. |
| [final.js](./final.js) | Initializes the viewer, propagates TLEs, samples satellite positions, evaluates links, and updates the route display and camera. |

While modeling the motion of satellites over the Earth's surface, the application tracks GSLs and ISLs. GSLs are subject to elevation constraints when determining whether or not the link can occur. ISLs are subject to distance constraints.

During setup, the `accessLinks` array stores one candidate link per satellite–ground station pair and per unique pair of satellites. Each entry stores an `isActive(time)` function. After each rendered frame, the app filters the array for links that are available and satisfy their constraints at the current simulation time. Those active links form the undirected graph used to search for a route between the ground stations.

### Satellite Data

`tleData` is an array of objects containing the information required to define the satellite entities.

```js
const tleData = [
    {
        name: "STARLINK-34382",
        description: "Launch date (UTC): 2025-06-28.",
        tle1: "1 64667U 25139D   26341.50764709  .00030669  00000+0  91441-3 0  9998",
        tle2: "2 64667  53.1606 294.8760 0001539 193.7996 166.2965 15.34424198 82129",
        color: Cesium.Color.BLUE,
    },
    ...    
];
```

### Satellite Motion

I used [satellite.js](https://github.com/shashwatak/satellite-js) to propagate TLEs to model the satellite motion. Given satellite data and a start time, this function samples the orbit every minute for two hours and creates the Cesium entity that displays the satellite.

```js
function createSatelliteEntity(satrec, { name, description, color }, start) {
    const position = new Cesium.SampledPositionProperty();
    const stop = Cesium.JulianDate.addHours(start, 2, new Cesium.JulianDate());
    // sample positions every minute for two hours
    for (let i = 0; i <= 120; i++) {
        const time = Cesium.JulianDate.addMinutes(start, i, new Cesium.JulianDate());
        const jsDate = Cesium.JulianDate.toDate(time);
        const pv = satellite.propagate(satrec, jsDate);
        if (pv.position) {
            const gmst = satellite.gstime(jsDate);
            const pos = eciToCesium(pv.position, gmst);
            position.addSample(time, pos);
        }
    }
    position.setInterpolationOptions({
        interpolationAlgorithm: Cesium.LagrangePolynomialApproximation,
        interpolationDegree: 5
    });
    const satEntity = viewer.entities.add({
        name,
        description,
        availability: new Cesium.TimeIntervalCollection([
            new Cesium.TimeInterval({ start, stop })
        ]),
        position: position,
        point: { pixelSize: 10, color: color },
        label: {
            text: name,
            font: "14px sans-serif",
            fillColor: color,
            showBackground: true,
            backgroundColor: new Cesium.Color(0, 0, 0, 0.5),
            pixelOffset: new Cesium.Cartesian2(0, -20)
        },
        path: {
            show: true,
            leadTime: 0,
            trailTime: 600,
            width: 2,
            material: color
        }
    });

    return satEntity;
}
```

### Mask Definition and Creation

The elevation mask is created for each ground station and determines the active status of potential GSLs. This abbreviated version of the code for creating the mask shows the important values that are bundled into the returned object. In the full implementation of the code, the cone's visual properties and the elevation constraint are interactively editable within the app.

```js
function createElevationMask(name, station, controlPrefix) {
    const elevation = document.getElementById(`${controlPrefix}Elevation`);
    const elevationValue = document.getElementById(`${controlPrefix}ElevationValue`);
    const height = document.getElementById(`${controlPrefix}ConeHeight`);
    const color = document.getElementById(`${controlPrefix}ConeColor`);
    const opacity = document.getElementById(`${controlPrefix}ConeOpacity`);
    const opacityValue = document.getElementById(`${controlPrefix}ConeOpacityValue`);
    const base = Cesium.Cartographic.fromCartesian(station);
    let heightKm = height.valueAsNumber;
    const coneOrientation = Cesium.Transforms.headingPitchRollQuaternion(
        station,
        new Cesium.HeadingPitchRoll(),
    );
    const coneCenter = new Cesium.Cartesian3();
    const coneOffset = new Cesium.Cartesian3();

    const mask = {
        station,
        color: new Cesium.ConstantProperty(),
        up: Cesium.Ellipsoid.WGS84.geodeticSurfaceNormalCartographic(base),
        minimumElevationRad: Cesium.Math.toRadians(elevation.valueAsNumber),
        entity: viewer.entities.add({
            name: `${name} Elevation Mask`,
            description: `Satellites passing above this cone can access ${name} ground station.`,
            cylinder: {
                bottomRadius: 0,
            },
            orientation: coneOrientation,
        }),
    };

    return mask;
}

const laneMask = createElevationMask(
    "Lane Stadium", LANE_STADIUM, "lane",
);
const palaceMask = createElevationMask(
    "Buckingham Palace", BUCKINGHAM_PALACE, "palace",
);
```

### GSL Definition

The function defining how GSLs are created checks a satellite's elevation against the constraint defined by the ground station's mask. If the constraint is satisfied, the link is recorded as active, otherwise the link is not active.

```js
const accessLinks = [];

// Draw a dashed link when the satellite clears the station's elevation mask.
function createGSL(satEntity, stationEntity, mask) {
    const color = mask.color;
    const linkPositions = [mask.station];

    const satelliteToStation = new Cesium.CallbackProperty((time) => {
        const satPos = satEntity.position.getValue(time);
        if (!satPos) {
            return undefined; // outside availability -> nothing to draw
        }
        linkPositions[1] = satPos;
        return linkPositions;
    }, false); // isConstant false because the property updates

    const isActive = (time) => {
        const satPos = satEntity.position.getValue(time);
        return !!satPos && elevationRad(satPos, mask) >= mask.minimumElevationRad;
    };

    const link = viewer.entities.add({
        name: `${satEntity.name} ↔ ${stationEntity.name}`,
        availability: satEntity.availability,
        polyline: {
            positions: satelliteToStation,
            width: 2,
            arcType: Cesium.ArcType.NONE, // straight line in 3D space
            show: new Cesium.CallbackProperty(isActive, false),
            material: new Cesium.PolylineDashMaterialProperty({
                color: color,
                dashLength: 16,
            }),
        },
    });
    accessLinks.push({ endpoints: [satEntity, stationEntity], link, isActive, color });
}
```

### Creating Satellites and GSLs

Because satellite entities need to be referenced directly in the application, I collected the satellite entities into an array. This snippet also handles the creation of GSLs. As the satellites are created, the program calls `createGSL` for each ground station, which adds them to `accessLinks`.

```js
// create entities from TLEs
const satellites = tleData.map(sat => {
    const satrec = satellite.twoline2satrec(sat.tle1, sat.tle2);
    const ent = createSatelliteEntity(satrec, sat, start);
    createGSL(ent, laneStadiumEnt, laneMask);
    createGSL(ent, buckinghamPalaceEnt, palaceMask);
    return ent;
});
```

### ISL definition

An ISL is active when both satellite positions are available and their separation is within the selected maximum distance. Each candidate ISL is appended to `accessLinks` alongside the candidate GSLs.

```js
// draw a dashed line between two satellites whenever they are close enough
function createISL(satA, satB, color) {
    const islPositions = [];

    const islPositionsProperty = new Cesium.CallbackProperty((time) => {
        const a = satA.position.getValue(time);
        const b = satB.position.getValue(time);
        if (!a || !b) {
            return undefined; // availability
        }
        // compare squared distances: avoids a sqrt per pair per frame
        if (Cesium.Cartesian3.distanceSquared(a, b) > maxIslDistanceSquared) {
            return undefined; // too far apart
        }
        islPositions[0] = a;
        islPositions[1] = b;
        return islPositions;
    }, false); // isConstant MUST be false so it re-evaluates each frame

    const link = viewer.entities.add({
        name: `${satA.name} <-> ${satB.name}`,
        availability: satA.availability.intersect(satB.availability),
        polyline: {
            positions: islPositionsProperty,
            width: 2,
            arcType: Cesium.ArcType.NONE, // straight line in 3D space
            material: new Cesium.PolylineDashMaterialProperty({
                color: color,
                dashLength: 8,
            }),
        },
    });
    accessLinks.push({
        endpoints: [satA, satB],
        link,
        isActive: (time) => !!islPositionsProperty.getValue(time),
        color,
    });
}
```

### ISL Creation

Because there are more satellites that may connect to one another than ground stations, ISL creation is performed separately from satellite entity and GSL creation. The part of the code which creates the ISLs creates only one ISL for each unique pair of satellites.

```js
// create inter-satellite links for every unique pair (j = i + 1 avoids
// self-links and duplicate A<->B / B<->A lines)
const ISL_COLOR = Cesium.Color.ORANGE;
for (let i = 0; i < satellites.length; i++) {
    for (let j = i + 1; j < satellites.length; j++) {
        createISL(satellites[i], satellites[j], ISL_COLOR);
    }
}
```

### Ground Station Connection Search

At the current simulation time, the app starts a breadth-first search at Lane Stadium and follows active links through the network. If Buckingham Palace is reachable, the search returns a route with the fewest hops.

```js
function findRelayRoute(activeLinks, source, destination) {
    const neighbors = new Map();
    for (const edge of activeLinks) {
        for (const endpoint of edge.endpoints) {
            if (!neighbors.has(endpoint)) {
                neighbors.set(endpoint, []);
            }
            neighbors.get(endpoint).push(edge);
        }
    }

    const queue = [source];
    const previous = new Map([[source, null]]);
    for (let i = 0; i < queue.length; i++) {
        const current = queue[i];
        if (current === destination) {
            const nodes = [destination];
            const edges = [];
            while (nodes.at(-1) !== source) {
                const { from, edge } = previous.get(nodes.at(-1));
                nodes.push(from);
                edges.push(edge);
            }
            return { nodes: nodes.reverse(), edges };
        }
        for (const edge of neighbors.get(current) ?? []) {
            const [a, b] = edge.endpoints;
            const next = current === a ? b : a;
            if (!previous.has(next)) {
                previous.set(next, { from: current, edge });
                queue.push(next);
            }
        }
    }
    return null;
}
```

## Supporting Documents

### Demo Instructions

Launch the app using the [Quick Start](#quick-start) instructions.

Observe motion of the satellites. When an ISL exists, an orange dotted line will connect the two satellites. When a GSL exists, a dotted line will connect the satellite and the ground station; the color is chosen in the UI and will match the color of the elevation cone. When a connection between Lane Stadium and Buckingham Palace ground stations exists, the entire route will turn green.

Click the button corresponding to each ground station to make the camera fly there. Select a satellite from the dropdown menu to fix the camera to it.

Change the GSL elevation constraints and ISL distance constraints to observe changes in active routes and available ground station connections.

### Video Demonstration

- [Quick Demo](https://youtu.be/evhdkDCfrpg)
- [Inter-Satellite Links](https://youtu.be/QKtP8SGVJVc)
- [Ground-Satellite Links](https://youtu.be/fuzxrBcDJek)
- [Ground Station Connections](https://youtu.be/WcC_96fcv0A)
- [Camera Controls](https://youtu.be/iMyYbxJ3lPU)
- [Constraints Interactivity](https://youtu.be/0LZRxGoY8Is)

## Acknowledgements

The SGP4 propagation portion is adapted from a script written by Tejas Vinod, contained within blacksburg-horizon.html, an example script for Dr. Brad Denby's Computer Aided Space Mission Analysis class at Virginia Tech. The elevation cone, 3D entity, and photorealistic 3D tiles implementations were based on [Cesium Sandbox](https://sandcastle.cesium.com/) implementations.

Artificial intelligence (OpenAI Codex) was utilized to assist with some portions of code implementation, including but not limited to debugging. All architectural and design decisions were made solely by the author.
