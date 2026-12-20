<template>
	<div ref="container" class="shelf-3d" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { type Part3D, type Point } from '@/logic/shelf3d';
import { PartKind } from '@/logic/shelf';

/** Shows the assembled shelf; drag to turn it, scroll to zoom. Lengths in millimeters. */
const props = defineProps<{ parts: Part3D[]; highlight?: number }>();

const container = ref<HTMLDivElement>();
const colors: Record<PartKind, number> = {
	[PartKind.side]: 0xd9b382,
	[PartKind.leftSide]: 0xd9b382,
	[PartKind.rightSide]: 0xd9b382,
	[PartKind.bottom]: 0xe8c99b,
	[PartKind.top]: 0xe8c99b,
	[PartKind.back]: 0xc49a66,
	[PartKind.connector]: 0xa0522d,
	[PartKind.key]: 0x2f6fb0,
};

let renderer: THREE.WebGLRenderer | undefined;
let controls: OrbitControls | undefined;
let observer: ResizeObserver | undefined;
let frame = 0;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 1, 100000);
const shelf = new THREE.Group();
scene.add(shelf);
scene.background = new THREE.Color(0xf4f1ee);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 2));
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(-1, 2, 3);
scene.add(sun);

function clear(): void {
	for (const child of [...shelf.children]) {
		shelf.remove(child);
		child.traverse((object) => {
			if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) {
				object.geometry.dispose();
				(object.material as THREE.Material).dispose();
			}
		});
	}
}

const toVectors = (points: Point[]) => points.map(([a, b]) => new THREE.Vector2(a, b));
/** The shelf's z axis runs from front to back; in the scene the front faces the camera */
const toScene = ([x, y, z]: [number, number, number]) => new THREE.Vector3(x, y, -z);

/** Builds the parts from their cut outlines, so tabs, slots and connectors show */
function build(): void {
	clear();
	for (const part of props.parts) {
		const shape = new THREE.Shape(toVectors(part.outline));
		shape.holes = part.holes.map((hole) => new THREE.Path(toVectors(hole)));
		const geometry = new THREE.ExtrudeGeometry(shape, { depth: part.thickness, bevelEnabled: false, curveSegments: 1 });
		const highlighted = part.boxId === props.highlight && part.kind !== PartKind.connector && part.kind !== PartKind.key;
		// The outlines are laid in mirrored for some parts, so both faces are drawn
		const material = new THREE.MeshStandardMaterial({ color: highlighted ? 0xff8a3d : colors[part.kind], side: THREE.DoubleSide });
		const mesh = new THREE.Mesh(geometry, material);
		mesh.matrixAutoUpdate = false;
		mesh.matrix.makeBasis(toScene(part.u), toScene(part.v), toScene(part.normal)).setPosition(toScene(part.origin));
		mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 20), new THREE.LineBasicMaterial({ color: 0x5a4632 })));
		shelf.add(mesh);
	}
}

/** Points the camera at the whole shelf */
function frameShelf(): void {
	shelf.updateMatrixWorld(true);
	const bounds = new THREE.Box3().setFromObject(shelf);
	if (bounds.isEmpty()) return;
	const center = bounds.getCenter(new THREE.Vector3());
	const size = bounds.getSize(new THREE.Vector3()).length();
	camera.position.set(center.x + size * 0.45, center.y + size * 0.35, center.z + size * 1.15);
	camera.near = size / 100;
	camera.far = size * 10;
	camera.updateProjectionMatrix();
	controls?.target.copy(center);
	controls?.update();
}

function resize(): void {
	const element = container.value;
	if (!element || !renderer) return;
	const width = element.clientWidth;
	const height = Math.round(width * 0.6);
	renderer.setSize(width, height);
	camera.aspect = width / height;
	camera.updateProjectionMatrix();
}

onMounted(() => {
	const element = container.value!;
	renderer = new THREE.WebGLRenderer({ antialias: true });
	renderer.setPixelRatio(window.devicePixelRatio);
	element.appendChild(renderer.domElement);
	controls = new OrbitControls(camera, renderer.domElement);
	controls.enableDamping = true;
	observer = new ResizeObserver(resize);
	observer.observe(element);
	resize();
	build();
	frameShelf();
	const loop = () => {
		frame = requestAnimationFrame(loop);
		controls?.update();
		renderer?.render(scene, camera);
	};
	loop();
});

watch(
	() => props.parts,
	(parts, old) => {
		build();
		if (parts.length !== old?.length) frameShelf();
	},
);
watch(() => props.highlight, build);

onBeforeUnmount(() => {
	cancelAnimationFrame(frame);
	observer?.disconnect();
	controls?.dispose();
	clear();
	renderer?.dispose();
	renderer?.domElement.remove();
});
</script>

<style lang="scss">
.shelf-3d {
	width: 100%;
	max-width: 900px;
	margin: 16px auto;
	border: 1px solid var(--color-primary-dark);
	border-radius: 4px;
	overflow: hidden;
	cursor: grab;

	canvas {
		display: block;
	}
}
</style>
