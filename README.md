# Satellite Access and Relay Explorer

**Author:** Nathan Thorn

## Project Summary

Connectivity of satellite constellations is useful to know  in the study of the possibility for satellites to communicate with one another, their ability to communicate with ground stations, and their ability to facilitate communication between ground stations. This application visualizes intersatellite connectivity, ground-satellite connectivity, and evaluates connectivity between ground stations.

This application simulates the motion of real satellites and evaluates their connectivity over time. It includes interactively adjustable constraints on allowable connection distance between satellites, as well as the minimum required elevation for a satellite to access a ground station.

## Project Narrative

### Overview

The globe shows satellites, two ground stations, and the active links between them. The ground stations are located at Lane Stadium in Blacksburg, Virginia and Buckingham Palace in London, England. The satellites are selected members of SpaceX's Starlink communications constellation. The ground station buttons and satellite selector to change the camera view, and the timeline can be used to inspect how the links change over the simulation duration.

### Project Goal

The goal of this project is to create a utility for visualizing connectivity and routing of satellite communications constellations. Eventually, I hope to further expand the application into a visualizer for SpaceNet, a satellite communications testbed that I am working on with the Satellite Instrumentation and Systems Lab at Virginia Tech. The goal of this current submission was to provide a method to determine connectivity between ground stations and an optimal route between them at any given time.

### Development

#### Technology used

This application is developed using JavaScript, served as a web page using an HTML and CSS file. CesiumJS provides the framework for animation and geospatial analysis. To propagate satellite motion, [satellite.js](https://github.com/shashwatak/satellite-js) was used in conjunction with two-line element (TLE) data collected from [CelesTrak](https://celestrak.org/). 3D model assets are hosted with Cesium ion, and Google Photorealistic 3D Tiles provide the basemap for the Earth's surface. Satellite and ground station models were downloaded from NASA's [3D resources repository](https://science.nasa.gov/3d-resources/).

#### CesiumJS/ion certification features

- **Time dynamic data/animation:** animates propagated satellites from TLEs and draws accesses when they exist.
- **Geospatial analysis:** determines when accesses occur based on the position of satellites relative to each other and their positions relative to ground stations.
- **Advanced camera control:** contains options to center the camera on all included satellites, and contains buttons to fly the camera between ground stations.
