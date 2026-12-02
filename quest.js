import * as THREE from 'three';

export class QuestSystem {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;

    this.npcs = [
      {
        id: 'vaelen',
        name: 'Elder Vaelen',
        role: 'ORDO COMMANDER',
        x: 6,
        z: -6,
        dialogue: 'Selamat datang di WAR HUNTER-X! Kalahkan kawanan monster di sekitar dunia dan gunakan makanan serta ramuan darah dari Supply untuk bertahan.'
      },
      {
        id: 'lyra',
        name: 'Lady Lyra',
        role: 'SUPPLY MERCHANT',
        x: 132,
        z: -80,
        dialogue: 'Perjalananmu jauh, Hunter. Aku telah menyiapkan bekal makanan panggang dan ramuan penyembuh di tas supply-mu.'
      }
    ];

    this.quests = [
      {
        id: 'mq_1',
        type: 'MAIN STORY',
        title: 'Pemburu Pertama Aethelgard',
        desc: 'Kalahkan 3 monster liar yang muncul di dunia terbuka.',
        targetCount: 3,
        currentCount: 0,
        rewardXP: 120,
        rewardFood: 2,
        rewardPotion: 2,
        completed: false,
        targetPos: { x: -30, z: -30 }
      },
      {
        id: 'mq_2',
        type: 'MAIN STORY',
        title: 'Pembersihan Lembah',
        desc: 'Kalahkan 5 monster lagi untuk mengasah jurus pedangmu.',
        targetCount: 5,
        currentCount: 0,
        rewardXP: 240,
        rewardFood: 3,
        rewardPotion: 2,
        completed: false,
        targetPos: { x: 130, z: -85 }
      },
      {
        id: 'mq_3',
        type: 'FINAL BOSS',
        title: 'Runtuhkan Overlord Ignis',
        desc: 'Pergi ke Underworld Castle di selatan dan kalahkan IGNIS.',
        targetCount: 1,
        currentCount: 0,
        rewardXP: 600,
        rewardFood: 5,
        rewardPotion: 5,
        completed: false,
        targetPos: { x: 0, z: 175 }
      }
    ];

    this.activeQuestIndex = 0;
    this.npcMeshes = [];
    this.buildNPCs();
  }

  buildNPCs() {
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x0a84ff, roughness: 0.4 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf7cbb0, roughness: 0.5 });
    const markerMat = new THREE.MeshBasicMaterial({ color: 0xffd60a });

    this.npcs.forEach((npc) => {
      const group = new THREE.Group();
      const y = this.world.getTerrainHeight(npc.x, npc.z);

      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.1, 8, 16), robeMat);
      body.position.y = 1.1;
      body.castShadow = true;
      group.add(body);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), skinMat);
      head.position.y = 2.15;
      group.add(head);

      const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), markerMat);
      marker.position.y = 2.95;
      group.add(marker);

      group.position.set(npc.x, y, npc.z);
      this.scene.add(group);
      this.npcMeshes.push({ data: npc, mesh: group, marker });
    });
  }

  getActiveQuest() {
    return this.quests[this.activeQuestIndex] || null;
  }

  getNearbyNPC(playerPos) {
    for (const item of this.npcMeshes) {
      if (item.mesh.position.distanceTo(playerPos) < 4.5) return item.data;
    }
    return null;
  }

  registerEnemyKill(enemy, player) {
    const q = this.getActiveQuest();
    if (!q || q.completed) return null;
    if (q.id === 'mq_3' && !enemy.isBoss) return null;

    q.currentCount++;
    if (q.currentCount >= q.targetCount) {
      q.completed = true;
      player.gainXP(q.rewardXP);
      player.supplies.food += q.rewardFood;
      player.supplies.potion += q.rewardPotion;
      if (this.activeQuestIndex < this.quests.length - 1) this.activeQuestIndex++;
      return { completedQuest: q };
    }
    return { updated: true };
  }

  update(elapsed) {
    this.npcMeshes.forEach((n, i) => {
      n.marker.rotation.y = elapsed * 2.2 + i;
      n.marker.position.y = 2.95 + Math.sin(elapsed * 3 + i) * 0.14;
    });
  }
}