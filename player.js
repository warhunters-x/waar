import * as THREE from 'three';

export const CHARACTER_SKINS = [
  { id: 'ashen_knight', name: 'Solar Vanguard', armorHex: 0x1d2942, trimHex: 0xff9500, capeHex: 0xff3b30, desc: 'Zirah biru royal dengan jubah merah menyala.' },
  { id: 'emerald_ranger', name: 'Emerald Phantom', armorHex: 0x14382c, trimHex: 0x30d158, capeHex: 0x0a84ff, desc: 'Kostum lincah penjaga hutan zamrud.' },
  { id: 'imperial_gold', name: 'Celestial Sovereign', armorHex: 0xf2f2f7, trimHex: 0xffd60a, capeHex: 0xbf5af2, desc: 'Jubah putih agung beraksen emas & ungu.' }
];

export const SWORD_SKINS = [
  { id: 'crimson_blade', name: 'Ignis Greatsword', bladeHex: 0xff3b30, glowHex: 0xff9500, bonusAtk: 0, desc: 'Pedang api bawaan Ordo WAR HUNTER-X.' },
  { id: 'azure_katana', name: 'Frostbite Saber', bladeHex: 0x64d2ff, glowHex: 0x0a84ff, bonusAtk: 6, desc: 'Bilah kristal es biru (+6 ATK).' },
  { id: 'void_reaper', name: 'Amethyst Soulblade', bladeHex: 0xbf5af2, glowHex: 0xff2d55, bonusAtk: 12, desc: 'Pedang energi kosmik ungu (+12 ATK).' }
];

export class PlayerController {
  constructor(scene, world, audio) {
    this.scene = scene;
    this.world = world;
    this.audio = audio;

    this.profile = {
      name: 'Ashen Hunter',
      gender: 'male', // 'male' | 'female'
      avatar: '⚔️',
      skinId: 'ashen_knight',
      swordId: 'crimson_blade'
    };

    this.stats = {
      level: 1,
      xp: 0,
      xpToNext: 100,
      hp: 120,
      maxHp: 120,
      stamina: 100,
      maxStamina: 100,
      baseAttack: 26,
      defense: 10,
      speed: 11.5
    };

    // Supply Darah & Makanan
    this.supplies = {
      potion: 3, // Ramuan Darah (+60 HP)
      food: 4    // Makanan Panggang (+55 Stamina & +25 HP)
    };

    this.position = new THREE.Vector3(0, 0, 8);
    this.velocity = new THREE.Vector3();
    this.rotationY = Math.PI;
    this.isGrounded = true;
    this.isDead = false;
    this.isAttacking = false;
    this.attackTimer = 0;
    this.stepTimer = 0;
    this.checkpoint = new THREE.Vector3(0, 0, 8);
    this.keys = {};

    this.mesh = new THREE.Group();
    this.scene.add(this.mesh);
    this.rebuildCharacterModel();
    this.bindInputs();
  }

  getTotalAttack() {
    const sword = SWORD_SKINS.find((s) => s.id === this.profile.swordId) || SWORD_SKINS[0];
    return this.stats.baseAttack + sword.bonusAtk;
  }

  // Membangun Karakter 3D Organik (Bukan Kotak!) Lengkap dengan Wajah & Rambut Pria/Wanita
  rebuildCharacterModel() {
    while (this.mesh.children.length > 0) {
      this.mesh.remove(this.mesh.children[0]);
    }

    const skinCfg = CHARACTER_SKINS.find((s) => s.id === this.profile.skinId) || CHARACTER_SKINS[0];
    const swordCfg = SWORD_SKINS.find((s) => s.id === this.profile.swordId) || SWORD_SKINS[0];
    const isFemale = this.profile.gender === 'female';

    const skinToneMat = new THREE.MeshStandardMaterial({ color: 0xf7cbb0, roughness: 0.55 });
    const armorMat = new THREE.MeshStandardMaterial({ color: skinCfg.armorHex, roughness: 0.38, metalness: 0.45 });
    const trimMat = new THREE.MeshStandardMaterial({ color: skinCfg.trimHex, roughness: 0.3, metalness: 0.7 });
    const capeMat = new THREE.MeshStandardMaterial({ color: skinCfg.capeHex, roughness: 0.65, side: THREE.DoubleSide });
    const hairMat = new THREE.MeshStandardMaterial({ color: isFemale ? 0x2b1829 : 0x181a24, roughness: 0.6 });

    // 1. Torso Halus (Capsule / Cylinder melengkung, ramping untuk Wanita, bidang untuk Pria)
    const torsoRadiusTop = isFemale ? 0.34 : 0.44;
    const torsoRadiusBot = isFemale ? 0.28 : 0.35;
    this.torso = new THREE.Mesh(
      new THREE.CylinderGeometry(torsoRadiusTop, torsoRadiusBot, 1.05, 16),
      armorMat
    );
    this.torso.position.y = 1.62;
    this.torso.castShadow = true;
    this.mesh.add(this.torso);

    // Sabuk & Ornamen Dada
    const belt = new THREE.Mesh(new THREE.TorusGeometry(torsoRadiusBot + 0.02, 0.05, 10, 20), trimMat);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 1.15;
    this.mesh.add(belt);

    // 2. Leher & Kepala Bulat Organik + Wajah Lengkap
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.22, 12), skinToneMat);
    neck.position.y = 2.22;
    this.mesh.add(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 2.55, 0);

    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 24), skinToneMat);
    headSphere.scale.set(0.95, 1.05, 0.98);
    headSphere.castShadow = true;
    this.headGroup.add(headSphere);

    // Wajah: Mata Kiri & Kanan (Iris berwarna + Pupil)
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const irisMat = new THREE.MeshBasicMaterial({ color: isFemale ? 0x30d158 : 0x0a84ff });

    [-0.11, 0.11].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), eyeWhiteMat);
      eye.position.set(ex, 0.03, 0.28);
      eye.scale.set(1.1, 0.85, 0.5);
      this.headGroup.add(eye);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), irisMat);
      iris.position.set(ex, 0.03, 0.305);
      this.headGroup.add(iris);

      // Alis
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.07, 4, 8), hairMat);
      brow.rotation.z = Math.PI / 2 + (ex < 0 ? -0.1 : 0.1);
      brow.position.set(ex, 0.095, 0.29);
      this.headGroup.add(brow);
    });

    // Hidung Halus
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 8), skinToneMat);
    nose.rotation.x = Math.PI / 2.2;
    nose.position.set(0, -0.02, 0.32);
    this.headGroup.add(nose);

    // Mulut
    const mouthMat = new THREE.MeshBasicMaterial({ color: isFemale ? 0xff4567 : 0xc97b6b });
    const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.06, 4, 8), mouthMat);
    mouth.rotation.z = Math.PI / 2;
    mouth.position.set(0, -0.11, 0.305);
    this.headGroup.add(mouth);

    // Rambut 3D (Gaya Berbeda untuk Pria & Wanita)
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.345, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hairCap.position.y = 0.03;
    this.headGroup.add(hairCap);

    if (isFemale) {
      // Rambut Panjang Terurai ke Belakang untuk Karakter Wanita
      const longHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.85, 8, 16), hairMat);
      longHair.position.set(0, -0.38, -0.22);
      longHair.rotation.x = 0.18;
      this.headGroup.add(longHair);
    } else {
      // Poni & Jambul Dinamis untuk Karakter Pria
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 8), hairMat);
      spike.position.set(0, 0.34, 0.1);
      spike.rotation.x = 0.45;
      this.headGroup.add(spike);
    }

    this.mesh.add(this.headGroup);

    // 3. Jubah Mengalir (Silinder terbuka melengkung)
    this.cloak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.56, 1.35, 14, 1, true, Math.PI * 0.72, Math.PI * 0.56),
      capeMat
    );
    this.cloak.position.set(0, 1.45, -0.08);
    this.cloak.rotation.x = 0.12;
    this.mesh.add(this.cloak);

    // 4. Kaki Kapsul Organik
    const legGeo = new THREE.CapsuleGeometry(0.14, 0.78, 8, 14);
    this.leftLeg = new THREE.Mesh(legGeo, armorMat);
    this.leftLeg.position.set(-0.2, 0.54, 0);
    this.leftLeg.castShadow = true;
    this.mesh.add(this.leftLeg);

    this.rightLeg = new THREE.Mesh(legGeo, armorMat);
    this.rightLeg.position.set(0.2, 0.54, 0);
    this.rightLeg.castShadow = true;
    this.mesh.add(this.rightLeg);

    // 5. Lengan Kapsul + Senjata Pedang 3D
    const armGeo = new THREE.CapsuleGeometry(0.11, 0.68, 8, 12);
    const shoulderOffset = isFemale ? 0.44 : 0.54;

    this.leftArm = new THREE.Mesh(armGeo, skinToneMat);
    this.leftArm.position.set(-shoulderOffset, 1.68, 0);
    this.mesh.add(this.leftArm);

    this.rightArmPivot = new THREE.Group();
    this.rightArmPivot.position.set(shoulderOffset, 1.98, 0);

    this.rightArm = new THREE.Mesh(armGeo, skinToneMat);
    this.rightArm.position.set(0, -0.32, 0);
    this.rightArmPivot.add(this.rightArm);

    // Pedang Bercahaya Sesuai Pilihan Skin Pedang
    const swordMat = new THREE.MeshStandardMaterial({
      color: swordCfg.bladeHex,
      emissive: swordCfg.glowHex,
      emissiveIntensity: 1.8,
      metalness: 0.8,
      roughness: 0.2
    });

    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 16), trimMat);
    guard.position.set(0, -0.68, 0.25);

    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 2.1, 6), swordMat);
    blade.position.set(0, -0.68, 1.28);
    blade.rotation.x = Math.PI / 2;
    blade.castShadow = true;

    this.rightArmPivot.add(guard, blade);
    this.mesh.add(this.rightArmPivot);
  }

  bindInputs() {
    window.addEventListener('keydown', (e) => { this.keys[e.code] = true; });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
  }

  triggerAttackAnim() {
    this.isAttacking = true;
    this.attackTimer = 0.32;
  }

  useHealthPotion() {
    if (this.supplies.potion <= 0 || this.stats.hp >= this.stats.maxHp || this.isDead) return false;
    this.supplies.potion--;
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 60);
    this.audio.playInteract();
    return true;
  }

  useFoodSupply() {
    if (this.supplies.food <= 0 || this.isDead) return false;
    this.supplies.food--;
    this.stats.stamina = Math.min(this.stats.maxStamina, this.stats.stamina + 60);
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 25);
    this.audio.playInteract();
    return true;
  }

  gainXP(amount) {
    this.stats.xp += amount;
    let leveled = false;
    while (this.stats.xp >= this.stats.xpToNext) {
      this.stats.xp -= this.stats.xpToNext;
      this.stats.level++;
      this.stats.xpToNext = Math.round(this.stats.xpToNext * 1.35);
      this.stats.maxHp += 25;
      this.stats.hp = this.stats.maxHp;
      this.stats.maxStamina += 15;
      this.stats.stamina = this.stats.maxStamina;
      this.stats.baseAttack += 6;
      leveled = true;
    }
    return leveled;
  }

  takeDamage(amount) {
    if (this.isDead) return;
    const dmg = Math.max(2, amount - Math.floor(this.stats.defense * 0.4));
    this.stats.hp = Math.max(0, this.stats.hp - dmg);
    if (this.stats.hp <= 0) this.isDead = true;
  }

  respawn() {
    this.isDead = false;
    this.stats.hp = this.stats.maxHp;
    this.stats.stamina = this.stats.maxStamina;
    this.position.copy(this.checkpoint);
    this.velocity.set(0, 0, 0);
    this.mesh.position.copy(this.position);
  }

  update(dt, cameraYaw, isPaused, elapsed) {
    if (isPaused || this.isDead) return;

    let forward = 0;
    let right = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) forward += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) forward -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) right += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) right -= 1;

    const moving = forward !== 0 || right !== 0;
    const sprinting = moving && (this.keys['ShiftLeft'] || this.keys['ShiftRight']) && this.stats.stamina > 5;

    if (sprinting) {
      this.stats.stamina = Math.max(0, this.stats.stamina - 22 * dt);
    } else {
      this.stats.stamina = Math.min(this.stats.maxStamina, this.stats.stamina + 14 * dt);
    }

    const spd = sprinting ? this.stats.speed * 1.65 : this.stats.speed;

    if (moving) {
      const fVec = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
      const rVec = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
      const dir = new THREE.Vector3().addScaledVector(fVec, forward).addScaledVector(rVec, right).normalize();

      this.velocity.x = dir.x * spd;
      this.velocity.z = dir.z * spd;

      const targetRot = Math.atan2(dir.x, dir.z);
      let diff = targetRot - this.rotationY;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      this.rotationY += diff * Math.min(1, dt * 12);

      this.stepTimer -= dt * (sprinting ? 1.5 : 1.0);
      if (this.stepTimer <= 0 && this.isGrounded) {
        this.audio.playFootstep();
        this.stepTimer = 0.4;
      }
    } else {
      this.velocity.x *= 0.8;
      this.velocity.z *= 0.8;
    }

    // Jump
    if (this.keys['Space'] && this.isGrounded && this.stats.stamina >= 10) {
      this.velocity.y = 15;
      this.isGrounded = false;
      this.stats.stamina -= 10;
      this.audio.playJump();
    }

    this.velocity.y -= 34 * dt;

    const nextX = THREE.MathUtils.clamp(this.position.x + this.velocity.x * dt, -290, 290);
    const nextZ = THREE.MathUtils.clamp(this.position.z + this.velocity.z * dt, -290, 290);

    const pBox = new THREE.Box3(
      new THREE.Vector3(nextX - 0.45, this.position.y + 0.4, nextZ - 0.45),
      new THREE.Vector3(nextX + 0.45, this.position.y + 2.6, nextZ + 0.45)
    );

    let blocked = false;
    for (const c of this.world.colliders) {
      if (pBox.intersectsBox(c)) {
        blocked = true;
        break;
      }
    }

    if (!blocked) {
      this.position.x = nextX;
      this.position.z = nextZ;
    }

    this.position.y += this.velocity.y * dt;
    const groundY = this.world.getTerrainHeight(this.position.x, this.position.z);
    if (this.position.y <= groundY) {
      this.position.y = groundY;
      this.velocity.y = 0;
      this.isGrounded = true;
    }

    if (groundY < -1.2 && this.isGrounded) this.takeDamage(15 * dt);

    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.rotationY;

    // Animasi Halus
    if (!this.isGrounded) {
      this.leftLeg.rotation.x = 0.45;
      this.rightLeg.rotation.x = -0.35;
      this.cloak.rotation.x = 0.55;
    } else if (moving) {
      const freq = sprinting ? 14 : 9;
      const amp = sprinting ? 0.8 : 0.5;
      const swing = Math.sin(elapsed * freq) * amp;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.65;
      this.cloak.rotation.x = (sprinting ? 0.55 : 0.25) + Math.sin(elapsed * freq) * 0.08;
    } else {
      const breath = Math.sin(elapsed * 2.5);
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
      this.leftArm.rotation.x = breath * 0.04;
      this.cloak.rotation.x = 0.12 + breath * 0.03;
    }

    if (this.isAttacking) {
      this.attackTimer -= dt;
      const prog = 1 - this.attackTimer / 0.32;
      this.rightArmPivot.rotation.x = -1.6 + Math.sin(prog * Math.PI) * 2.8;
      if (this.attackTimer <= 0) {
        this.isAttacking = false;
        this.rightArmPivot.rotation.set(0, 0, 0);
      }
    }
  }
}