/**
 * The shadow-surfer: a silhouette rider on a glowing energy board, with a 10-segment Verlet
 * ribbon scarf that trails behind and reacts to speed, flips and the plunge. Visual only: the
 * physics never reads anything here.
 */

const SEGMENTS = 10;

/** How the rider reads: scarf length from the gear, and the Surge charge. */
export interface Look {
  scarf: number;
  surgeReady: boolean;
  /** 0..1 while a Surge burns. */
  surgeOn: number;
  /** Posture, each eased by the renderer: 0..1 crouch on dives, -1..1 lean (uphill leans back), 0..1 arms thrown out at the peak. */
  crouch: number;
  lean: number;
  arms: number;
  /** -1..1 eased vertical acceleration: positive presses the knees down (troughs), negative extends them (jump apex). */
  flex: number;
  /** Rider skin id. */
  skin: string;
  /** Board id: each one is its own shape. */
  board: string;
  /** 0..1 eased while airborne. */
  air: number;
  /** 1 at touchdown, fading to 0: the knees take the landing. */
  land: number;
  /** Which move this jump gets: 0 stretch, 1 grab, 2 star, 3 flip. */
  trick: number;
  /** Cosmetic body rotation in radians (a flip). Physics never reads it. */
  spin: number;
}

export class Surfer {
  private x = new Float32Array(SEGMENTS);
  private y = new Float32Array(SEGMENTS);
  private ox = new Float32Array(SEGMENTS);
  private oy = new Float32Array(SEGMENTS);
  private ready = false;

  reset(): void {
    this.ready = false;
  }

  /** A rounded, tapered limb between two points, filled with the current fill style. */
  private limb(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, w0: number, w1: number): void {
    const dx = bx - ax;
    const dy = by - ay;
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    ctx.beginPath();
    ctx.moveTo(ax + (nx * w0) / 2, ay + (ny * w0) / 2);
    ctx.lineTo(bx + (nx * w1) / 2, by + (ny * w1) / 2);
    ctx.lineTo(bx - (nx * w1) / 2, by - (ny * w1) / 2);
    ctx.lineTo(ax - (nx * w0) / 2, ay - (ny * w0) / 2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ax, ay, w0 / 2, 0, Math.PI * 2);
    ctx.arc(bx, by, w1 / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * The board: a real deck with an upturned nose and tail, a lit core strip, and a jet at the tail
   * that burns with speed. Each board id has its own length, thickness and rocker.
   */
  private deck(ctx: CanvasRenderingContext2D, s: number, color: string, id: string, speed: number): void {
    const shape: Record<string, [number, number, number, number]> = {
      // length, thickness, nose lift, tail lift
      wake: [19, 2.6, 3.2, 2.2],
      anchor: [17, 3.6, 2.0, 1.4],
      feather: [22, 1.9, 3.8, 3.0],
      tempest: [20, 3.0, 3.4, 2.6],
      cinder: [19, 2.8, 3.0, 2.0],
      rime: [20, 2.2, 3.6, 2.8],
    };
    const [len, th, nose, tail] = shape[id] ?? shape.wake;
    ctx.fillStyle = "#14101c";
    ctx.beginPath();
    ctx.moveTo(-len * s, -tail * s);
    ctx.quadraticCurveTo(-(len - 4) * s, th * s * 0.5, -(len - 9) * s, th * s * 0.5);
    ctx.lineTo((len - 9) * s, th * s * 0.5);
    ctx.quadraticCurveTo((len - 3) * s, th * s * 0.4, len * s, -nose * s);
    ctx.quadraticCurveTo((len - 2) * s, (-nose + 1.2) * s, (len - 8) * s, -th * s * 0.6);
    ctx.lineTo(-(len - 8) * s, -th * s * 0.6);
    ctx.quadraticCurveTo(-(len - 2) * s, (-tail + 1.1) * s, -len * s, -tail * s);
    ctx.closePath();
    ctx.fill();
    // The lit core strip along the deck, and a bright nose tip.
    ctx.fillStyle = `rgb(${color})`;
    ctx.fillRect(-(len - 6) * s, -th * s * 0.3, (2 * len - 12) * s, th * s * 0.55);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(-(len - 9) * s, -th * s * 0.18, (2 * len - 18) * s, 0.7 * s);
    ctx.beginPath();
    ctx.arc((len - 0.8) * s, -nose * s, 1.2 * s, 0, Math.PI * 2);
    ctx.fill();
    // The tail jet: a small flame that grows with speed.
    const jet = Math.min(1, speed / 1600);
    ctx.globalCompositeOperation = "lighter";
    const jg = ctx.createLinearGradient(-len * s, 0, -(len + 6 + 14 * jet) * s, 0);
    jg.addColorStop(0, `rgba(${color},${0.35 + 0.5 * jet})`);
    jg.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = jg;
    ctx.fillRect(-(len + 6 + 14 * jet) * s, -tail * s - 1.4 * s, (6 + 14 * jet) * s, 2.8 * s);
    ctx.globalCompositeOperation = "source-over";
  }

  /** Steps the scarf in screen space so it follows the camera smoothly. */
  private scarf(ax: number, ay: number, speed: number, under: boolean, dt: number, seg: number): void {
    if (!this.ready) {
      for (let i = 0; i < SEGMENTS; i++) {
        this.x[i] = this.ox[i] = ax - i * seg;
        this.y[i] = this.oy[i] = ay;
      }
      this.ready = true;
    }
    const drag = under ? 0.82 : 0.9;
    const wind = Math.min(2.2, speed / 700) * (under ? 0.5 : 1);
    const grav = under ? -0.05 : 0.35;
    const k = Math.min(2, dt * 60);
    this.x[0] = ax;
    this.y[0] = ay;
    for (let i = 1; i < SEGMENTS; i++) {
      const vx = (this.x[i] - this.ox[i]) * drag;
      const vy = (this.y[i] - this.oy[i]) * drag;
      this.ox[i] = this.x[i];
      this.oy[i] = this.y[i];
      this.x[i] += vx - wind * k;
      this.y[i] += vy + grav * k + Math.sin(performance.now() / 160 + i) * 0.25;
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < SEGMENTS; i++) {
        const dx = this.x[i] - this.x[i - 1];
        const dy = this.y[i] - this.y[i - 1];
        const d = Math.hypot(dx, dy) || 1;
        const f = (d - seg) / d;
        this.x[i] -= dx * f;
        this.y[i] -= dy * f;
      }
    }
  }

  /**
   * Draws the rider at screen (sx, sy). `angle` is the board angle in world space (counter-
   * clockwise); `size` scales the figure; `color` is the aura's rgb triple as a css rgb() body.
   */
  draw(ctx: CanvasRenderingContext2D, sx: number, sy: number, angle: number, size: number, color: string, tuck: boolean, _grounded: boolean, under: boolean, speed: number, dt: number, light: number, o: Look): void {
    const rot = -angle;
    const s = size / 10;
    // Scarf anchor: the rider's neck, rotated with the board.
    const lx = (1.5 + (tuck ? 0 : o.lean * -4)) * s;
    const ly = (tuck ? -18 : -24 + o.crouch * 7) * s;
    const nx = sx + lx * Math.cos(rot) - ly * Math.sin(rot);
    const ny = sy + lx * Math.sin(rot) + ly * Math.cos(rot);
    // The scarf is the light made visible: it shortens and dims as the light fades.
    const lit = 0.4 + 0.6 * light;
    this.scarf(nx, ny, speed, under, dt, 5.2 * s * o.scarf * lit);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalCompositeOperation = "lighter";
    for (let i = 1; i < SEGMENTS; i++) {
      const t = 1 - i / SEGMENTS;
      ctx.strokeStyle = `rgba(${color},${(0.35 + 0.6 * t) * (0.5 + 0.5 * light)})`;
      ctx.lineWidth = Math.max(1, 5 * s * t + 1);
      ctx.beginPath();
      ctx.moveTo(this.x[i - 1], this.y[i - 1]);
      ctx.lineTo(this.x[i], this.y[i]);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rot);
    if (o.spin !== 0) {
      ctx.translate(0, -11 * s);
      ctx.rotate(-o.spin);
      ctx.translate(0, 11 * s);
    }
    // Energy board: a bright core with a soft glow and a wake of light underneath.
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = `rgba(${color},0.35)`;
    ctx.beginPath();
    ctx.ellipse(0, 1 * s, 22 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    this.deck(ctx, s, color, o.board, speed);
    // Surge charge: a shimmer runs down the board when it is ready, and the board burns while it lasts.
    if (o.surgeOn > 0) {
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.4 * o.surgeOn})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24 * s, 4.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    } else if (o.surgeReady) {
      const p = (performance.now() / 900) % 1;
      const gx = (-18 + 36 * p) * s;
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillRect(gx - 2 * s, -2.4 * s, 4 * s, 4.8 * s);
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(gx - 6 * s, -2.4 * s, 12 * s, 4.8 * s);
    }

    // The rider: hooded, caped, boots fixed to the deck. Knees take the vertical acceleration.
    const cr = tuck ? 0 : Math.min(1.5, o.crouch + o.land * 0.95);
    const grab = o.trick === 1 && o.air > 0.4 && !tuck;
    const star = o.trick === 2 && o.air > 0.4 && !tuck;
    const lift = tuck ? 0 : o.air * (grab ? 3.6 : star ? 3 : 1.1);
    const lean = tuck ? 0 : o.lean * -4;
    const arms = tuck ? 0 : o.arms;
    const flex = tuck ? 0.5 : Math.max(-1, Math.min(1, o.flex));
    const hip = (tuck ? -10 : -15 + cr * 4) + flex * 3.4;
    const shoulder = tuck ? -18 : -25 + cr * 7 + flex * 2;
    const BX = star ? -9.5 : grab ? -4.5 : -6.5 - o.land * 1.6;
    const FX = star ? 9.5 : grab ? 7.5 : 6.5 + o.land * 1.6;
    const hx = lean * 0.3;
    const sxn = 1.5 + lean;
    const hcx = 2.5 + lean;
    const hcy = shoulder - 5.4;
    const now = performance.now() / 1000;
    const cs = Math.min(1.6, speed / 900);
    // Cloak: from the shoulders, trailing opposite to travel; tail flutters, and drops with a compressed stance.
    const tailX = (-14 - 20 * cs) * s;
    const flutter = Math.sin(now * 9 + speed * 0.002) * (1.4 + 2.6 * cs) * s;
    const tailY = (shoulder + 14 - flex * 3 - cr * 2) * s + flutter;
    const mid2X = (-6 - 9 * cs) * s;
    const sk = o.skin;
    ctx.fillStyle = sk === "ronin" ? "#34121a" : sk === "kitsune" ? "#2b1a12" : sk === "valkyrie" ? "#16233d" : "#171226";
    // Coat: a fitted jacket that breaks into two long tails, one longer than the other, and a sash that streams behind.
    ctx.beginPath();
    ctx.moveTo((sxn + 2.5) * s, (shoulder - 1) * s);
    ctx.quadraticCurveTo(mid2X, (shoulder + 1) * s + flutter * 0.2, tailX, tailY - 3 * s);
    ctx.lineTo(tailX + 5 * s, tailY + 1 * s + flutter * 0.4);
    ctx.lineTo(tailX - 3 * s, tailY + 7 * s + flutter * 1.2);
    ctx.quadraticCurveTo(mid2X + 2 * s, (hip + 4) * s, (hx - 1) * s, (hip + 2) * s);
    ctx.lineTo((sxn - 3) * s, (shoulder + 1) * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(${color},0.85)`;
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(hx * s, (hip + 0.5) * s);
    ctx.quadraticCurveTo(mid2X * 0.8, (hip + 5) * s + flutter * 0.5, tailX - 9 * s - 6 * cs * s, (hip + 7 + flex * 2) * s + flutter * 1.4);
    ctx.stroke();
    // The body is built from solid, tapered shapes: thighs, shins, boots, a shaped torso, bent arms.
    const BODY = "#0c0a14";
    const EDGE = "#1d1830";
    ctx.fillStyle = BODY;
    const L1 = 8.2 * s;
    const L2 = 8.2 * s;
    for (let k = 0; k < 2; k++) {
      const fx = (k === 0 ? BX : FX) * s;
      const fy = (-2.2 - lift) * s;
      const hxx = (hx + (k === 0 ? -2 : 2)) * s;
      const hyy = hip * s;
      let dx = hxx - fx;
      let dy = hyy - fy;
      let d = Math.hypot(dx, dy);
      const dMax = L1 + L2 - 0.2;
      if (d > dMax) {
        dx *= dMax / d;
        dy *= dMax / d;
        d = dMax;
      }
      const a = (d * d + L1 * L1 - L2 * L2) / (2 * d);
      const hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      const ux = dx / d;
      const uy = dy / d;
      const kx = fx + ux * a + uy * hh;
      const ky = fy + uy * a - ux * hh;
      // The far leg a shade lighter, so two legs read as two.
      ctx.fillStyle = k === 0 ? EDGE : BODY;
      this.limb(ctx, fx + dx, fy + dy, kx, ky, 6.2 * s, 4.6 * s);
      this.limb(ctx, kx, ky, fx, fy, 4.6 * s, 3.4 * s);
      // Boot: a heel block and a toe cap planted on the deck.
      ctx.fillStyle = BODY;
      ctx.beginPath();
      const bl = lift * s;
      ctx.moveTo(fx - 3.4 * s, -2.9 * s - bl);
      ctx.lineTo(fx + 4.4 * s, -2.9 * s - bl);
      ctx.lineTo(fx + 4.9 * s, -1.0 * s - bl);
      ctx.lineTo(fx + 3.2 * s, -0.5 * s - bl);
      ctx.lineTo(fx - 3.6 * s, -0.5 * s - bl);
      ctx.closePath();
      ctx.fill();
    }
    // Torso: wide at the shoulder, narrow at the waist, leaning with the rider.
    ctx.fillStyle = BODY;
    ctx.beginPath();
    ctx.moveTo((hx - 3.6) * s, (hip + 0.6) * s);
    ctx.lineTo((hx + 3.4) * s, (hip + 0.6) * s);
    ctx.quadraticCurveTo((sxn + 3.6) * s, ((hip + shoulder) / 2 + 1) * s, (sxn + 4.6) * s, (shoulder + 1.8) * s);
    ctx.lineTo((sxn + 2.6) * s, (shoulder - 2.2) * s);
    ctx.lineTo((sxn - 2.8) * s, (shoulder - 1.8) * s);
    ctx.quadraticCurveTo((sxn - 4.6) * s, ((hip + shoulder) / 2) * s, (hx - 3.6) * s, (hip + 0.6) * s);
    ctx.closePath();
    ctx.fill();
    // Belt and a chest strap, in the board's colour.
    ctx.strokeStyle = `rgba(${color},0.8)`;
    ctx.lineWidth = 1.1 * s;
    ctx.lineCap = "butt";
    ctx.beginPath();
    ctx.moveTo((hx - 3.6) * s, (hip + 0.2) * s);
    ctx.lineTo((hx + 3.4) * s, (hip + 0.2) * s);
    ctx.moveTo((sxn - 3.2) * s, (shoulder + 3.2) * s);
    ctx.lineTo((hx + 3) * s, (hip - 1.4) * s);
    ctx.stroke();
    ctx.lineCap = "round";
    // Arms: shoulder, a bent elbow, a gloved hand.
    const bend = tuck ? 1 : 1 - arms * 0.85;
    const hand = (ox: number, oy: number, color2: string): void => {
      const ax = sxn * s;
      const ay = (shoulder + 2) * s;
      const bx = ox * s;
      const by = oy * s;
      const ex = (ax + bx) / 2;
      const ey = (ay + by) / 2 + 3.2 * s * bend;
      ctx.fillStyle = color2;
      this.limb(ctx, ax, ay, ex, ey, 4.2 * s, 3.4 * s);
      this.limb(ctx, ex, ey, bx, by, 3.4 * s, 2.8 * s);
      ctx.fillStyle = "#26203a";
      ctx.beginPath();
      ctx.arc(bx, by, 2.1 * s, 0, Math.PI * 2);
      ctx.fill();
    };
    if (tuck) {
      hand(7, hip + 2, BODY);
    } else if (grab) {
      // Rear hand reaches down to the deck, the front hand balances out.
      hand(-3, -3.4 - lift, EDGE);
      hand(15, shoulder + 3, BODY);
    } else if (star) {
      hand(-17, shoulder - 3, EDGE);
      hand(19, shoulder - 4, BODY);
    } else {
      hand(-11 - 6 * arms, shoulder + 7 - 8 * arms, EDGE);
      hand(13 + 6 * arms, shoulder + 5 - 7 * arms, BODY);
    }
    // A shoulder plate with a bright edge: the one hard shape on the silhouette.
    ctx.fillStyle = "#1a1530";
    ctx.beginPath();
    ctx.ellipse((sxn + 0.4) * s, (shoulder + 0.4) * s, 3.6 * s, 2.6 * s, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(${color},0.9)`;
    ctx.lineWidth = 0.9 * s;
    ctx.beginPath();
    ctx.ellipse((sxn + 0.4) * s, (shoulder + 0.4) * s, 3.6 * s, 2.6 * s, -0.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    // Head: bare, with a headband and a long ponytail that streams back with the wind.
    ctx.fillStyle = "#0c0a14";
    ctx.beginPath();
    ctx.arc(hcx * s, hcy * s, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0c0a14";
    ctx.lineWidth = 2.4 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo((hcx - 3.6) * s, (hcy - 2.4) * s);
    ctx.bezierCurveTo((hcx - 7) * s, (hcy - 3.6) * s, (hcx - 9 - 2 * cs) * s, (hcy - 1) * s, (hcx - 12 - 4 * cs) * s, (hcy + 2.6) * s + flutter * 0.5);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${color},0.95)`;
    ctx.lineWidth = 1.1 * s;
    ctx.beginPath();
    ctx.moveTo((hcx - 4.2) * s, (hcy - 1.2) * s);
    ctx.lineTo((hcx + 4.2) * s, (hcy - 2.2) * s);
    ctx.stroke();
    // Goggles: a dark lens across the face with a glint that slides with speed, and a strap.
    ctx.fillStyle = "#1b1424";
    ctx.beginPath();
    ctx.ellipse((hcx + 2.6) * s, (hcy + 0.4) * s, 2.5 * s, 1.7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(${color},0.9)`;
    ctx.beginPath();
    ctx.ellipse((hcx + 2.9) * s, (hcy + 0.4) * s, 1.5 * s, 0.9 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.fillRect((hcx + 1.4 + ((now * 0.7) % 1) * 2.6) * s, (hcy - 0.2) * s, 0.7 * s, 1.1 * s);
    ctx.strokeStyle = "#0c0a14";
    ctx.lineWidth = 1 * s;
    ctx.beginPath();
    ctx.moveTo((hcx + 0.2) * s, (hcy + 0.2) * s);
    ctx.lineTo((hcx - 4.6) * s, (hcy + 0.6) * s);
    ctx.stroke();
    // The lantern at the hip burns with the rider's light, and flickers.
    {
      const lx2 = (hx - 4.6) * s;
      const ly2 = (hip + 2.4) * s + flutter * 0.1;
      const flick = 0.78 + 0.22 * Math.sin(now * 11 + speed * 0.004);
      ctx.strokeStyle = "#0c0a14";
      ctx.lineWidth = 0.9 * s;
      ctx.beginPath();
      ctx.moveTo(hx * s, (hip - 0.4) * s);
      ctx.lineTo(lx2, ly2 - 1.6 * s);
      ctx.stroke();
      ctx.fillStyle = "#0c0a14";
      ctx.fillRect(lx2 - 1.3 * s, ly2 - 1.8 * s, 2.6 * s, 3.4 * s);
      ctx.globalCompositeOperation = "lighter";
      const lg = ctx.createRadialGradient(lx2, ly2, 0, lx2, ly2, 7 * s);
      lg.addColorStop(0, `rgba(255,214,140,${(0.25 + 0.7 * light) * flick})`);
      lg.addColorStop(1, "rgba(255,170,90,0)");
      ctx.fillStyle = lg;
      ctx.fillRect(lx2 - 7 * s, ly2 - 7 * s, 14 * s, 14 * s);
      ctx.globalCompositeOperation = "source-over";
    }
    // Skins: accessories over the hood.
    if (sk === "ronin") {
      ctx.fillStyle = "#d6b25e";
      ctx.strokeStyle = "#6a4a14";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo((hcx - 11) * s, (hcy - 0.5) * s);
      ctx.lineTo(hcx * s, (hcy - 10) * s);
      ctx.lineTo((hcx + 11) * s, (hcy - 0.5) * s);
      ctx.quadraticCurveTo(hcx * s, (hcy - 3) * s, (hcx - 11) * s, (hcy - 0.5) * s);
      ctx.fill();
      ctx.stroke();
    } else if (sk === "kitsune") {
      ctx.fillStyle = "#e9863a";
      for (const dx of [-2.6, 3.2]) {
        ctx.beginPath();
        ctx.moveTo((hcx + dx - 2.6) * s, (hcy - 3.6) * s);
        ctx.lineTo((hcx + dx + 0.4) * s, (hcy - 11) * s);
        ctx.lineTo((hcx + dx + 3) * s, (hcy - 3.4) * s);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(mid2X, (shoulder + 6) * s + flutter * 0.4);
      ctx.quadraticCurveTo(tailX - 6 * s, tailY - 9 * s, tailX - 12 * s, tailY + 2 * s + flutter);
      ctx.quadraticCurveTo(tailX - 3 * s, tailY + 7 * s, mid2X, (shoulder + 9) * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#fff4e6";
      ctx.beginPath();
      ctx.arc(tailX - 11 * s, tailY + 2 * s + flutter, 3 * s, 0, Math.PI * 2);
      ctx.fill();
    } else if (sk === "valkyrie") {
      ctx.fillStyle = "#9fd0ff";
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo((hcx + dir * 3.8) * s, (hcy - 1) * s);
        ctx.quadraticCurveTo((hcx + dir * 9) * s, (hcy - 8) * s, (hcx + dir * 12) * s, (hcy - 10) * s);
        ctx.quadraticCurveTo((hcx + dir * 8) * s, (hcy - 3) * s, (hcx + dir * 4.5) * s, (hcy + 1) * s);
        ctx.closePath();
        ctx.fill();
      }
    }
    // Rim light, 2.2 px, along the top: hood, shoulder, cloak edge, board nose.
    ctx.globalCompositeOperation = "lighter";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(255,244,214,0.95)";
    ctx.beginPath();
    ctx.moveTo((hcx + 4.4) * s, (hcy + 1.4) * s);
    ctx.arc(hcx * s, hcy * s, 4.5 * s, 0.25, -Math.PI * 1.05, true);
    ctx.bezierCurveTo((hcx - 7) * s, (hcy - 3.6) * s, (hcx - 9 - 2 * cs) * s, (hcy - 1) * s, (hcx - 12 - 4 * cs) * s, (hcy + 2.6) * s + flutter * 0.5);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${color},0.95)`;
    ctx.beginPath();
    ctx.moveTo((sxn + 5) * s, (shoulder + 1) * s);
    ctx.lineTo((sxn + 1) * s, (shoulder - 1.4) * s);
    ctx.lineTo((sxn - 2.5) * s, (shoulder - 0.6) * s);
    ctx.quadraticCurveTo(mid2X, (shoulder - 1.4) * s + flutter * 0.2, tailX, tailY - 3 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8 * s, -2.7 * s);
    ctx.lineTo(17.5 * s, -0.4 * s);
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
    ctx.restore();
  }
}
