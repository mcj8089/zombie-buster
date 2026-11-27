// src/art/sprites.js — 原创美术资源加载与绘制（全部为生成位图，禁止几何拼接）
export const Sprites = {
  images: {},
  manifest: [
    'player_idle_nogun', 'player_run_nogun', 'player_gun',
    'zombie_walker', 'zombie_runner', 'zombie_brute', 'zombie_spitter', 'zombie_boss',
    'muzzle_flash', 'explosion', 'blood_splat', 'bullet', 'acid_spit',
    'pickup_ammo', 'pickup_health',
    'gameicon', 'icon_heart', 'icon_skull', 'icon_ammo',
    'bg_stage1', 'bg_stage2', 'bg_stage3', 'bg_stage4', 'share_card_bg',
  ],
  loadAll() {
    const base = (window.ASSET_BASE || 'assets') + '/images/';
    const jobs = this.manifest.map((name) => new Promise((res) => {
      const im = new Image();
      im.onload = () => { this.images[name] = im; res(); };
      im.onerror = () => { this.images[name] = null; res(); };
      im.src = base + name + '.png';
    }));
    return Promise.all(jobs).then(() => { window.__SPRITES = this; });
  },
  get(name) { return this.images[name] || null; },
  // 角色背光：在角色身后叠一层柔和光晕，使其从暗背景中凸显（非几何占位，仅为打光）
  backlight(ctx, x, y, h, color = '255,228,180', strength = 0.16) {
    const r = h * 0.62;
    const cy = y - h * 0.42;
    const g = ctx.createRadialGradient(x, cy, 0, x, cy, r);
    g.addColorStop(0, `rgba(${color},${strength})`);
    g.addColorStop(0.6, `rgba(${color},${strength * 0.35})`);
    g.addColorStop(1, `rgba(${color},0)`);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, cy, r, 0, 6.28); ctx.fill();
    ctx.restore();
  },
  // 角色落地阴影（贴地椭圆），增强体积感与场景贴合
  groundShadow(ctx, x, y, w) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, w, w * 0.34, 0, 0, 6.28);
    ctx.fill();
    ctx.restore();
  },
  // 在 (x,y) 锚点（默认中心）绘制精灵，支持缩放/翻转/旋转/透明/ tint
  draw(ctx, name, x, y, opts = {}) {
    const im = this.images[name];
    if (!im) return;
    const scale = opts.scale || 1;
    const w = (opts.w || im.width) * scale;
    const h = (opts.h || im.height) * scale;
    ctx.save();
    ctx.globalAlpha = opts.alpha != null ? opts.alpha : 1;
    ctx.translate(x, y);
    if (opts.rotation) ctx.rotate(opts.rotation);
    ctx.scale(opts.flip ? -1 : 1, 1);
    if (opts.tint) { ctx.globalCompositeOperation = 'source-atop'; }
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
    ctx.restore();
  },
};
