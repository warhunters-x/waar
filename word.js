import * as THREE from 'three';

export const WORLD_LOCATIONS = [
  { id: 'hell_valley', name: 'Hell Valley', x: 0, z: 0, radius: 75, unlocked: true, desc: 'Lembah vulkanik tempat Ordo WAR HUNTER-X bangkit.' },
  { id: 'dark_forest', name: 'Dark Forest', x: -130, z: -90, radius: 80, unlocked: true, desc: 'Hutan rimba mistis dengan pohon-pohon kuno.' },
  { id: 'forgotten_kingdom', name: 'Forgotten Kingdom', x: 135, z: -85, radius: 85, unlocked: true, desc: 'Reruntuhan istana kerajaan yang terlupakan.' },
  { id: 'lava_mountains', name: 'Lava Mountains', x: -120, z: 130, radius: 85, unlocked: true, desc: 'Pegunungan magma dengan jembatan batu kuno.' },
  { id: 'abandoned_city', name: 'Abandoned City', x: 130, z: 125, radius: 80, unlocked: true, desc: 'Kota batu terlantar yang dihuni monster pengembara.' },
  { id: 'ancient_temple', name: 'Ancient Temple', x: 0, z: -185, radius: 75, unlocked: true, desc: 'Kuil suci kristal cahaya Aethelgard.' },
  { id: 'underworld_castle', name: 'Underworld Castle', x: 0, z: 210, radius: 95, unlocked: true, desc: 'Benteng utama Raja Kegelapan Ignis.' }
];

export class WorldManager {
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];
    this.timeOfDay = 0.28;
    this.ashParticles = null;

    this.initAtmosphere();
    this.buildTerrain();
    this.buildLavaRiverAndBridges();
    this.buildLandmarks();
    this.buildInstancedProps();
    this.buildParticles();
  }

  initAtmosphere() {
    this.scene.background = new THREE.Color(0x131826);
    this.scene.fog = new THREE.FogExp2(0x161b2b, 0.0042);

    this.ambientLight = new THREE.HemisphereLight(0x90b4ff, 0x3a2018, 0.95);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xffe6cc, 2.0);
    this.sunLight.position.set(120, 180, 90);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 220;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
  }

  getTerrainHeight(x, z) {
    if (Math.hypot(x, z) < 28) return 0;

    const riverDist = Math.abs(z - (45 + Math.sin(x * 0.03) * 14));
    if (riverDist < 9) return -1.8;

    let h = Math.sin(x * 0.018) * Math.cos(z * 0.018) * 5.2;
    h += Math.sin(x * 0.05 + z * 0.04) * 1.2;

    const dist = Math.hypot(x, z);
    if (dist > 245) h += (dist - 245) * 0.45;
    return Math.max(-1.5, h);
  }

  buildTerrain() {
    const geo = new THREE.PlaneGeometry(640, 640, 140, 140);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = [];
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this.getTerrainHeight(x, z);
      pos.setY(i, y);

      if (y < -0.5) c.setHex(0x3b120b);
      else if (z < -40 && x < -40) c.setHex(0x162922); // Nuansa zamrud di Dark Forest
      else if (y > 7) c.setHex(0x3a4052);
      else c.setHex(0x1e2230);

      colors.push(c.r, c.g, c.b);
    }

    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrain = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.1 })
    );
    terrain.receiveShadow = true;
    this.scene.add(terrain);
  }

  buildLavaRiverAndBridges() {
    const riverGeo = new THREE.PlaneGeometry(620, 22, 64, 4);
    riverGeo.rotateX(-Math.PI / 2);
    const pos = riverGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, pos.getZ(i) + 45 + Math.sin(x * 0.03) * 14);
      pos.setY(i, -0.75);
    }

    const river = new THREE.Mesh(
      riverGeo,
      new THREE.MeshStandardMaterial({ color: 0xff4500, emissive: 0xff3b30, emissiveIntensity: 2.0 })
    );
    this.scene.add(river);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x454c61, roughness: 0.7 });
    [-115, 0, 125].forEach((bx) => {
      const bz = 45 + Math.sin(bx * 0.03) * 14;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 28), stoneMat);
      deck.position.set(bx, 0.3, bz);
      deck.castShadow = true;
      deck.receiveShadow = true;
      this.scene.add(deck);
    });
  }

  buildLandmarks() {
    const castleMat = new THREE.MeshStandardMaterial({ color: 0x262c3d, roughness: 0.55, metalness: 0.35 });
    const crystalMat = new THREE.MeshStandardMaterial({ color: 0x0a84ff, emissive: 0x0a84ff, emissiveIntensity: 2.2 });

    // Underworld Castle
    const cy = this.getTerrainHeight(0, 210);
    const keep = new THREE.Mesh(new THREE.BoxGeometry(36, 34, 30), castleMat);
    keep.position.set(0, cy + 17, 210);
    keep.castShadow = true;
    this.scene.add(keep);
    this.registerCollider(keep);

    // Ancient Temple Crystal
    const ty = this.getTerrainHeight(0, -185);
    const altar = new THREE.Mesh(new THREE.CylinderGeometry(14, 18, 3, 16), castleMat);
    altar.position.set(0, ty + 1.5, -185);
    this.scene.add(altar);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(3.4), crystalMat);
    crystal.position.set(0, ty + 9, -185);
    this.scene.add(crystal);
  }

  buildInstancedProps() {
    // Pohon Organik (Batang Silinder + Mahkota Bulat/Kerucut Halus)
    const count = 200;
    const canopyGeo = new THREE.IcosahedronGeometry(3.2, 1);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e463a, roughness: 0.8 });
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
    canopyInst.castShadow = true;

    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.7, 7, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.9 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, count);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const inForest = i < 110;
      const x = inForest ? -130 + (Math.random() - 0.5) * 140 : (Math.random() - 0.5) * 500;
      const z = inForest ? -90 + (Math.random() - 0.5) * 140 : (Math.random() - 0.5) * 500;
      const y = this.getTerrainHeight(x, z);

      if (y < 0 || Math.hypot(x, z) < 26) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);
        canopyInst.setMatrixAt(i, dummy.matrix);
      } else {
        const s = 0.85 + Math.random() * 1.1;
        dummy.position.set(x, y + 3.2 * s, z);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(x, y + 7.2 * s, z);
        dummy.scale.set(s * 1.15, s, s * 1.15);
        dummy.updateMatrix();
        canopyInst.setMatrixAt(i, dummy.matrix);
      }
    }
    this.scene.add(trunkInst, canopyInst);
  }

  buildParticles() {
    const count = 1100;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 240;
      pos[i * 3 + 1] = Math.random() * 40;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 240;

      const c = new THREE.Color().setHSL(Math.random() > 0.5 ? 0.08 : 0.58, 0.9, 0.65);
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }

    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.ashParticles = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size: 0.38, vertexColors: true, transparent: true, opacity: 0.85 })
    );
    this.scene.add(this.ashParticles);
  }

  registerCollider(mesh) {
    mesh.updateMatrixWorld(true);
    this.colliders.push(new THREE.Box3().setFromObject(mesh));
  }

  getLocationAt(x, z) {
    let closest = WORLD_LOCATIONS[0];
    let min = Infinity;
    for (const loc of WORLD_LOCATIONS) {
      const d = Math.hypot(x - loc.x, z - loc.z);
      if (d < min) {
        min = d;
        closest = loc;
      }
    }
    return closest;
  }

  update(dt, playerPos, elapsed) {
    this.timeOfDay = (this.timeOfDay + dt / 180) % 1;
    const sunAngle = this.timeOfDay * Math.PI * 2;
    const sunH = Math.sin(sunAngle);
    const dayFactor = THREE.MathUtils.clamp((sunH + 0.35) / 1.35, 0.22, 1);

    this.sunLight.position.set(Math.cos(sunAngle) * 180, Math.max(30, sunH * 190), 90);
    this.sunLight.intensity = 0.6 + dayFactor * 1.7;
    this.ambientLight.intensity = 0.5 + dayFactor * 0.6;

    const sky = new THREE.Color().setHSL(0.62, 0.35, 0.07 + dayFactor * 0.14);
    this.scene.background.copy(sky);
    this.scene.fog.color.copy(sky);

    if (this.ashParticles) {
      const pos = this.ashParticles.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let px = pos.getX(i) + Math.sin(elapsed + i) * 0.025;
        let py = pos.getY(i) - dt * 1.1;
        let pz = pos.getZ(i) + Math.cos(elapsed + i) * 0.025;
        if (py < 0) py = 38;
        if (px - playerPos.x > 120) px -= 240;
        if (px - playerPos.x < -120) px += 240;
        if (pz - playerPos.z > 120) pz -= 240;
        if (pz - playerPos.z < -120) pz += 240;
        pos.setXYZ(i, px, py, pz);
      }
      pos.needsUpdate = true;
    }
  }
}