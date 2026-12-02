import * as THREE from 'three';

export class ThirdPersonCamera {
  constructor(camera, domElement, world) {
    this.camera = camera;
    this.domElement = domElement;
    this.world = world;

    this.yaw = 0;
    this.pitch = 0.34;
    this.distance = 8.5;
    this.targetDistance = 8.5;
    this.sensitivity = 1.0;
    this.invertY = false;

    this.currentPos = new THREE.Vector3(0, 6, 16);
    this.currentLookAt = new THREE.Vector3(0, 2, 0);
    this.isDragging = false;

    this.bindEvents();
  }

  setDistance(val) {
    this.targetDistance = parseFloat(val);
  }

  setFOV(fov) {
    this.camera.fov = parseFloat(fov);
    this.camera.updateProjectionMatrix();
  }

  bindEvents() {
    this.domElement.addEventListener('mousedown', (e) => {
      if (e.button === 2 || e.button === 0) this.isDragging = true;
    });
    window.addEventListener('mouseup', () => { this.isDragging = false; });

    window.addEventListener('mousemove', (e) => {
      if (!this.isDragging) return;
      const dirY = this.invertY ? -1 : 1;
      this.yaw -= e.movementX * 0.0045 * this.sensitivity;
      this.pitch += e.movementY * 0.0038 * this.sensitivity * dirY;
      this.pitch = THREE.MathUtils.clamp(this.pitch, 0.08, 1.25);
    });

    window.addEventListener('wheel', (e) => {
      this.targetDistance = THREE.MathUtils.clamp(this.targetDistance + e.deltaY * 0.005, 4.2, 18);
    }, { passive: true });
  }

  update(dt, targetPos, gameState, elapsed) {
    if (gameState === 'MENU' || gameState === 'INTRO') {
      // Kamera Showcase Dekat Karakter 3D di Menu Utama
      const angle = Math.sin(elapsed * 0.4) * 0.45;
      const camPos = new THREE.Vector3(
        targetPos.x + Math.sin(angle) * 4.4,
        targetPos.y + 2.1,
        targetPos.z + Math.cos(angle) * 4.4
      );
      this.camera.position.lerp(camPos, dt * 4);
      this.camera.lookAt(targetPos.x - 0.8, targetPos.y + 1.65, targetPos.z);
      return;
    }

    this.distance = THREE.MathUtils.lerp(this.distance, this.targetDistance, dt * 8);
    const pivot = new THREE.Vector3(targetPos.x, targetPos.y + 2.0, targetPos.z);

    const desired = new THREE.Vector3(
      pivot.x + Math.sin(this.yaw) * Math.cos(this.pitch) * this.distance,
      pivot.y + Math.sin(this.pitch) * this.distance,
      pivot.z + Math.cos(this.yaw) * Math.cos(this.pitch) * this.distance
    );

    const floor = this.world.getTerrainHeight(desired.x, desired.z) + 1.0;
    if (desired.y < floor) desired.y = floor;

    for (const box of this.world.colliders) {
      if (box.containsPoint(desired)) {
        desired.lerp(pivot, 0.55);
        break;
      }
    }

    this.currentPos.lerp(desired, Math.min(1, dt * 11));
    this.currentLookAt.lerp(pivot, Math.min(1, dt * 15));

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLookAt);
  }
}