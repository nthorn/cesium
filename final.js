import * as Cesium from "cesium";
import * as satellite from "satellite.js";

// Cesium access token
Cesium.Ion.defaultAccessToken = 'REDACTED';
const viewer = new Cesium.Viewer("cesiumContainer", {
    shouldAnimate: true,
    navigationInstructionsInitiallyVisible: false,
    geocoder: Cesium.IonGeocodeProviderType.GOOGLE,
    globe: false,
    skyAtmosphere: new Cesium.SkyAtmosphere(),
    sceneModePicker: false,
    baseLayerPicker: false,
});

// Enable rendering the sky
viewer.scene.skyAtmosphere.show = true;

// Add Photorealistic 3D Tiles
try {
    const tileset = await Cesium.createGooglePhotorealistic3DTileset({
        // Only the Google Geocoder can be used with Google Photorealistic 3D Tiles.  Set the `geocode` property of the viewer constructor options to IonGeocodeProviderType.GOOGLE.
        onlyUsingWithGoogleGeocoder: true,
    });
    viewer.scene.primitives.add(tileset);
} catch (error) {
    console.log(`Error loading Photorealistic 3D Tiles tileset.
                ${error}`);
}

// viewer.scene.globe.enableLighting = true;

// import models

async function loadModelResource(assetId) {
    try {
        return await Cesium.IonResource.fromAssetId(assetId);
    } catch (error) {
        console.error(`Error resolving 3D model asset ${assetId}.`, error);
        return undefined;
    }
}

const dish_model = await loadModelResource(6089257);

//Lane Stadium
const LANE_STADIUM = Cesium.Cartesian3.fromDegrees(-80.418016, 37.219998, 600);
const laneStadiumEnt=viewer.entities.add({
    name: "Lane Stadium",
    description: "Fictional ground station located at Lane Stadium in Blacksburg, Virginia.",
    position: LANE_STADIUM,
    model: dish_model ? { uri: dish_model } : undefined,
    point: dish_model ? undefined : { pixelSize: 10, color: Cesium.Color.WHITE },
})

//Buckingham Palace
const BUCKINGHAM_PALACE_LON = -0.144583;
const BUCKINGHAM_PALACE_LAT = 51.500472;
const BUCKINGHAM_PALACE = Cesium.Cartesian3.fromDegrees(BUCKINGHAM_PALACE_LON, BUCKINGHAM_PALACE_LAT, 52);
const buckinghamPalaceEnt = viewer.entities.add({
    name: "Buckingham Palace",
    description: "Fictional ground station located at Buckingham Palace in London, United Kingdom.",
    position: BUCKINGHAM_PALACE,
    model: dish_model ? { uri: dish_model } : undefined,
    point: dish_model ? undefined : { pixelSize: 10, color: Cesium.Color.WHITE },
})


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

    function updateGeometry() {
        const degrees = elevation.valueAsNumber;
        const length = heightKm * 1000;
        mask.minimumElevationRad = Cesium.Math.toRadians(degrees);
        mask.entity.cylinder.length = length;
        mask.entity.cylinder.topRadius = length / Math.tan(mask.minimumElevationRad);
        // Position the cylinder along the station's local-up line so its tip stays
        // at the exact Cartesian station position, including for long cones.
        Cesium.Cartesian3.multiplyByScalar(mask.up, length / 2, coneOffset);
        Cesium.Cartesian3.add(station, coneOffset, coneCenter);
        mask.entity.position = coneCenter;
        elevationValue.value = `${degrees}\u00b0`;
    }

    function updateAppearance() {
        const coneColor = Cesium.Color.fromCssColorString(color.value);
        mask.color.setValue(coneColor);
        mask.entity.cylinder.material = coneColor.withAlpha(opacity.valueAsNumber / 100);
        opacityValue.value = `${opacity.value}%`;
        viewer.scene.requestRender();
    }

    elevation.addEventListener("input", updateGeometry);
    height.addEventListener("input", () => {
        if (height.validity.valid) {
            heightKm = height.valueAsNumber;
            updateGeometry();
        }
    });
    height.addEventListener("blur", () => {
        if (!height.validity.valid) {
            height.valueAsNumber = heightKm;
        }
    });
    color.addEventListener("input", updateAppearance);
    opacity.addEventListener("input", updateAppearance);
    updateGeometry();
    updateAppearance();
    return mask;
}

const laneMask = createElevationMask(
    "Lane Stadium", LANE_STADIUM, "lane",
);
const palaceMask = createElevationMask(
    "Buckingham Palace", BUCKINGHAM_PALACE, "palace",
);

const azElButton = document.getElementById("azElButton");
azElButton.addEventListener("click", () => {
    const show = !laneMask.entity.show;
    laneMask.entity.show = show;
    palaceMask.entity.show = show;
    azElButton.setAttribute("aria-pressed", String(show));
});


// initialize relative position from GS to satellite
const relativePosition = new Cesium.Cartesian3();

function elevationRad(satPos, mask) {
    const d = Cesium.Cartesian3.subtract(satPos, mask.station, relativePosition);
    const range = Cesium.Cartesian3.magnitude(d);
    if (range === 0.0) {
        return 0.0;
    }
    const sinEl = Cesium.Cartesian3.dot(d, mask.up) / range;
    return Math.asin(Cesium.Math.clamp(sinEl, -1.0, 1.0));
}

const tleData = [
    {
        name: "STARLINK-34382",
        description: "Launch date (UTC): 2025-06-28.",
        tle1: "1 64667U 25139D   26341.50764709  .00030669  00000+0  91441-3 0  9998",
        tle2: "2 64667  53.1606 294.8760 0001539 193.7996 166.2965 15.34424198 82129",
        color: Cesium.Color.BLUE,
    },
    {
        name: "STARLINK-35580",
        description: "Launch date (UTC): 2025-10-25.",
        tle1: "1 66155U 25240K   26341.30489847  .00033263  00000+0  99120-3 0  9995",
        tle2: "2 66155  53.1599 229.6958 0001243 131.7337 228.3772 15.34401135 63820",
        color: Cesium.Color.BLUE,
    },
    {
        name: "STARLINK-31601",
        description: "Launch date (UTC): 2024-03-11.",
        tle1: "1 59209U 24046J   26341.34504921 -.00000544  00000+0 -49523-5 0  9997",
        tle2: "2 59209  53.1607 321.8420 0001566  79.0279 281.0900 15.34383406154895",
        color: Cesium.Color.BLUE,
    },
    {
        name: "STARLINK-34219",
        description: "Launch date (UTC): 2025-06-04.",
        tle1: "1 64270U 25120Q   26341.28907264  .00041120  00000+0  12207-2 0  9994",
        tle2: "2 64270  53.1599 286.1503 0001236 350.0888  10.0090 15.34419568 85719",
        color: Cesium.Color.BLUE,
    },
    {
        name: "STARLINK-5942",
        description: "Launch date (UTC): 2023-03-24.",
        tle1: "1 56014U 23042AE  26341.33334490  .00001348  00000+0  58504-4 0  9993",
        tle2: "2 56014  43.0023 305.4155 0001183 272.5625  87.5091 15.27583682204738",
        color: Cesium.Color.BLUE,
    },
    {
        name: "STARLINK-32651",
        description: "Launch date (UTC): 2024-12-13.",
        tle1: "1 62314U 24239P   26341.07588353  .00024479  00000+0  73335-3 0  9990",
        tle2: "2 62314  53.1600   3.3143 0001414  83.6878 276.4285 15.34395788111164",
        color: Cesium.Color.BLUE,
    },
    {
        name: "STARLINK-36324",
        description: "Launch date (UTC): 2026-03-04.",
        tle1: "1 68091U 26042Y   26341.46125142  .00033261  00000+0  99057-3 0  9996",
        tle2: "2 68091  53.1622 344.9170 0000849 108.0228 252.0867 15.34419354 44169",
        color: Cesium.Color.BLUE,
    },
    {
        name: "STARLINK-37591",
        description: "Launch date (UTC): 2026-05-06.",
        tle1: "1 69033U 26101J   26341.51729208  .00032525  00000+0  10048-2 0  9992",
        tle2: "2 69033  97.2825 193.8754 0003200  74.1157 286.0438 15.33461189 33135",
        color: Cesium.Color.BLUE,
    },
    {
        name: "STARLINK-4141",
        description: "Launch date (UTC): 2022-07-17.",
        tle1: "1 53138U 22083G   26341.58335648  .01108424  00000+0  19704-1 0  9994",
        tle2: "2 53138  53.1594 359.5194 0000938  70.6421 187.7170 15.47111496  5819",
        color: Cesium.Color.BLUE,
    },
    {
        name: "STARLINK-4709",
        description: "Launch date (UTC): 2022-09-11.",
        tle1: "1 53778U 22111F   26341.50929250  .00000018  00000+0  12337-4 0  9993",
        tle2: "2 53778  53.1611 108.6504 0001199  77.4438 282.6697 15.31702308235163",
        color: Cesium.Color.BLUE,
    },
    {
        name: "STARLINK-5518",
        description: "Launch date (UTC): 2023-05-10.",
        tle1: "1 56469U 23064X   26341.45734027 -.00000083  00000+0  15464-5 0  9999",
        tle2: "2 56469  69.9987 147.6987 0003097 271.4434  88.6387 15.30409593196821",
        color: Cesium.Color.BLUE,
    },
];

// convert ECI (km) to Cesium Cartesian3 ECEF (m)
function eciToCesium(eci, gmst) {
    const { x, y, z } = satellite.eciToEcf(eci, gmst);

    return new Cesium.Cartesian3(x * 1000, y * 1000, z * 1000);
}
// create dynamic satellite entity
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

const islDistance = document.getElementById("islDistance");
const islDistanceValue = document.getElementById("islDistanceValue");
let maxIslDistanceSquared;

function updateIslDistance() {
    const distanceKm = islDistance.valueAsNumber;
    maxIslDistanceSquared = (distanceKm * 1000) ** 2;
    islDistanceValue.value = `${distanceKm.toLocaleString()} km`;
    viewer.scene.requestRender();
}

islDistance.addEventListener("input", updateIslDistance);
updateIslDistance();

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


// hard-coded date in UTC (used as the propagation/clock start time)
const fixedDateUTC = new Date("2026-12-07T23:50:00Z");
const start = Cesium.JulianDate.fromDate(fixedDateUTC);
const stop = Cesium.JulianDate.addHours(start, 2, new Cesium.JulianDate());

// create entities from TLEs
const satellites = tleData.map(sat => {
    const satrec = satellite.twoline2satrec(sat.tle1, sat.tle2);
    const ent = createSatelliteEntity(satrec, sat, start);
    createGSL(ent, laneStadiumEnt, laneMask);
    createGSL(ent, buckinghamPalaceEnt, palaceMask);
    return ent;
});

// create inter-satellite links for every unique pair (j = i + 1 avoids
// self-links and duplicate A<->B / B<->A lines)
const ISL_COLOR = Cesium.Color.ORANGE;
for (let i = 0; i < satellites.length; i++) {
    for (let j = i + 1; j < satellites.length; j++) {
        createISL(satellites[i], satellites[j], ISL_COLOR);
    }
}

// cesium clock
viewer.clock.startTime = start.clone();
viewer.clock.stopTime = stop.clone();
viewer.clock.currentTime = start.clone();
viewer.clock.clockRange = Cesium.ClockRange.LOOP_STOP;
viewer.clock.multiplier = 60;
viewer.timeline.zoomTo(start, stop);

const groundStations = new Set([laneStadiumEnt, buckinghamPalaceEnt]);
const accessPanel = document.getElementById("accessPanel");
const accessTitle = document.getElementById("accessTitle");
const groundStationAccess = document.getElementById("groundStationAccess");
const groundStationNames = document.getElementById("groundStationNames");
const satelliteNames = document.getElementById("satelliteNames");
const relayRoute = document.getElementById("relayRoute");
const RELAY_COLOR = Cesium.Color.LIME;
let highlightedLinks = new Set();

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

function updateRelayRoute(activeLinks) {
    const route = findRelayRoute(activeLinks, laneStadiumEnt, buckinghamPalaceEnt);
    const nextHighlights = new Set(route?.edges);
    let changed = false;
    for (const edge of highlightedLinks) {
        if (!nextHighlights.has(edge)) {
            edge.link.polyline.material.color = edge.color;
            changed = true;
        }
    }
    for (const edge of nextHighlights) {
        if (!highlightedLinks.has(edge)) {
            edge.link.polyline.material.color = RELAY_COLOR;
            changed = true;
        }
    }
    highlightedLinks = nextHighlights;
    if (changed) {
        viewer.scene.requestRender();
    }

    const status = route ? route.nodes.map(node => node.name).join(" → ") : "No route";
    if (relayRoute.textContent !== status) {
        relayRoute.textContent = status;
    }
}

function updateAccessPanel(activeLinks) {
    const selected = viewer.selectedEntity;
    const isSatellite = satellites.includes(selected);
    accessPanel.hidden = !isSatellite && !groundStations.has(selected);
    if (accessPanel.hidden) {
        return;
    }

    const connectedStations = [];
    const connectedSatellites = [];
    for (const { endpoints } of activeLinks) {
        const selectedIndex = endpoints.indexOf(selected);
        if (selectedIndex === -1) {
            continue;
        }
        const peer = endpoints[1 - selectedIndex];
        const names = groundStations.has(peer) ? connectedStations : connectedSatellites;
        names.push(peer.name);
    }

    const title = `${selected.name} access`;
    const stations = connectedStations.join(", ") || "None";
    const satelliteList = connectedSatellites.join(", ") || "None";
    groundStationAccess.hidden = !isSatellite;
    if (accessTitle.textContent !== title) {
        accessTitle.textContent = title;
    }
    if (groundStationNames.textContent !== stations) {
        groundStationNames.textContent = stations;
    }
    if (satelliteNames.textContent !== satelliteList) {
        satelliteNames.textContent = satelliteList;
    }
}

// Refresh at the rendered simulation time, including while paused or scrubbing.
viewer.scene.postRender.addEventListener(() => {
    const time = viewer.clock.currentTime;
    const activeLinks = accessLinks.filter(({ link, isActive }) => link.isAvailable(time) && isActive(time));
    updateRelayRoute(activeLinks);
    updateAccessPanel(activeLinks);
});

// camera controls
const laneStadiumButton = document.getElementById("laneStadiumButton");
laneStadiumButton.addEventListener("click", () => {
    // leave satellite-tracking mode before flying to the ground station
    viewer.trackedEntity = undefined;
    viewer.selectedEntity = laneStadiumEnt;
    viewer.flyTo(laneStadiumEnt);
});

const buckinghamPalaceButton = document.getElementById("buckinghamPalaceButton");
const PALACE_CAMERA_HEIGHT_M = 550;
buckinghamPalaceButton.addEventListener("click", () => {
    viewer.trackedEntity = undefined;
    viewer.selectedEntity = buckinghamPalaceEnt;
    // Fly to a fixed overhead view, not the dish model's bounds.
    viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(
            BUCKINGHAM_PALACE_LON,
            BUCKINGHAM_PALACE_LAT,
            PALACE_CAMERA_HEIGHT_M,
        ),
        orientation: { heading: 0, pitch: -Cesium.Math.PI_OVER_TWO, roll: 0 },
    });
});

// height above the satellite for the top-down tracking view
const SAT_VIEW_RANGE_M = 1.0e6;

// track a satellite with the camera directly overhead, looking straight down.
// `viewFrom` is an offset in the entity's local east-north-up frame, so a
// pure +Z offset puts the camera on the local vertical above the satellite.
function trackSatelliteTopDown(entity) {
    entity.viewFrom = new Cesium.Cartesian3(0, 0, SAT_VIEW_RANGE_M);
    viewer.selectedEntity = entity;
    viewer.trackedEntity = entity;
}

const satelliteControls = document.getElementById("satelliteControls");
if (satellites.length > 0) {
    satelliteControls.options[0].textContent = "Choose a satellite";
    satelliteControls.append(...satellites.map((entity, index) => new Option(entity.name, String(index))));
    satelliteControls.disabled = false;
    satelliteControls.addEventListener("change", () => {
        trackSatelliteTopDown(satellites[Number(satelliteControls.value)]);
    });
    viewer.trackedEntityChanged.addEventListener(entity => {
        const index = satellites.indexOf(entity);
        satelliteControls.value = index === -1 ? "" : String(index);
    });
}
