import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** Models are in metres: x east, y up, z south. The bus's nose points north (-z). */

const FONT = '"Figtree Variable", system-ui, sans-serif';

const matte = (color: string) => new THREE.MeshLambertMaterial({ color });

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Shrinks text until it fits. */
function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, maxWidth: number) {
  let px = size;
  do ctx.font = `${weight} ${px}px ${FONT}`;
  while (ctx.measureText(text).width > maxWidth && (px -= 2) > 12);
}

export interface BusModel {
  group: THREE.Group;
  /** Turns the wheels by a distance in metres. */
  roll: (metres: number) => void;
}

/** The DC Bus: sky-blue body, dark glass, orange route sign. */
export function createBus(routeNumber: string, destination: string): BusModel {
  const group = new THREE.Group();
  const blue = matte("#35ade0");
  const deep = matte("#1c7fb4");
  const glass = new THREE.MeshPhongMaterial({ color: "#1d2c40", shininess: 90, specular: "#7fa6cf" });
  const dark = matte("#1f2733");

  const box = (material: THREE.Material, [w, h, l]: number[], [x, y, z]: number[], radius = 0) => {
    const geometry = radius ? new RoundedBoxGeometry(w, h, l, 3, radius) : new THREE.BoxGeometry(w, h, l);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };

  box(blue, [2.4, 2.55, 8.4], [0, 1.73, 0], 0.26);
  box(deep, [2.44, 0.34, 7.9], [0, 0.62, 0], 0.08);
  box(glass, [2.46, 0.95, 6.9], [0, 2.02, 0.15], 0.1); // side windows
  for (const z of [-2.1, -0.7, 0.7, 2.1]) box(blue, [2.49, 0.97, 0.1], [0, 2.02, z]);
  box(glass, [2.12, 1.35, 0.2], [0, 1.95, -4.14], 0.09); // windscreen
  box(glass, [1.9, 0.85, 0.2], [0, 1.95, 4.14], 0.09); // rear window
  box(deep, [1.7, 0.26, 3.4], [0, 3.1, 0.6], 0.1); // air conditioner
  box(dark, [2.3, 0.22, 0.2], [0, 0.55, 4.16], 0.06);
  box(dark, [2.3, 0.22, 0.2], [0, 0.55, -4.16], 0.06);

  const red = new THREE.MeshBasicMaterial({ color: "#ff4d4d" });
  const white = new THREE.MeshBasicMaterial({ color: "#fff6d8" });
  for (const x of [-0.95, 0.95]) {
    box(red, [0.24, 0.42, 0.08], [x, 1.02, 4.19], 0.03);
    box(white, [0.36, 0.26, 0.08], [x, 0.98, -4.19], 0.03);
    box(dark, [0.12, 0.42, 0.18], [x * 1.42, 2.15, -4.15], 0.05); // mirrors
  }

  const sign = canvasTexture(512, 112, (ctx) => {
    ctx.fillStyle = "#121a26";
    ctx.fillRect(0, 0, 512, 112);
    ctx.fillStyle = "#ffb52e";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const text = `${routeNumber} ${destination.toUpperCase()}`;
    fitText(ctx, text, 800, 78, 480);
    ctx.fillText(text, 256, 60);
  });
  const signFace = new THREE.MeshBasicMaterial({ map: sign });
  const rear = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.38), signFace);
  rear.position.set(0, 2.66, 4.215);
  const front = rear.clone();
  front.position.z = -4.215;
  front.rotation.y = Math.PI;
  group.add(rear, front);

  const name = canvasTexture(512, 128, (ctx) => {
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 96px ${FONT}`;
    ctx.fillText("DC BUS", 256, 68);
  });
  const nameFace = new THREE.MeshBasicMaterial({ map: name, transparent: true });
  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), nameFace);
    plate.position.set(side * 1.225, 1.15, 0);
    plate.rotation.y = (side * Math.PI) / 2;
    group.add(plate);
  }

  const wheels: THREE.Object3D[] = [];
  const tyre = new THREE.CylinderGeometry(0.47, 0.47, 0.3, 20).rotateZ(Math.PI / 2);
  const hub = new THREE.BoxGeometry(0.32, 0.34, 0.34);
  for (const x of [-1.08, 1.08]) {
    for (const z of [-2.65, 2.45]) {
      const wheel = new THREE.Group();
      wheel.add(new THREE.Mesh(tyre, dark), new THREE.Mesh(hub, matte("#c9d3e0")));
      wheel.position.set(x, 0.47, z);
      wheels.push(wheel);
      group.add(wheel);
    }
  }

  const shade = canvasTexture(64, 128, (ctx) => {
    ctx.filter = "blur(9px)";
    ctx.fillStyle = "rgba(16,35,63,0.6)";
    ctx.fillRect(14, 14, 36, 100);
  });
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 11).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false })
  );
  shadow.position.y = 0.05;
  group.add(shadow);

  return {
    group,
    roll: (metres) => wheels.forEach((wheel) => (wheel.rotation.x -= metres / 0.47)),
  };
}

export interface StopModel {
  group: THREE.Group;
  /** The part that turns to face the camera. */
  board: THREE.Object3D;
  setText: (name: string, eta: string, next: boolean) => void;
}

/** A bus-stop pole with its name and arrival time. */
export function createStop(): StopModel {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 8), matte("#f4f7fc"));
  pole.position.y = 2.1;

  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 260;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 2.2),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide })
  );
  face.position.y = 5.1;
  const board = new THREE.Group();
  board.add(face);
  group.add(pole, board);

  let shown = "";
  return {
    group,
    board,
    setText: (name, eta, next) => {
      const key = `${name}|${eta}|${next}`;
      const ctx = canvas.getContext("2d");
      if (key === shown || !ctx) return;
      shown = key;
      ctx.clearRect(0, 0, 640, 260);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(4, 4, 632, 252, 48);
      ctx.fill();
      ctx.fillStyle = next ? "#ffc93c" : "#1257e0";
      ctx.beginPath();
      ctx.roundRect(18, 18, 604, 120, 36);
      ctx.fill();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = next ? "#10233f" : "#ffffff";
      fitText(ctx, eta, 800, 92, 560);
      ctx.fillText(eta, 320, 82);
      ctx.fillStyle = "#10233f";
      fitText(ctx, name, 700, 60, 580);
      ctx.fillText(name, 320, 198);
      texture.needsUpdate = true;
    },
  };
}

/** Mount Apo as seen from the city: a broad blue mass with a pale, uneven crown. */
export function createMountApo(): THREE.Group {
  const group = new THREE.Group();
  const layer = (points: [number, number][], color: string, z: number) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const mesh = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, depthWrite: false })
    );
    mesh.position.z = z;
    group.add(mesh);
  };
  layer([[-620, -40], [-430, 34], [-300, 62], [-190, 118], [-120, 142], [-70, 178], [-44, 170], [-8, 196], [26, 182], [58, 188], [104, 146], [190, 112], [290, 58], [430, 30], [640, -40]], "#9cc3f0", 0);
  layer([[-120, 142], [-70, 178], [-44, 170], [-8, 196], [26, 182], [58, 188], [104, 146], [66, 154], [40, 140], [8, 156], [-26, 138], [-58, 152], [-90, 136]], "#e9f3ff", 1);
  layer([[-700, -40], [-520, 16], [-360, 38], [-180, 62], [20, 50], [220, 66], [400, 32], [700, -40]], "#7fb0e8", 2);
  return group;
}

/** Coconut palms, drawn in two instanced meshes so a whole street costs two draw calls. */
export class Palms {
  readonly group = new THREE.Group();
  private readonly trunks: THREE.InstancedMesh;
  private readonly crowns: THREE.InstancedMesh;
  private readonly at = new THREE.Matrix4();

  constructor(private readonly capacity: number) {
    const trunk = new THREE.CylinderGeometry(0.14, 0.26, 7, 6).translate(0, 3.5, 0);
    this.trunks = new THREE.InstancedMesh(trunk, matte("#a98d6b"), capacity);
    this.crowns = new THREE.InstancedMesh(Palms.crown(), new THREE.MeshLambertMaterial({ color: "#3f9b57", side: THREE.DoubleSide }), capacity);
    for (const mesh of [this.trunks, this.crowns]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
    }
  }

  /** Nine drooping leaves, each a folded strip. */
  private static crown(): THREE.BufferGeometry {
    const points: number[] = [];
    for (let leaf = 0; leaf < 9; leaf++) {
      const angle = (leaf / 9) * Math.PI * 2;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const at = (out: number, up: number, side: number) => [out * cos - side * sin, 7 + up, out * sin + side * cos];
      const spine = [at(0, 0, 0), at(1.6, 0.55, 0), at(3.3, -0.9, 0)];
      for (const side of [-1, 1]) {
        const edge = [at(0.3, -0.05, 0.1 * side), at(1.6, 0.25, 0.55 * side)];
        points.push(...spine[0], ...edge[1], ...spine[1], ...spine[1], ...edge[1], ...spine[2], ...spine[0], ...edge[0], ...edge[1]);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    geometry.computeVertexNormals();
    return geometry;
  }

  place(trees: { x: number; z: number; size: number; turn: number }[]) {
    const count = Math.min(trees.length, this.capacity);
    for (let i = 0; i < count; i++) {
      const { x, z, size, turn } = trees[i];
      this.at.makeRotationY(turn).scale(new THREE.Vector3(size, size, size)).setPosition(x, 0, z);
      this.trunks.setMatrixAt(i, this.at);
      this.crowns.setMatrixAt(i, this.at);
    }
    for (const mesh of [this.trunks, this.crowns]) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
