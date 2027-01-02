import * as THREE from 'three';
import { fitCanvas } from './draw2d';
import { MAP_H, MAP_W, RECTS, ROBOT_R, type Sim } from './sim';

const MAX_RAYS = 120;

/** 3D 뷰. 처음 열 때만 불러온다. */
export class Scene3d {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, MAP_W / MAP_H, 0.1, 80);
  private robot = new THREE.Group();
  private flag: THREE.Mesh;
  private hits = new Float32Array(MAX_RAYS * 3);
  private hitGeometry = new THREE.BufferGeometry();
  private azimuth = -0.45;
  private elevation = 0.98;
  private distance = 17;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.scene.background = new THREE.Color('#d9d2ea');

    this.scene.add(new THREE.HemisphereLight('#ffffff', '#8a7bb0', 2.6));
    const sun = new THREE.DirectionalLight('#ffffff', 2.2);
    sun.position.set(-5, 11, 4);
    sun.castShadow = true;
    sun.shadow.camera.left = -9;
    sun.shadow.camera.right = 9;
    sun.shadow.camera.top = 9;
    sun.shadow.camera.bottom = -9;
    sun.shadow.mapSize.set(1024, 1024);
    this.scene.add(sun);

    this.add(new THREE.BoxGeometry(MAP_W, 0.1, MAP_H), '#ece8f5', [0, -0.05, 0]);
    const grid = new THREE.GridHelper(MAP_W, MAP_W, '#c9bfe0', '#d5cce7');
    grid.scale.z = MAP_H / MAP_W;
    grid.position.y = 0.006;
    this.scene.add(grid);
    for (const [x, y, w, h, box] of RECTS) {
      const height = box ? 0.6 : 0.75;
      this.add(new THREE.BoxGeometry(w, height, h), box ? '#a497c8' : '#3b3157', [
        x + w / 2 - MAP_W / 2,
        height / 2,
        y + h / 2 - MAP_H / 2,
      ]);
    }

    this.scene.add(this.robot);
    this.add(new THREE.CylinderGeometry(ROBOT_R, ROBOT_R, 0.16, 36), '#2b2340', [0, 0.17, 0], this.robot);
    this.add(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 28), '#40f5c8', [-0.03, 0.31, 0], this.robot);
    this.add(new THREE.BoxGeometry(0.1, 0.05, 0.16), '#40f5c8', [ROBOT_R - 0.03, 0.22, 0], this.robot);
    for (const side of [-1, 1]) {
      const wheel = new THREE.CylinderGeometry(0.11, 0.11, 0.07, 24);
      this.add(wheel, '#0c0914', [0, 0.11, side * (ROBOT_R + 0.02)], this.robot).rotation.x = Math.PI / 2;
    }

    this.hitGeometry.setAttribute('position', new THREE.BufferAttribute(this.hits, 3));
    const points = new THREE.Points(
      this.hitGeometry,
      new THREE.PointsMaterial({ color: '#d9560f', size: 0.09 }),
    );
    points.frustumCulled = false;
    this.scene.add(points);

    this.flag = this.add(new THREE.ConeGeometry(0.18, 0.42, 24), '#d9560f', [0, 0.45, 0]);
    this.flag.rotation.x = Math.PI;
    this.resize();
  }

  orbit(dx: number, dy: number) {
    this.azimuth -= dx * 0.008;
    this.elevation = Math.min(1.45, Math.max(0.25, this.elevation + dy * 0.006));
  }

  render(sim: Sim) {
    if (fitCanvas(this.canvas)) this.resize();
    const x = sim.bot.x - MAP_W / 2;
    const z = sim.bot.y - MAP_H / 2;
    this.robot.position.set(x, 0, z);
    this.robot.rotation.y = -sim.bot.th;

    for (let i = 0; i < MAX_RAYS; i++) {
      const ray = sim.rays[i];
      const hit = ray !== undefined && ray[1] < sim.params.range - 0.001;
      // 닿지 않은 점은 바닥 아래로 숨긴다.
      this.hits[i * 3] = hit ? x + Math.cos(ray[0]) * ray[1] : 0;
      this.hits[i * 3 + 1] = hit ? 0.31 : -9;
      this.hits[i * 3 + 2] = hit ? z + Math.sin(ray[0]) * ray[1] : 0;
    }
    this.hitGeometry.attributes.position.needsUpdate = true;

    this.flag.visible = sim.moving;
    if (sim.goal) this.flag.position.set(sim.goal.x - MAP_W / 2, 0.45, sim.goal.y - MAP_H / 2);

    // 로봇 쪽을 조금만 따라가서 방 전체가 보이게 한다.
    const fx = x * 0.12;
    const fz = z * 0.12;
    const flat = Math.cos(this.elevation) * this.distance;
    this.camera.position.set(
      fx + Math.sin(this.azimuth) * flat,
      Math.sin(this.elevation) * this.distance,
      fz + Math.cos(this.azimuth) * flat,
    );
    this.camera.lookAt(fx, 0, fz);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        object.geometry.dispose();
        object.material.dispose();
      }
    });
    this.renderer.dispose();
  }

  private add(
    geometry: THREE.BufferGeometry,
    color: string,
    [x, y, z]: [number, number, number],
    parent: THREE.Object3D = this.scene,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private resize() {
    const { width, height } = this.canvas;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
}
