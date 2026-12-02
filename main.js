import * as THREE from 'three';
import { WorldManager } from './word.js';
import { PlayerController } from './player.js';
import { ThirdPersonCamera } from './camera.js';
import { CombatSystem } from './combat.js';
import { QuestSystem } from './quest.js';
import { UIManager } from './ui.js';

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.volume = 0.5;
    this.muted = false;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;
    this.masterGain.connect(this.ctx.destination);
  }

  setVolume(v) {
    this.volume = parseFloat(v);
    if (this.masterGain && !this.muted) this.masterGain.gain.value = this.volume;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain) this.masterGain.gain.value = this.muted ? 0 : this.volume;
    return this.muted;
  }

  playTone(f1, f2, dur, type = 'sawtooth', vol = 0.2) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur);
  }

  playSwordSlash() { this.playTone(540, 120, 0.16, 'sawtooth', 0.22); }
  playSkillCast() { this.playTone(220, 55, 0.42, 'square', 0.26); }
  playFootstep() { this.playTone(100, 48, 0.07, 'triangle', 0.1); }
  playJump() { this.playTone(150, 310, 0.18, 'sine', 0.18); }
  playInteract() { this.playTone(460, 680, 0.16, 'sine', 0.2); }
}

class WarHunterApp {
  constructor() {
    this.state = 'INTRO'; // INTRO | MENU | PLAYING | PAUSED
    this.canvas = document.getElementById('game-canvas');
    this.clock = new THREE.Clock();
    this.elapsed = 0;

    this.initRenderer();
    this.audio = new SoundEngine();
    this.world = new WorldManager(this.scene);
    this.player = new PlayerController(this.scene, this.world, this.audio);
    this.cameraCtrl = new ThirdPersonCamera(this.camera, this.canvas, this.world);
    this.combat = new CombatSystem(this.scene, this.world, this.player, this.audio);
    this.questSys = new QuestSystem(this.scene, this.world);
    this.ui = new UIManager();

    this.loadSavedProfile();
    this.bindUIEvents();
    this.animate();
  }

  initRenderer() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 650);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  bindUIEvents() {
    // 1. Intro Screen -> Main Menu
    document.getElementById('btn-enter-menu').addEventListener('click', () => {
      this.audio.init();
      this.audio.playInteract();
      document.getElementById('intro-screen').classList.add('hidden');
      document.getElementById('main-menu').classList.remove('hidden');
      this.state = 'MENU';
    });

    // 2. Main Menu Navigation
    document.getElementById('btn-start').addEventListener('click', () => {
      this.audio.init();
      this.player.respawn();
      this.enterGame();
      this.ui.showToast(`Selamat berjuang, ${this.player.profile.name}!`);
    });

    document.getElementById('btn-continue').addEventListener('click', () => {
      this.audio.init();
      this.loadFullSave();
      this.enterGame();
    });

    document.getElementById('btn-wardrobe').addEventListener('click', () => {
      this.ui.toggleModal('panel-wardrobe', () => this.ui.renderWardrobe(this.player, () => this.saveGame()));
    });

    document.getElementById('btn-story-modal').addEventListener('click', () => {
      this.ui.toggleModal('panel-story');
    });

    document.getElementById('btn-menu-settings').addEventListener('click', () => {
      this.ui.toggleModal('panel-settings');
    });

    // 3. Account & Profile Editor
    document.getElementById('btn-open-profile').addEventListener('click', () => this.openProfileEditor());
    document.querySelector('[data-panel="panel-profile"]').addEventListener('click', () => this.openProfileEditor());

    let selectedGender = this.player.profile.gender;
    let selectedAvatar = this.player.profile.avatar;

    document.querySelectorAll('.gender-card').forEach((card) => {
      card.addEventListener('click', () => {
        document.querySelectorAll('.gender-card').forEach((c) => c.classList.remove('active'));
        card.classList.add('active');
        selectedGender = card.getAttribute('data-gender');
      });
    });

    document.querySelectorAll('.av-opt').forEach((opt) => {
      opt.addEventListener('click', () => {
        document.querySelectorAll('.av-opt').forEach((o) => o.classList.remove('active'));
        opt.classList.add('active');
        selectedAvatar = opt.getAttribute('data-av');
      });
    });

    document.getElementById('btn-save-profile').addEventListener('click', () => {
      const nameVal = document.getElementById('input-player-name').value.trim();
      if (nameVal) this.player.profile.name = nameVal;
      this.player.profile.gender = selectedGender;
      this.player.profile.avatar = selectedAvatar;

      this.player.rebuildCharacterModel();
      this.ui.syncProfileUI(this.player);
      this.saveGame();
      document.getElementById('panel-profile').classList.add('hidden');
      this.ui.showToast('Profil & Karakter 3D diperbarui!');
    });

    // 4. HUD Quick Buttons & Supply Clicks
    document.querySelector('[data-panel="panel-map"]').addEventListener('click', () => {
      this.ui.renderWorldMap(this.player, this.combat, this.questSys);
    });
    document.querySelector('[data-panel="panel-wardrobe"]').addEventListener('click', () => {
      this.ui.renderWardrobe(this.player, () => this.saveGame());
    });
    document.querySelector('[data-panel="panel-supply"]').addEventListener('click', () => {
      this.ui.renderSupplyModal(this.player, () => this.saveGame());
    });

    document.getElementById('btn-use-potion').addEventListener('click', () => {
      if (this.player.useHealthPotion()) this.ui.showToast('Darah pulih +60 HP!');
    });
    document.getElementById('btn-use-food').addEventListener('click', () => {
      if (this.player.useFoodSupply()) this.ui.showToast('Makanan dimakan (+60 Stamina, +25 HP)!');
    });

    // 5. PC Keyboard Controls
    window.addEventListener('keydown', (e) => {
      if (this.state !== 'PLAYING' && this.state !== 'PAUSED') return;

      if (e.code === 'Escape') {
        if (this.ui.isAnyModalOpen()) {
          document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
        } else {
          this.togglePause();
        }
        return;
      }

      if (this.state !== 'PLAYING' || this.ui.isAnyModalOpen()) return;

      if (e.code === 'KeyM') this.ui.toggleModal('panel-map', () => this.ui.renderWorldMap(this.player, this.combat, this.questSys));
      else if (e.code === 'KeyC') this.ui.toggleModal('panel-wardrobe', () => this.ui.renderWardrobe(this.player, () => this.saveGame()));
      else if (e.code === 'KeyI') this.ui.toggleModal('panel-supply', () => this.ui.renderSupplyModal(this.player, () => this.saveGame()));
      else if (e.code === 'KeyQ') this.combat.performSkill1((en) => this.onEnemyKill(en));
      else if (e.code === 'KeyE') this.combat.performSkill2((en) => this.onEnemyKill(en));
      else if (e.code === 'KeyV') this.combat.performSkill3((en) => this.onEnemyKill(en));
      else if (e.code === 'Digit1') {
        if (this.player.useHealthPotion()) this.ui.showToast('Ramuan Darah digunakan (+60 HP)');
      } else if (e.code === 'Digit2') {
        if (this.player.useFoodSupply()) this.ui.showToast('Makanan dimakan (+60 Stamina & +25 HP)');
      } else if (e.code === 'KeyF') {
        const npc = this.questSys.getNearbyNPC(this.player.position);
        if (npc) this.openNPCDialogue(npc);
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state === 'PLAYING' && !this.ui.isAnyModalOpen() && e.button === 0) {
        this.combat.performBasicAttack((en) => this.onEnemyKill(en));
      }
    });

    this.ui.onFastTravel = (loc) => {
      const y = this.world.getTerrainHeight(loc.x, loc.z);
      this.player.position.set(loc.x, y, loc.z);
      this.player.checkpoint.set(loc.x, y, loc.z);
      this.audio.playInteract();
      this.ui.showToast(`Fast Travel ke ${loc.name}`);
    };

    // 6. Camera & System Settings
    document.getElementById('opt-cam-dist').addEventListener('input', (e) => this.cameraCtrl.setDistance(e.target.value));
    document.getElementById('opt-cam-fov').addEventListener('input', (e) => this.cameraCtrl.setFOV(e.target.value));
    document.getElementById('opt-sens').addEventListener('input', (e) => { this.cameraCtrl.sensitivity = parseFloat(e.target.value); });
    document.getElementById('opt-invert-y').addEventListener('change', (e) => { this.cameraCtrl.invertY = e.target.checked; });
    document.getElementById('opt-volume').addEventListener('input', (e) => { this.audio.init(); this.audio.setVolume(e.target.value); });
    document.getElementById('opt-quality').addEventListener('change', (e) => {
      const q = e.target.value;
      this.renderer.setPixelRatio(q === 'low' ? 1 : q === 'medium' ? 1.5 : Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = q !== 'low';
    });

    document.getElementById('btn-mute-toggle').addEventListener('click', (e) => {
      this.audio.init();
      e.target.textContent = this.audio.toggleMute() ? '🔇' : '🔊';
    });

    document.getElementById('btn-pause').addEventListener('click', () => this.togglePause());
    document.getElementById('btn-resume').addEventListener('click', () => this.togglePause());
    document.getElementById('btn-pause-save').addEventListener('click', () => this.saveGame());
    document.getElementById('btn-pause-settings').addEventListener('click', () => this.ui.toggleModal('panel-settings'));
    document.getElementById('btn-to-menu').addEventListener('click', () => {
      document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
      document.getElementById('hud').classList.add('hidden');
      document.getElementById('main-menu').classList.remove('hidden');
      this.state = 'MENU';
    });

    document.getElementById('btn-respawn').addEventListener('click', () => {
      this.player.respawn();
      document.getElementById('panel-death').classList.add('hidden');
      this.ui.showToast('Bangkit kembali di Checkpoint!');
    });

    document.getElementById('btn-save-now').addEventListener('click', () => this.saveGame());
    document.getElementById('btn-reset-save').addEventListener('click', () => {
      localStorage.removeItem('war_hunter_x_pc_save');
      this.ui.showToast('Data akun & save direset.');
    });
  }

  openProfileEditor() {
    document.getElementById('input-player-name').value = this.player.profile.name;
    this.ui.toggleModal('panel-profile');
  }

  enterGame() {
    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    this.ui.syncProfileUI(this.player);
    this.state = 'PLAYING';
  }

  togglePause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      document.getElementById('panel-pause').classList.remove('hidden');
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      document.getElementById('panel-pause').classList.add('hidden');
    }
  }

  openNPCDialogue(npc) {
    this.audio.playInteract();
    document.getElementById('npc-role').textContent = npc.role;
    document.getElementById('npc-name').textContent = npc.name;
    document.getElementById('npc-text').textContent = npc.dialogue;

    const act = document.getElementById('dialogue-actions');
    act.innerHTML = '';

    const restockBtn = document.createElement('button');
    restockBtn.className = 'ios-btn small vibrant-blue';
    restockBtn.textContent = 'Ambil Supply Makanan & Darah (+2)';
    restockBtn.onclick = () => {
      this.player.supplies.food += 2;
      this.player.supplies.potion += 2;
      this.player.stats.hp = this.player.stats.maxHp;
      this.saveGame();
      document.getElementById('dialogue-modal').classList.add('hidden');
      this.ui.showToast('Supply Makanan & Ramuan Darah terisi!');
    };

    const closeBtn = document.createElement('button');
    closeBtn.className = 'ios-btn small';
    closeBtn.textContent = 'Tutup';
    closeBtn.onclick = () => document.getElementById('dialogue-modal').classList.add('hidden');

    act.append(restockBtn, closeBtn);
    document.getElementById('dialogue-modal').classList.remove('hidden');
  }

  onEnemyKill(enemy) {
    this.ui.showToast(`${enemy.name} tumbang! (+${enemy.xp} XP)`);
    if (this.player.gainXP(enemy.xp)) {
      this.ui.showToast(`LEVEL UP! Sekarang Level ${this.player.stats.level}`);
    }
    const qRes = this.questSys.registerEnemyKill(enemy, this.player);
    if (qRes && qRes.completedQuest) {
      this.ui.showToast(`Misi Selesai: ${qRes.completedQuest.title}!`);
    }
    this.saveGame();
  }

  saveGame() {
    const data = {
      profile: this.player.profile,
      stats: this.player.stats,
      supplies: this.player.supplies,
      pos: { x: this.player.position.x, y: this.player.position.y, z: this.player.position.z },
      questIdx: this.questSys.activeQuestIndex
    };
    localStorage.setItem('war_hunter_x_pc_save', JSON.stringify(data));
    document.getElementById('btn-continue').disabled = false;
    document.getElementById('continue-info').textContent = `${data.profile.name} • Lv.${data.stats.level}`;
  }

  loadSavedProfile() {
    const raw = localStorage.getItem('war_hunter_x_pc_save');
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      Object.assign(this.player.profile, data.profile);
      this.player.rebuildCharacterModel();
      this.ui.syncProfileUI(this.player);
      document.getElementById('btn-continue').disabled = false;
      document.getElementById('continue-info').textContent = `${data.profile.name} • Lv.${data.stats.level}`;
    } catch (e) { console.error(e); }
  }

  loadFullSave() {
    const raw = localStorage.getItem('war_hunter_x_pc_save');
    if (!raw) return;
    const data = JSON.parse(raw);
    Object.assign(this.player.profile, data.profile);
    Object.assign(this.player.stats, data.stats);
    Object.assign(this.player.supplies, data.supplies);
    this.player.position.set(data.pos.x, data.pos.y, data.pos.z);
    this.player.mesh.position.copy(this.player.position);
    this.questSys.activeQuestIndex = data.questIdx || 0;
    this.player.rebuildCharacterModel();
    this.ui.syncProfileUI(this.player);
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    const paused = this.state !== 'PLAYING' || this.ui.isAnyModalOpen();

    this.world.update(dt, this.player.position, this.elapsed);
    this.player.update(dt, this.cameraCtrl.yaw, paused, this.elapsed);
    this.cameraCtrl.update(dt, this.player.position, this.state, this.elapsed);
    const activeBoss = this.combat.update(dt, paused, this.camera);
    this.questSys.update(this.elapsed);

    if (this.state === 'PLAYING') {
      const npc = this.questSys.getNearbyNPC(this.player.position);
      const prompt = document.getElementById('interact-prompt');
      if (npc && !this.ui.isAnyModalOpen()) {
        prompt.classList.remove('hidden');
        document.getElementById('interact-text').textContent = `Bicara dengan ${npc.name}`;
      } else {
        prompt.classList.add('hidden');
      }

      if (this.player.isDead) document.getElementById('panel-death').classList.remove('hidden');
      this.ui.updateHUD(this.player, this.world, this.combat, this.questSys, activeBoss);
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => new WarHunterApp());