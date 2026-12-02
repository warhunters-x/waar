import { WORLD_LOCATIONS } from './word.js';
import { CHARACTER_SKINS, SWORD_SKINS } from './player.js';

export class UIManager {
  constructor() {
    this.minimapCtx = document.getElementById('minimap-canvas').getContext('2d');
    this.worldmapCanvas = document.getElementById('worldmap-canvas');
    this.worldmapCtx = this.worldmapCanvas.getContext('2d');

    this.selectedLocation = null;
    this.onFastTravel = null;

    this.bindModalControls();
    this.bindWorldMapClick();
  }

  bindModalControls() {
    document.querySelectorAll('.tool-btn[data-panel]').forEach((btn) => {
      btn.addEventListener('click', () => this.toggleModal(btn.getAttribute('data-panel')));
    });

    document.querySelectorAll('.close-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.getAttribute('data-close')).classList.add('hidden');
      });
    });
  }

  toggleModal(id, cb) {
    const el = document.getElementById(id);
    if (!el) return;
    const isHidden = el.classList.contains('hidden');
    document.querySelectorAll('.modal-backdrop').forEach((m) => m.classList.add('hidden'));
    if (isHidden) {
      el.classList.remove('hidden');
      if (cb) cb();
    }
  }

  isAnyModalOpen() {
    let open = false;
    document.querySelectorAll('.modal-backdrop').forEach((m) => {
      if (!m.classList.contains('hidden')) open = true;
    });
    return open;
  }

  showToast(text) {
    const box = document.getElementById('toast-container');
    const div = document.createElement('div');
    div.className = 'toast-pill';
    div.textContent = text;
    box.appendChild(div);
    setTimeout(() => div.remove(), 3000);
  }

  syncProfileUI(player) {
    document.getElementById('menu-player-name').textContent = player.profile.name;
    document.getElementById('menu-avatar-icon').textContent = player.profile.avatar;
    const gLabel = player.profile.gender === 'female' ? 'Female Hunter' : 'Male Hunter';
    document.getElementById('menu-player-sub').textContent = `Lv.${player.stats.level} • ${gLabel} • Edit Profil`;

    document.getElementById('hud-player-name').textContent = player.profile.name;
    document.getElementById('hud-avatar-icon').textContent = player.profile.avatar;
  }

  updateHUD(player, world, combat, questSys, activeBoss) {
    const s = player.stats;
    document.getElementById('hud-level').textContent = `LV ${s.level}`;
    document.getElementById('hud-hp-fill').style.width = `${(s.hp / s.maxHp) * 100}%`;
    document.getElementById('hud-hp-text').textContent = `${Math.ceil(s.hp)} / ${s.maxHp} HP`;
    document.getElementById('hud-stamina-fill').style.width = `${(s.stamina / s.maxStamina) * 100}%`;
    document.getElementById('hud-stamina-text').textContent = `${Math.ceil(s.stamina)} STAMINA`;
    document.getElementById('hud-xp-fill').style.width = `${(s.xp / s.xpToNext) * 100}%`;

    document.getElementById('hud-potion-count').textContent = `Darah (${player.supplies.potion})`;
    document.getElementById('hud-food-count').textContent = `Makanan (${player.supplies.food})`;

    const zone = world.getLocationAt(player.position.x, player.position.z);
    document.getElementById('hud-zone').textContent = zone.name;

    const hrs = Math.floor(world.timeOfDay * 24);
    const mins = Math.floor((world.timeOfDay * 24 - hrs) * 60);
    document.getElementById('clock-widget').textContent =
      `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')} • ${hrs >= 6 && hrs < 18 ? 'DAY' : 'NIGHT'}`;

    document.getElementById('cd-skill1').style.height = `${(combat.cooldowns.skill1 / combat.maxCooldowns.skill1) * 100}%`;
    document.getElementById('cd-skill2').style.height = `${(combat.cooldowns.skill2 / combat.maxCooldowns.skill2) * 100}%`;
    document.getElementById('cd-skill3').style.height = `${(combat.cooldowns.skill3 / combat.maxCooldowns.skill3) * 100}%`;

    const q = questSys.getActiveQuest();
    if (q) {
      document.getElementById('tracker-type').textContent = q.type;
      document.getElementById('tracker-title').textContent = q.title;
      document.getElementById('tracker-desc').textContent = q.desc;
      document.getElementById('tracker-progress').textContent = q.completed ? 'MISI SELESAI!' : `Progres: ${q.currentCount} / ${q.targetCount}`;
    }

    const bossHud = document.getElementById('boss-hud');
    if (activeBoss && activeBoss.alive) {
      bossHud.classList.remove('hidden');
      document.getElementById('boss-name').textContent = activeBoss.name;
      document.getElementById('boss-hp-num').textContent = `${Math.ceil(activeBoss.hp)} / ${activeBoss.maxHp}`;
      document.getElementById('boss-hp-fill').style.width = `${(activeBoss.hp / activeBoss.maxHp) * 100}%`;
    } else {
      bossHud.classList.add('hidden');
    }

    this.renderMinimap(player, combat, questSys);
  }

  renderMinimap(player, combat, questSys) {
    const ctx = this.minimapCtx;
    const w = 164, h = 164, cx = 82, cy = 82, scale = 0.65;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0e1320';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(cx, cy, 40, 0, Math.PI * 2);
    ctx.arc(cx, cy, 72, 0, Math.PI * 2);
    ctx.stroke();

    const riverZ = (45 - player.position.z) * scale;
    ctx.fillStyle = 'rgba(255, 59, 48, 0.45)';
    ctx.fillRect(0, cy + riverZ - 6, w, 12);

    combat.enemies.forEach((e) => {
      if (!e.alive) return;
      const dx = (e.mesh.position.x - player.position.x) * scale;
      const dz = (e.mesh.position.z - player.position.z) * scale;
      if (Math.hypot(dx, dz) < 76) {
        ctx.fillStyle = e.isBoss ? '#BF5AF2' : '#FF3B30';
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dz, e.isBoss ? 5.5 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    questSys.npcs.forEach((n) => {
      const dx = (n.x - player.position.x) * scale;
      const dz = (n.z - player.position.z) * scale;
      if (Math.hypot(dx, dz) < 76) {
        ctx.fillStyle = '#30D158';
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dz, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-player.rotationY + Math.PI);
    ctx.fillStyle = '#0A84FF';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  renderWorldMap(player, combat, questSys) {
    const ctx = this.worldmapCtx;
    const w = this.worldmapCanvas.width, h = this.worldmapCanvas.height;
    const cx = w / 2, cy = h / 2, scale = 1.02;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d111c';
    ctx.fillRect(0, 0, w, h);

    // Sungai Lava
    ctx.strokeStyle = '#FF3B30';
    ctx.lineWidth = 10;
    ctx.beginPath();
    for (let wx = -280; wx <= 280; wx += 10) {
      const wz = 45 + Math.sin(wx * 0.03) * 14;
      const sx = cx + wx * scale, sy = cy + wz * scale;
      if (wx === -280) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // Wilayah Open World
    WORLD_LOCATIONS.forEach((loc) => {
      const sx = cx + loc.x * scale, sy = cy + loc.z * scale;
      ctx.beginPath();
      ctx.arc(sx, sy, loc.radius * 0.48, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(48, 209, 88, 0.1)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(48, 209, 88, 0.45)';
      ctx.stroke();

      ctx.fillStyle = '#30D158';
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff';
      ctx.font = '600 11px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(loc.name, sx, sy - 11);
    });

    // Musuh pada World Map
    combat.enemies.forEach((e) => {
      if (!e.alive) return;
      ctx.fillStyle = e.isBoss ? '#BF5AF2' : '#FF3B30';
      ctx.beginPath();
      ctx.arc(cx + e.mesh.position.x * scale, cy + e.mesh.position.z * scale, e.isBoss ? 6 : 3, 0, Math.PI * 2);
      ctx.fill();
    });

    // Target Quest
    const q = questSys.getActiveQuest();
    if (q && q.targetPos) {
      ctx.fillStyle = '#FF9500';
      ctx.beginPath();
      ctx.arc(cx + q.targetPos.x * scale, cy + q.targetPos.z * scale, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pemain
    ctx.fillStyle = '#0A84FF';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + player.position.x * scale, cy + player.position.z * scale, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  bindWorldMapClick() {
    this.worldmapCanvas.addEventListener('click', (e) => {
      const rect = this.worldmapCanvas.getBoundingClientRect();
      const clickX = ((e.clientX - rect.left) / rect.width) * this.worldmapCanvas.width;
      const clickY = ((e.clientY - rect.top) / rect.height) * this.worldmapCanvas.height;
      const cx = this.worldmapCanvas.width / 2, cy = this.worldmapCanvas.height / 2, scale = 1.02;

      let found = null;
      for (const loc of WORLD_LOCATIONS) {
        if (Math.hypot(clickX - (cx + loc.x * scale), clickY - (cy + loc.z * scale)) < 40) {
          found = loc;
          break;
        }
      }

      if (found) {
        this.selectedLocation = found;
        document.getElementById('map-selected-info').innerHTML = `<h5>${found.name}</h5><p>${found.desc}</p>`;
        document.getElementById('btn-fast-travel').disabled = false;
      }
    });

    document.getElementById('btn-fast-travel').addEventListener('click', () => {
      if (this.selectedLocation && this.onFastTravel) {
        this.onFastTravel(this.selectedLocation);
        document.getElementById('panel-map').classList.add('hidden');
      }
    });
  }

  renderWardrobe(player, onEquipChange) {
    const skinBox = document.getElementById('skin-list');
    skinBox.innerHTML = CHARACTER_SKINS.map((sk) => {
      const eq = player.profile.skinId === sk.id;
      return `
        <div class="select-card ${eq ? 'equipped' : ''}">
          <div><strong>${sk.name}</strong><p>${sk.desc}</p></div>
          <button class="ios-btn small ${eq ? 'vibrant-blue' : ''}" data-skin="${sk.id}">${eq ? 'DIPAKAI' : 'PAKAI'}</button>
        </div>
      `;
    }).join('');

    skinBox.querySelectorAll('button[data-skin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        player.profile.skinId = btn.getAttribute('data-skin');
        player.rebuildCharacterModel();
        this.renderWardrobe(player, onEquipChange);
        if (onEquipChange) onEquipChange();
      });
    });

    const swordBox = document.getElementById('sword-list');
    swordBox.innerHTML = SWORD_SKINS.map((sw) => {
      const eq = player.profile.swordId === sw.id;
      return `
        <div class="select-card ${eq ? 'equipped' : ''}">
          <div><strong>${sw.name}</strong><p>${sw.desc}</p></div>
          <button class="ios-btn small ${eq ? 'vibrant-blue' : ''}" data-sword="${sw.id}">${eq ? 'DIPAKAI' : 'PAKAI'}</button>
        </div>
      `;
    }).join('');

    swordBox.querySelectorAll('button[data-sword]').forEach((btn) => {
      btn.addEventListener('click', () => {
        player.profile.swordId = btn.getAttribute('data-sword');
        player.rebuildCharacterModel();
        this.renderWardrobe(player, onEquipChange);
        if (onEquipChange) onEquipChange();
      });
    });
  }

  renderSupplyModal(player, onConsume) {
    document.getElementById('supply-grid').innerHTML = `
      <div class="select-card">
        <div>
          <strong>🧪 Crimson Health Elixir (Stok: ${player.supplies.potion})</strong>
          <p>Memulihkan +60 HP seketika saat bertarung. Shortcut: Tombol [1]</p>
        </div>
        <button id="modal-drink-hp" class="ios-btn small vibrant-red">GUNAKAN</button>
      </div>
      <div class="select-card">
        <div>
          <strong>🍖 Roasted Wyvern Steak (Stok: ${player.supplies.food})</strong>
          <p>Memulihkan +60 Stamina & +25 HP untuk berlari dan jurus. Shortcut: Tombol [2]</p>
        </div>
        <button id="modal-eat-food" class="ios-btn small vibrant-blue">MAKAN</button>
      </div>
    `;

    document.getElementById('modal-drink-hp').onclick = () => {
      if (player.useHealthPotion()) {
        this.showToast('Darah pulih +60 HP!');
        this.renderSupplyModal(player, onConsume);
        if (onConsume) onConsume();
      } else {
        this.showToast('HP sudah penuh atau stok habis.');
      }
    };

    document.getElementById('modal-eat-food').onclick = () => {
      if (player.useFoodSupply()) {
        this.showToast('Makanan dikonsumsi (+60 Stamina, +25 HP)!');
        this.renderSupplyModal(player, onConsume);
        if (onConsume) onConsume();
      } else {
        this.showToast('Stok makanan habis.');
      }
    };
  }
}