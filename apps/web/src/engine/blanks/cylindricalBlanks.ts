import * as THREE from 'three';
import type { LoadedModelBundle } from '../tumblerStarter.js';
import { addCurvedLabelSleeve, addMeshPart, finalizeBlankBundle } from './blankUtils.js';

export function createCanBlank(): LoadedModelBundle {
  const group = new THREE.Group();
  group.name = 'BlankCan';
  const orig = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();

  // Recessed aluminum base (Y = 0..0.09)
  const baseGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0.03),
    new THREE.Vector2(0.35, 0.03),
    new THREE.Vector2(0.39, 0.0),
    new THREE.Vector2(0.42, 0.02),
    new THREE.Vector2(0.45, 0.09),
  ], 64);
  addMeshPart(group, orig, 'CanBase', 'Base', baseGeo, new THREE.MeshStandardMaterial({
    name: 'Base', color: '#B7BDC4', roughness: 0.28, metalness: 0.88,
  }));

  // Sleek 330ml can body (Y = 0.09..1.62)
  const bodyGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.45, 0.09),
    new THREE.Vector2(0.45, 1.46),
    new THREE.Vector2(0.425, 1.56),
    new THREE.Vector2(0.395, 1.62),
  ], 72);
  addMeshPart(group, orig, 'CanBody', 'Body', bodyGeo, new THREE.MeshPhysicalMaterial({
    name: 'Body', color: '#D0D6DC', roughness: 0.24, metalness: 0.88, clearcoat: 0.15,
  }));

  // Rolled top rim (Y = 1.62..1.68)
  const rimGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.395, 1.62),
    new THREE.Vector2(0.408, 1.65),
    new THREE.Vector2(0.398, 1.68),
    new THREE.Vector2(0.375, 1.65),
    new THREE.Vector2(0.0, 1.64),
  ], 64);
  addMeshPart(group, orig, 'CanTopRim', 'Top Rim', rimGeo, new THREE.MeshStandardMaterial({
    name: 'Top Rim', color: '#DCE1E6', roughness: 0.22, metalness: 0.92,
  }));

  // Sculpted pull-tab ring
  const tabGeo = new THREE.BoxGeometry(0.14, 0.018, 0.22);
  tabGeo.translate(0, 1.665, 0.04);
  addMeshPart(group, orig, 'CanTab', 'Tab', tabGeo, new THREE.MeshStandardMaterial({
    name: 'Tab', color: '#E2E6EB', roughness: 0.2, metalness: 0.92,
  }));

  addCurvedLabelSleeve(group, orig, [
    new THREE.Vector2(0.454, 0.24),
    new THREE.Vector2(0.454, 0.81),
    new THREE.Vector2(0.454, 1.38),
  ]);

  return finalizeBlankBundle(group, ['Body', 'Top Rim', 'Tab', 'Base'], orig);
}

export function createCoffeeCupBlank(): LoadedModelBundle {
  const group = new THREE.Group();
  group.name = 'BlankCoffeeCup';
  const orig = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();

  // Tapered matte paper cup (Y = 0..1.54)
  const cupGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.34, 0.0),
    new THREE.Vector2(0.50, 1.54),
    new THREE.Vector2(0.47, 1.54),
  ], 64);
  addMeshPart(group, orig, 'CoffeeCup', 'Cup', cupGeo, new THREE.MeshPhysicalMaterial({
    name: 'Cup', color: '#F3EFE6', roughness: 0.68, metalness: 0.02, clearcoat: 0.04,
  }));

  // Kraft ripple sleeve (Y = 0.44..1.16)
  const sleeveGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.398, 0.44),
    new THREE.Vector2(0.473, 1.16),
  ], 64);
  addMeshPart(group, orig, 'CoffeeSleeve', 'Sleeve', sleeveGeo, new THREE.MeshPhysicalMaterial({
    name: 'Sleeve', color: '#B8926A', roughness: 0.85, metalness: 0.02,
  }));

  // Domed press-fit sip lid (Y = 1.52..1.82)
  const lidGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.48, 1.52),
    new THREE.Vector2(0.525, 1.53),
    new THREE.Vector2(0.525, 1.61),
    new THREE.Vector2(0.48, 1.66),
    new THREE.Vector2(0.44, 1.82),
    new THREE.Vector2(0.36, 1.82),
    new THREE.Vector2(0.34, 1.75),
    new THREE.Vector2(0.0, 1.75),
  ], 64);
  addMeshPart(group, orig, 'CoffeeLid', 'Lid', lidGeo, new THREE.MeshPhysicalMaterial({
    name: 'Lid', color: '#1F2126', roughness: 0.34, metalness: 0.04, clearcoat: 0.25,
  }));

  addCurvedLabelSleeve(group, orig, [
    new THREE.Vector2(0.406, 0.48),
    new THREE.Vector2(0.440, 0.80),
    new THREE.Vector2(0.473, 1.12),
  ]);

  return finalizeBlankBundle(group, ['Cup', 'Sleeve', 'Lid'], orig);
}

export function createSerumBlank(): LoadedModelBundle {
  const group = new THREE.Group();
  group.name = 'BlankSerumBottle';
  const orig = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();

  // Amber glass bottle (Y = 0..1.40)
  const bottleGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.37, 0.0),
    new THREE.Vector2(0.40, 0.04),
    new THREE.Vector2(0.40, 1.06),
    new THREE.Vector2(0.34, 1.18),
    new THREE.Vector2(0.20, 1.28),
    new THREE.Vector2(0.20, 1.40),
  ], 64);
  addMeshPart(group, orig, 'SerumBottle', 'Bottle', bottleGeo, new THREE.MeshPhysicalMaterial({
    name: 'Bottle',
    color: '#7A3E12',
    transparent: true,
    opacity: 0.86,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    reflectivity: 0.95,
  }));

  // Brushed metallic collar (Y = 1.32..1.50)
  const collarGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.205, 1.32),
    new THREE.Vector2(0.235, 1.33),
    new THREE.Vector2(0.235, 1.50),
    new THREE.Vector2(0.175, 1.50),
  ], 56);
  addMeshPart(group, orig, 'SerumCollar', 'Collar', collarGeo, new THREE.MeshPhysicalMaterial({
    name: 'Collar', color: '#C9A467', roughness: 0.24, metalness: 0.9,
  }));

  // Matte silicone dropper bulb (Y = 1.50..1.78)
  const dropperGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.155, 1.50),
    new THREE.Vector2(0.16, 1.66),
    new THREE.Vector2(0.115, 1.75),
    new THREE.Vector2(0.0, 1.78),
  ], 48);
  addMeshPart(group, orig, 'SerumDropper', 'Dropper', dropperGeo, new THREE.MeshStandardMaterial({
    name: 'Dropper', color: '#1B1D22', roughness: 0.72, metalness: 0.05,
  }));

  addCurvedLabelSleeve(group, orig, [
    new THREE.Vector2(0.404, 0.16),
    new THREE.Vector2(0.404, 0.57),
    new THREE.Vector2(0.404, 0.98),
  ]);

  return finalizeBlankBundle(group, ['Bottle', 'Collar', 'Dropper'], orig);
}
