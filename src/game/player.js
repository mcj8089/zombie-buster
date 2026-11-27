// src/game/player.js — 玩家单位：移动 / 换弹 / 受击 / 瞄准 / 绘制
// 美术说明：身体（player_idle_nogun / player_run_nogun，已去掉烘焙的枪）与可独立旋转的步枪
// （player_gun）分离绘制；枪随"仰角 aimAngle + 朝向 facing"实时旋转，子弹从真实枪口出膛。
import { GAME_CONFIG } from '../../config/game.config.js';
import { Sprites } from '../art/sprites.js';

const V = GAME_CONFIG.view;
const P = GAME_CONFIG.player;
const BASE_H = 150;
const AIM_RATE = 1.9;      // 仰角上下调节速度（弧度/秒）
const AIM_MAX = 1.32;      // 最大仰角/俯角（约 75°）

// —— 身体精灵（460x460，中心 230,230）中的"握枪手部"锚点（相对身体图像中心的像素偏移）——
// 站立与跑动的手臂姿态不同，按姿态分别取用（由 tools/build_warrior_assets.py 肤色质心自动定位）。
const RUN_HAND_OFF  = { x: 74.0,  y: -49.9 };   // 跑动：双臂前伸、手在胸口略偏前
const IDLE_HAND_OFF = { x: 47.6,  y: -23.6 };   // 站立：双手在胸前持握位置
// —— 步枪精灵（player_gun 1006x424，原生约 -3.4° 上仰）中的枪托(握把端)与枪口 ——
const GUN_W = 1006, GUN_H = 424;
const GUN_STOCK_X = 338, GUN_STOCK_Y = 185;    // 枪托像素坐标（绘制时对齐枢轴 0,0）
const GUN_MUZZLE_X = 999, GUN_MUZZLE_Y = 146;  // 枪口像素坐标
const GUN_LEN = 662.1;                          // 枪托→枪口长度（精灵像素）
// 枪原生朝向与水平夹角（弧度，负=枪口略上扬）；绘制时减去，使 aimAngle=0 时枪管水平朝前。
const GUN_ANGLE = -3.3766 * Math.PI / 180;
// 枪相对身体的缩放（换算到 460 身体空间；0.32 ≈ 枪长为身高的 42%）。
const GUN_REL = 0.32;

export class Player {
  constructor() {
    this.x = P.x; this.y = V.groundY;
    this.h = BASE_H * P.scale;
    this.hp = P.hp; this.maxHp = P.hp;
    this.ammo = P.magSize; this.magSize = P.magSize;
    this.reserve = 120;
    this.reloading = false; this.reloadT = 0;
    this.fireCd = 0; this.invulnT = 0;
    this.facing = 1;            // 朝向：1=右，-1=左（由移动/鼠标方向决定）
    this.aimAngle = 0;          // 仰角（弧度）：0=水平，负=上抬，正=下压
    this.moving = false;
    this.recoil = 0;
    this.t = 0; this.alive = true;
    this.score = 0; this.kills = 0;
  }

  bobOff() { return this.moving ? Math.sin(this.t * 12) * 3 : Math.sin(this.t * 3) * 1.5; }

  // 身体中心（底部中心锚点 + 呼吸 bob + 后坐力位移）
  _body() {
    const body = Sprites.get(this.moving ? 'player_run_nogun' : 'player_idle_nogun');
    const sBody = body ? (this.h / body.height) : (this.h / BASE_H);
    const fx = this.facing < 0 ? -1 : 1;
    const recoilX = -this.recoil * 6 * (this.h / BASE_H);
    const bx = this.x + recoilX;
    const by = this.y - this.h / 2 + this.bobOff();
    return { body, sBody, fx, bx, by };
  }

  // 计算枪托（手部）枢轴与枪口的世界坐标
  _gunGeom() {
    const { body, sBody, fx, bx, by } = this._body();
    const gun = Sprites.get('player_gun');
    // 枢轴：身体手部锚点（屏幕坐标），站立/跑动握枪位置不同
    const hand = this.moving ? RUN_HAND_OFF : IDLE_HAND_OFF;
    const pivX = bx + fx * sBody * hand.x;
    const pivY = by + sBody * hand.y;
    // 枪口：从枢轴沿 (facing*cos仰角, sin仰角) 方向延伸一个枪长（与绘制严格一致）
    const sGun = GUN_REL * sBody;
    const L = GUN_LEN * sGun;          // 枪长（屏幕像素）
    const ae = this.aimAngle;
    const cosA = Math.cos(ae), sinA = Math.sin(ae);
    const mx = pivX + fx * L * cosA;   // 水平分量由 facing 决定方向
    const my = pivY + L * sinA;
    return { body, gun, sBody, sGun, fx, bx, by, pivX, pivY, mx, my, ae };
  }

  // 枪口位置（子弹真正出膛点）
  getMuzzle() {
    const g = this._gunGeom();
    return { x: g.mx, y: g.my };
  }

  // 由世界发射角反推（鼠标瞄准时）：保持 aimAngle 为仰角、facing 为方向
  setAimFromWorld(a) {
    this.facing = Math.cos(a) >= 0 ? 1 : -1;
    this.aimAngle = Math.atan2(Math.sin(a), this.facing * Math.cos(a));
    if (!isFinite(this.aimAngle)) this.aimAngle = 0;
  }

  canFire() { return this.alive && !this.reloading && this.ammo > 0 && this.fireCd <= 0; }
  fire() {
    this.ammo--; this.fireCd = P.fireRateMs / 1000; this.recoil = 1;
  }
  startReload() {
    if (this.reloading || this.ammo >= this.magSize || this.reserve <= 0) return false;
    this.reloading = true; this.reloadT = P.reloadMs / 1000; return true;
  }
  hurt(dmg) {
    if (this.invulnT > 0 || !this.alive) return false;
    this.hp -= dmg; this.invulnT = P.invulnMs / 1000;
    if (this.hp <= 0) { this.hp = 0; this.alive = false; }
    return true;
  }
  update(dt, input) {
    this.t += dt;
    if (this.fireCd > 0) this.fireCd -= dt;
    if (this.invulnT > 0) this.invulnT -= dt;
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 5);

    // 水平移动（移动时枪保持水平朝移动方向）
    let dir = 0;
    if (input.moveLeft()) dir -= 1;
    if (input.moveRight()) dir += 1;
    if (dir !== 0) {
      this.x += dir * P.speed * dt;
      this.x = Math.max(70, Math.min(V.width - 70, this.x));
      this.moving = true;
      this.facing = dir;        // 朝向跟随移动方向
      this.aimAngle = 0;        // 走动时枪管保持水平（朝 facing 方向）
    } else {
      this.moving = false;
    }

    // 手动调节仰角（W/↑ 上抬，S/↓ 下压）—— 改变子弹发射方向
    if (input.aimUp) this.aimAngle -= AIM_RATE * dt;
    if (input.aimDown) this.aimAngle += AIM_RATE * dt;
    this.aimAngle = Math.max(-AIM_MAX, Math.min(AIM_MAX, this.aimAngle));
    if (!isFinite(this.aimAngle)) this.aimAngle = 0;

    // 弹药安全网：弹匣与备弹均为 0 时缓慢回补，避免彻底卡死
    if (this.ammo === 0 && this.reserve === 0 && !this.reloading) {
      this._regen = (this._regen || 0) + dt;
      if (this._regen >= 0.7) { this._regen = 0; this.reserve += 3; }
    } else { this._regen = 0; }

    if (this.reloading) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        const need = this.magSize - this.ammo;
        const take = Math.min(need, this.reserve);
        this.ammo += take; this.reserve -= take;
        this.reloading = false;
      }
    }
  }
  draw(ctx) {
    const g = this._gunGeom();
    if (!g.body) return;
    const { body, gun, sBody, sGun, fx, bx, by, pivX, pivY } = g;
    Sprites.groundShadow(ctx, this.x, this.y, this.h * 0.42);
    Sprites.backlight(ctx, this.x, this.y, this.h);

    // 身体（底部中心锚点 + 朝向翻转 + 缩放）
    ctx.save();
    if (this.invulnT > 0 && Math.floor(this.t * 20) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.translate(bx, by);
    if (fx < 0) ctx.scale(-1, 1);
    ctx.scale(sBody, sBody);
    ctx.drawImage(body, -body.width / 2, -body.height / 2, body.width, body.height);
    ctx.restore();

    // 步枪：在手部枢轴处按"仰角 → 朝向 → 抵消原生枪角"的顺序变换，
    // 保证 aimAngle=0 时枪管水平朝前、子弹从真实枪口出膛（与 _gunGeom 严格一致）。
    if (gun) {
      ctx.save();
      ctx.translate(pivX, pivY);
      ctx.rotate(this.aimAngle);     // 仰角旋转（本地 +x 指向 (cos,sin)）
      ctx.scale(fx, 1);              // 随朝向水平翻转
      ctx.rotate(-GUN_ANGLE);        // 抵消枪原生 ~20° 上仰，使 aimAngle=0 → 水平
      const gw = gun.width * sGun, gh = gun.height * sGun;
      // 把枪托(stock)对齐到枢轴(0,0)
      ctx.drawImage(gun, -GUN_STOCK_X * sGun, -GUN_STOCK_Y * sGun, gw, gh);
      ctx.restore();
    }
  }
}
