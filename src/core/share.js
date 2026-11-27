// src/core/share.js — 社媒分享（9 平台 + 原生 Web Share + 分享卡片 + 复制链接）
import { I18n } from './i18n.js';

const SHARE_URL = () => {
  // 优先用当前页面地址；若被嵌在不可分享环境则回退到站点域名
  let u = location.href.split('#')[0];
  try { if (new URL(u).hostname === 'localhost' || u.includes('127.0.0.1')) u = 'https://pipygames.com'; } catch (e) {}
  return u;
};

export const Share = {
  platforms: [
    { id: 'facebook',  label: 'Facebook',  color: '#1877F2', special: false },
    { id: 'twitter',   label: 'X',         color: '#000000', special: false },
    { id: 'reddit',    label: 'Reddit',    color: '#FF4500', special: false },
    { id: 'whatsapp',  label: 'WhatsApp',  color: '#25D366', special: false },
    { id: 'telegram',  label: 'Telegram',  color: '#229ED9', special: false },
    { id: 'linkedin',  label: 'LinkedIn',  color: '#0A66C2', special: false },
    { id: 'youtube',   label: 'YouTube',   color: '#FF0000', special: true },
    { id: 'tiktok',    label: 'TikTok',    color: '#010101', special: true },
    { id: 'instagram', label: 'Instagram', color: '#C13584', special: true },
  ],

  // 移动端优先调用系统原生分享面板
  async webShare(nickname) {
    const url = SHARE_URL();
    const text = nickname
      ? I18n.t('shareInvite').replace('{name}', nickname)
      : I18n.t('shareText');
    if (navigator.share) {
      try { await navigator.share({ title: I18n.t('shareTitle'), text, url }); return true; }
      catch (e) { /* 用户取消，回退到面板 */ }
    }
    return false;
  },

  // 桌面端：按平台打开官方分享 URL
  open(platform, nickname) {
    const url = encodeURIComponent(SHARE_URL());
    const text = encodeURIComponent(nickname
      ? I18n.t('shareInvite').replace('{name}', nickname)
      : I18n.t('shareText'));
    const title = encodeURIComponent(I18n.t('shareTitle'));
    const map = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      twitter: `https://twitter.com/intent/tweet?url=${url}&text=${text}`,
      reddit: `https://www.reddit.com/submit?url=${url}&title=${text}`,
      whatsapp: `https://api.whatsapp.com/send?text=${text}%20${url}`,
      telegram: `https://t.me/share/url?url=${url}&text=${text}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
    };
    if (map[platform]) { window.open(map[platform], '_blank', 'noopener'); return 'link'; }
    // YouTube / TikTok / Instagram：生成卡片 + 复制链接，引导到 App 发布
    return 'card';
  },

  async copyLink() {
    const url = SHARE_URL();
    try { await navigator.clipboard.writeText(url); return true; }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = url;
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (_) {}
      document.body.removeChild(ta); return true;
    }
  },

  // 生成分享卡片（截取当前游戏画面 + 昵称 + Logo + 站点 + 装饰二维码）
  async generateCard(gameCanvas, nickname) {
    const W = 540, H = 960;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    x.fillStyle = '#0b0e14'; x.fillRect(0, 0, W, H);
    try {
      const bg = await loadImg('share_card_bg.png');
      drawCover(x, bg, 0, 0, W, H);
    } catch (e) {}
    x.fillStyle = 'rgba(8,10,16,0.5)'; x.fillRect(0, 0, W, H);

    // 游戏画面截图（圆角裁切）
    const sx = 24, sy = 110, sw = W - 48, sh = 340;
    x.save();
    roundRect(x, sx, sy, sw, sh, 18); x.clip();
    if (gameCanvas) x.drawImage(gameCanvas, sx, sy, sw, sh);
    x.restore();
    x.strokeStyle = '#ff7a33'; x.lineWidth = 4; roundRect(x, sx, sy, sw, sh, 18); x.stroke();

    // Logo
    try {
      const logo = await loadImg('gameicon.png');
      const lw = 96; x.drawImage(logo, W / 2 - lw / 2, 24, lw, lw);
    } catch (e) {}

    // 标题
    x.textAlign = 'center';
    x.fillStyle = '#ffffff'; x.font = 'bold 38px "Arial Black", sans-serif';
    x.fillText(I18n.t('title'), W / 2, sy + sh + 56);
    x.fillStyle = '#9be564'; x.font = '20px sans-serif';
    x.fillText(I18n.t('subtitle'), W / 2, sy + sh + 88);

    // 邀请文案（自动换行）
    const line = nickname
      ? I18n.t('shareInvite').replace('{name}', nickname)
      : I18n.t('shareText');
    x.fillStyle = '#f4f1e8'; x.font = '22px sans-serif';
    wrapText(x, line, W / 2, sy + sh + 140, W - 80, 30);

    // 站点网址
    x.fillStyle = '#ff7a33'; x.font = 'bold 26px "Arial Black", sans-serif';
    x.fillText('pipygames.com', W / 2, H - 70);

    // 装饰二维码块（接入真实二维码库时可替换为可扫码图案）
    drawFauxQR(x, W / 2 - 55, H - 220, 110);

    return c.toDataURL('image/png');
  },
};

// —— 工具函数 ——
function loadImg(src) {
  const base = (window.ASSET_BASE || 'assets') + '/images/';
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = base + src;
  });
}
function drawCover(x, img, dx, dy, dw, dh) {
  const r = Math.max(dw / img.width, dh / img.height);
  const w = img.width * r, h = img.height * r;
  x.drawImage(img, dx + (dw - w) / 2, dy + (dh - h) / 2, w, h);
}
function roundRect(x, rx, ry, rw, rh, rad) {
  x.beginPath();
  x.moveTo(rx + rad, ry);
  x.arcTo(rx + rw, ry, rx + rw, ry + rh, rad);
  x.arcTo(rx + rw, ry + rh, rx, ry + rh, rad);
  x.arcTo(rx, ry + rh, rx, ry, rad);
  x.arcTo(rx, ry, rx + rw, ry, rad);
  x.closePath();
}
function wrapText(x, text, cx, y, maxW, lh) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    const test = line + w + ' ';
    if (x.measureText(test).width > maxW && line) { x.fillText(line, cx, yy); line = w + ' '; yy += lh; }
    else line = test;
  }
  x.fillText(line, cx, yy);
}
function drawFauxQR(x, px, py, s) {
  x.fillStyle = '#ffffff'; x.fillRect(px - 6, py - 6, s + 12, s + 12);
  x.fillStyle = '#0b0e14';
  const n = 11, cell = s / n;
  let seed = 1337;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (rnd() > 0.5) x.fillRect(px + i * cell, py + j * cell, cell, cell);
  }
  // 三个定位角
  const eye = (ex, ey) => { x.fillStyle = '#0b0e14'; x.fillRect(ex, ey, cell * 3, cell * 3); x.fillStyle = '#fff'; x.fillRect(ex + cell * 0.5, ey + cell * 0.5, cell * 2, cell * 2); x.fillStyle = '#0b0e14'; x.fillRect(ex + cell, ey + cell, cell, cell); };
  eye(px, py); eye(px + s - cell * 3, py); eye(px, py + s - cell * 3);
}
