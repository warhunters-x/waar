import * as THREE from 'three';

const MONSTER_TYPES = [
  { name: 'Ash Stalker', hp: 75, atk: 12, xp: 35, color: 0x3b2838, glow: 0xff3b30 },
  { name: 'Abyss Hound', hp: 95, atk: 16, xp: 45, color: 0x1d3557, glow: 0x0a84ff },
  { name: 'Inferno Golem', hp: 135, atk: 21, xp: 65, color: 0x4a2511, glow: 0xff9500 },
  { name: 'Void Wraith', hp: 115, atk: 19, xp: 55, color: 0x2d1b4e, glow: 0xbf5af2 }
];

export class CombatSystem {
  constructor(scene, world, player, audio) {
    this.scene = scene;
    this.world = world;
    this.player = player;
    this.audio = audio;

    this.enemies = [];
    this.vfxEffects = [];
    this.activeBoss = null;

    this.cooldowns = { attack: 0, skill1: 0, skill2: 0, skill3: 0 };
    this.maxCooldowns = { attack: 0.42, skill1: 4.5, skill2: 8.0, skill3: 11.0 };

    this.spawnRandomEnemies(16);
    this.spawnWorldBoss();
  }

  getRandomSpawnCoords() {
    for (let attempt = 0; attempt < 25; attempt++) {
      const x = (Math.random() - 0.5) * 420;
      const z = (Math.random() - 0.5) * 420;
      const distFromStart = Math.hypot(x, z - 8);
      const y = this.world.getTerrainHeight(x, z);
      if (distFromStart > 22 && y > -0.4) {
        return { x, y, z };
      }
    }
    return { x: -30, y: 0, z: -30 };
  }

  spawnRandomEnemies(count) {
    for (let i = 0; i < count; i++) {
      const tpl = MONSTER_TYPES[Math.floor(Math.random() * MONSTER_TYPES.length)];
      const pos = this.getRandomSpawnCoords();
      const enemy = this.createMonsterMesh(tpl, pos.x, pos.y, pos.z, false);
      this.enemies.push(enemy);
    }
  }

  spawnWorldBoss() {
    const posY = this.world.getTerrainHeight(0, 175);
    const bossTpl = { name: 'IGNIS, OVERLORD OF ASH', hp: 800, atk: 34, xp: 400, color: 0x181822, glow: 0xff3b30 };
    this.activeBoss = this.createMonsterMesh(bossTpl, 0, posY, 175, true);
    this.enemies.push(this.activeBoss);
  }

  createMonsterMesh(data, x, y, z, isBoss) {
    const group = new THREE.Group();
    const scale = isBoss ? 2.2 : 1.05;

    const bodyMat = new THREE.MeshStandardMaterial({ color: data.color, roughness: 0.45, metalness: 0.4 });
    const glowMat = new THREE.MeshStandardMaterial({ color: data.glow, emissive: data.glow, emissiveIntensity: 2.2 });

    // Badan Monster Organik (Capsule + Tanduk Kerucut + Mata Menyala)
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 0.95, 8, 16), bodyMat);
    torso.position.y = 1.25;
    torso.castShadow = true;
    group.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 16), bodyMat);
    head.position.y = 2.25;
    group.add(head);

    // Tanduk Kiri & Kanan
    [-0.26, 0.26].forEach((hx) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.45, 8), glowMat);
      horn.position.set(hx, 2.58, 0);
      horn.rotation.z = hx < 0 ? 0.35 : -0.35;
      group.add(horn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), glowMat);
      eye.position.set(hx * 0.5, 2.28, 0.32);
      group.add(eye);
    });

    // HEALTH BAR 3D DI ATAS KEPALA MUSUH
    const hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, 3.15, 0);

    const bgMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.18),
      new THREE.MeshBasicMaterial({ color: 0x090b10, side: THREE.DoubleSide })
    );
    const fillGeo = new THREE.PlaneGeometry(1.42, 0.12);
    const fillMesh = new THREE.Mesh(
      fillGeo,
      new THREE.MeshBasicMaterial({ color: isBoss ? 0xbf5af2 : 0xff3b30, side: THREE.DoubleSide })
    );
    fillMesh.position.z = 0.01;

    hpBarGroup.add(bgMesh, fillMesh);
    group.add(hpBarGroup);

    group.scale.setScalar(scale);
    group.position.set(x, y, z);
    this.scene.add(group);

    return {
      name: data.name,
      isBoss,
      mesh: group,
      hpBarGroup,
      hpFillMesh: fillMesh,
      hp: data.hp,
      maxHp: data.hp,
      atk: data.atk,
      xp: data.xp,
      attackCd: 0,
      alive: true,
      respawnTimer: 0
    };
  }

  spawnRingVFX(pos, radius, hex) {
    const geo = new THREE.RingGeometry(0.4, radius, 28);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, pos.y + 0.45, pos.z);
    this.scene.add(mesh);
    this.vfxEffects.push({ mesh, life: 0.36, maxLife: 0.36 });
  }

  performBasicAttack(onKill) {
    if (this.cooldowns.attack > 0 || this.player.isDead) return;
    this.cooldowns.attack = this.maxCooldowns.attack;
    this.player.triggerAttackAnim();
    this.audio.playSwordSlash();

    const fwd = new THREE.Vector3(Math.sin(this.player.rotationY), 0, Math.cos(this.player.rotationY));
    const center = this.player.position.clone().addScaledVector(fwd, 2.3);
    this.spawnRingVFX(center, 2.5, 0x64d2ff);
    this.damageInRadius(center, 3.6, this.player.getTotalAttack(), onKill);
  }

  performSkill1(onKill) {
    // Jurus 1: Lava Wave (Q)
    if (this.cooldowns.skill1 > 0 || this.player.isDead || this.player.stats.stamina < 18) return false;
    this.cooldowns.skill1 = this.maxCooldowns.skill1;
    this.player.stats.stamina -= 18;
    this.player.triggerAttackAnim();
    this.audio.playSkillCast();

    const fwd = new THREE.Vector3(Math.sin(this.player.rotationY), 0, Math.cos(this.player.rotationY));
    const pos = this.player.position.clone().addScaledVector(fwd, 4.2);
    this.spawnRingVFX(pos, 5.2, 0xff9500);
    this.damageInRadius(pos, 5.6, Math.round(this.player.getTotalAttack() * 1.8), onKill);
    return true;
  }

  performSkill2(onKill) {
    // Jurus 2: Crimson Nova (E)
    if (this.cooldowns.skill2 > 0 || this.player.isDead || this.player.stats.stamina < 25) return false;
    this.cooldowns.skill2 = this.maxCooldowns.skill2;
    this.player.stats.stamina -= 25;
    this.player.triggerAttackAnim();
    this.audio.playSkillCast();

    this.spawnRingVFX(this.player.position, 7.6, 0xff3b30);
    this.damageInRadius(this.player.position, 7.8, Math.round(this.player.getTotalAttack() * 2.4), onKill);
    return true;
  }

  performSkill3(onKill) {
    // Jurus 3: Blade Fury Vortex (V)
    if (this.cooldowns.skill3 > 0 || this.player.isDead || this.player.stats.stamina < 30) return false;
    this.cooldowns.skill3 = this.maxCooldowns.skill3;
    this.player.stats.stamina -= 30;
    this.player.triggerAttackAnim();
    this.audio.playSkillCast();

    this.spawnRingVFX(this.player.position, 9.0, 0xbf5af2);
    this.damageInRadius(this.player.position, 9.2, Math.round(this.player.getTotalAttack() * 3.0), onKill);
    return true;
  }

  damageInRadius(center, radius, dmg, onKill) {
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      if (enemy.mesh.position.distanceTo(center) <= radius + (enemy.isBoss ? 2.0 : 0.8)) {
        enemy.hp = Math.max(0, enemy.hp - dmg);
        const pct = Math.max(0.001, enemy.hp / enemy.maxHp);
        enemy.hpFillMesh.scale.x = pct;
        enemy.hpFillMesh.position.x = -(1 - pct) * 0.71;

        if (enemy.hp <= 0) {
          enemy.alive = false;
          enemy.mesh.visible = false;
          enemy.respawnTimer = enemy.isBoss ? 50 : 16;
          if (onKill) onKill(enemy);
        }
      }
    }
  }

  update(dt, isPaused, camera) {
    if (isPaused) return null;

    for (const k of Object.keys(this.cooldowns)) {
      if (this.cooldowns[k] > 0) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    }

    for (let i = this.vfxEffects.length - 1; i >= 0; i--) {
      const v = this.vfxEffects[i];
      v.life -= dt;
      v.mesh.scale.addScalar(dt * 4.5);
      v.mesh.material.opacity = Math.max(0, v.life / v.maxLife);
      if (v.life <= 0) {
        this.scene.remove(v.mesh);
        this.vfxEffects.splice(i, 1);
      }
    }

    let bossEngaged = false;
    for (const enemy of this.enemies) {
      if (!enemy.alive) {
        enemy.respawnTimer -= dt;
        if (enemy.respawnTimer <= 0) {
          enemy.alive = true;
          enemy.hp = enemy.maxHp;
          enemy.hpFillMesh.scale.x = 1;
          enemy.hpFillMesh.position.x = 0;
          // Respawn di titik acak baru agar dunia dinamis!
          if (!enemy.isBoss) {
            const rnd = this.getRandomSpawnCoords();
            enemy.mesh.position.set(rnd.x, rnd.y, rnd.z);
          }
          enemy.mesh.visible = true;
        }
        continue;
      }

      // Billboard: HP Bar di atas musuh selalu menghadap kamera
      enemy.hpBarGroup.lookAt(camera.position);

      const dist = enemy.mesh.position.distanceTo(this.player.position);
      const aggro = enemy.isBoss ? 38 : 24;
      const atkRange = enemy.isBoss ? 4.4 : 2.5;

      if (enemy.isBoss && dist < 46) bossEngaged = true;

      if (dist < aggro && !this.player.isDead) {
        enemy.mesh.lookAt(this.player.position.x, enemy.mesh.position.y, this.player.position.z);
        if (dist > atkRange) {
          const dir = this.player.position.clone().sub(enemy.mesh.position).normalize();
          const spd = enemy.isBoss ? 6.2 : 5.4;
          enemy.mesh.position.x += dir.x * spd * dt;
          enemy.mesh.position.z += dir.z * spd * dt;
          enemy.mesh.position.y = this.world.getTerrainHeight(enemy.mesh.position.x, enemy.mesh.position.z);
        } else {
          enemy.attackCd -= dt;
          if (enemy.attackCd <= 0) {
            enemy.attackCd = 1.4;
            this.player.takeDamage(enemy.atk);
            this.spawnRingVFX(this.player.position, 1.7, 0xff3b30);
          }
        }
      }
    }

    return bossEngaged ? this.activeBoss : null;
  }
}