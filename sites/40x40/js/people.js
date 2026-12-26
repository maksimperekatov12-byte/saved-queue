// Люди в окнах. Рисуются на обычном холсте, единица длины: высота головы. Точка отсчёта: середина пояса, вверх идёт минус.

const oval = (x, cx, cy, rx, ry = rx, a = 0) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, a, 0, 7); x.fill(); };
function bone(x, [ax, ay], ra, [bx, by], rb) {                       // сужающаяся часть руки
  const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l;
  x.beginPath(); x.moveTo(ax + nx * ra, ay + ny * ra); x.lineTo(bx + nx * rb, by + ny * rb); x.lineTo(bx - nx * rb, by - ny * rb); x.lineTo(ax - nx * ra, ay - ny * ra); x.closePath(); x.fill();
  oval(x, ax, ay, ra); oval(x, bx, by, rb);
}
function arm(x, [s, e, w], man, sleeve, skin, long) {
  const k = man ? 1.12 : .92, a = Math.atan2(w[1] - e[1], w[0] - e[0]);
  x.fillStyle = long ? sleeve : skin; bone(x, e, .165 * k, w, .1 * k);
  x.fillStyle = skin; oval(x, w[0] + Math.cos(a) * .13, w[1] + Math.sin(a) * .13, .2 * k, .115 * k, a); oval(x, w[0] + Math.cos(a + .9) * .13, w[1] + Math.sin(a + .9) * .13, .11 * k, .05 * k, a + .7);
  x.fillStyle = sleeve; bone(x, s, .245 * k, e, .175 * k);
}
function torso(x, man) {
  const s = man ? 1.0 : .8, w = man ? .82 : .6, h = man ? .86 : .84, n = man ? .25 : .19;
  x.beginPath(); x.moveTo(-h, .6); x.bezierCurveTo(-h, .1, -w, -.2, -w, -.75); x.bezierCurveTo(-w, -1.3, -s * .93, -1.6, -s, -2.1);
  x.bezierCurveTo(-s, -2.42, -s * .8, -2.5, -n - .16, -2.66); x.lineTo(-n, -2.95); x.lineTo(n, -2.95); x.lineTo(n + .16, -2.66);
  x.bezierCurveTo(s * .8, -2.5, s, -2.42, s, -2.1); x.bezierCurveTo(s * .93, -1.6, w, -1.3, w, -.75); x.bezierCurveTo(w, -.2, h, .1, h, .6); x.closePath(); x.fill();
}
function collar(x, man) { const n = man ? .37 : .31; x.beginPath(); x.moveTo(-n, -2.7); x.quadraticCurveTo(0, man ? -2.35 : -1.95, n, -2.7); x.lineTo(n - .1, -2.98); x.lineTo(.1 - n, -2.98); x.closePath(); x.fill(); }
const HAIR = {                                                       // [сзади головы, поверх лба]
  crop: [x => oval(x, 0, -.1, .4, .46), x => { x.beginPath(); x.moveTo(-.38, .0); x.bezierCurveTo(-.46, -.62, .46, -.62, .38, .0); x.bezierCurveTo(.33, -.22, .2, -.27, 0, -.27); x.bezierCurveTo(-.2, -.27, -.33, -.22, -.38, .0); x.fill(); }],
  long: [x => { x.beginPath(); x.moveTo(-.44, -.1); x.bezierCurveTo(-.5, -.72, .5, -.72, .45, -.1); x.bezierCurveTo(.5, .3, .56, .7, .66, 1.25); x.bezierCurveTo(.5, 1.36, .3, 1.3, .2, 1.1); x.lineTo(-.24, 1.1); x.bezierCurveTo(-.36, 1.34, -.56, 1.4, -.7, 1.22); x.bezierCurveTo(-.56, .7, -.48, .3, -.44, -.1); x.fill(); }, x => { x.beginPath(); x.moveTo(-.4, .22); x.bezierCurveTo(-.56, -.7, .56, -.7, .4, .22); x.bezierCurveTo(.36, -.1, .24, -.3, -.08, -.34); x.bezierCurveTo(-.24, -.2, -.36, -.06, -.4, .22); x.fill(); }],
  bob: [x => { x.beginPath(); x.moveTo(-.48, .02); x.bezierCurveTo(-.54, -.72, .54, -.72, .48, .02); x.bezierCurveTo(.54, .3, .56, .48, .44, .62); x.bezierCurveTo(.2, .72, -.2, .72, -.46, .62); x.bezierCurveTo(-.56, .48, -.54, .3, -.48, .02); x.fill(); }, x => { x.beginPath(); x.moveTo(-.42, .34); x.bezierCurveTo(-.58, -.7, .58, -.7, .42, .34); x.bezierCurveTo(.38, .0, .3, -.18, .22, -.26); x.bezierCurveTo(0, -.16, -.24, -.16, -.34, -.12); x.bezierCurveTo(-.4, .05, -.4, .2, -.42, .34); x.fill(); }],
  bun: [x => { oval(x, 0, -.1, .41, .47); oval(x, .1, -.62, .23, .2); }, x => { x.beginPath(); x.moveTo(-.38, .06); x.bezierCurveTo(-.48, -.62, .48, -.62, .38, .06); x.bezierCurveTo(.3, -.24, .16, -.34, 0, -.34); x.bezierCurveTo(-.18, -.34, -.3, -.24, -.38, .06); x.fill(); }],
  curls: [x => { for (const [a, b, c] of [[-.34, -.3, .27], [0, -.46, .3], [.34, -.3, .27], [-.48, .04, .24], [.48, .04, .24], [-.46, .38, .22], [.46, .38, .22], [-.4, .64, .17], [.4, .64, .17]]) oval(x, a, b, c); }, x => { for (const [a, b, c] of [[-.26, -.34, .17], [0, -.4, .18], [.26, -.34, .17]]) oval(x, a, b, c); }],
};
const mic = (x, [px, py, a]) => { x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = '#1c1416'; bone(x, [0, .36], .055, [0, -.16], .075); oval(x, 0, -.27, .13, .155); x.restore(); };

// Позы: man, hair, turn (куда повёрнуто лицо), tilt (наклон головы), lean (наклон тела), arms: плечо, локоть, запястье
export const POSES = [
  { hair: 'long', turn: .1, tilt: .1, lean: .05, long: 1, arms: [[[-.66, -2.18], [-1.32, -1.75], [-1.95, -2.32]], [[.66, -2.18], [1.12, -1.42], [.34, -2.36]]], mic: [.24, -2.66, -.35] },
  { man: 1, hair: 'crop', turn: -.08, tilt: -.08, lean: -.04, arms: [[[-.88, -2.2], [-1.36, -2.92], [-1.02, -3.92]], [[.88, -2.2], [1.42, -2.82], [1.3, -3.86]]] },
  { hair: 'bob', turn: -.12, tilt: -.14, lean: -.06, arms: [[[-.66, -2.14], [-1.0, -1.3], [-.42, -.72]], [[.66, -2.2], [1.24, -2.2], [1.78, -2.5]]] },
  { man: 1, hair: 'crop', turn: .12, tilt: .06, lean: .04, long: 1, arms: [[[-.88, -2.18], [-1.36, -1.4], [-.36, -2.3]], [[.88, -2.18], [1.36, -1.34], [1.72, -.72]]], mic: [-.2, -2.62, .4] },
  { hair: 'curls', turn: .08, tilt: .12, lean: .05, arms: [[[-.66, -2.16], [-1.02, -1.32], [-.56, -.62]], [[.66, -2.2], [1.12, -2.94], [.98, -3.86]]] },
  { hair: 'bun', turn: 0, tilt: .04, lean: 0, long: 1, arms: [[[-.66, -2.14], [-1.02, -1.38], [-.24, -1.78]], [[.66, -2.14], [1.02, -1.38], [.2, -1.86]]] },
  { hair: 'long', turn: -.14, tilt: -.2, lean: -.08, arms: [[[-.66, -2.16], [-1.26, -2.0], [-1.8, -2.36]], [[.66, -2.16], [1.0, -1.34], [.64, -.6]]] },
  { man: 1, hair: 'crop', turn: 0, tilt: -.05, lean: .02, arms: [[[-.88, -2.18], [-1.56, -2.06], [-2.1, -2.42]], [[.88, -2.18], [1.3, -1.38], [.82, -.66]]] },
];

// look: { skin, hair, top }; без него человек рисуется одним цветом x.fillStyle. k: высота головы в точках
export function person(x, pose, cx, cy, k, flip = false, look = null) {
  const p = POSES[pose % POSES.length], one = x.fillStyle, c = look || { skin: one, hair: one, top: one }, man = !!p.man;
  x.save(); x.translate(cx, cy); x.scale(flip ? -k : k, k); x.rotate(p.lean);
  const head = fn => { x.save(); x.translate(0, -2.86); x.rotate(p.tilt); x.translate(0, -.58); fn(x); x.restore(); };
  x.fillStyle = c.hair; head(HAIR[p.hair][0]);
  x.fillStyle = c.skin; head(() => bone(x, [0, .3], man ? .235 : .175, [0, .85], man ? .26 : .2));
  x.fillStyle = c.top; torso(x, man); if (look) { x.fillStyle = c.skin; collar(x, man); }
  head(() => {
    x.fillStyle = c.skin; if (man) { oval(x, -.38, .03, .07, .13); oval(x, .38, .03, .07, .13); }
    x.beginPath(); x.moveTo(-.36, -.1); x.bezierCurveTo(-.4, -.6, .4, -.6, .36, -.1); x.bezierCurveTo(.36, .24, .22, man ? .52 : .5, 0, man ? .52 : .5); x.bezierCurveTo(-.22, man ? .52 : .5, -.36, .24, -.36, -.1); x.fill();
    if (look) { x.translate(p.turn, 0); x.fillStyle = 'rgba(60,20,16,.55)'; oval(x, -.14, -.02, .055, .035); oval(x, .14, -.02, .055, .035); x.fillStyle = 'rgba(110,24,24,.75)'; p.mic || man ? oval(x, 0, .27, .1, .085) : oval(x, 0, .27, .12, .04); x.translate(-p.turn, 0); }
    x.fillStyle = c.hair; HAIR[p.hair][1](x);
  });
  if (p.mic) mic(x, p.mic);
  for (const a of p.arms) arm(x, a, man, c.top, c.skin, p.long);
  x.restore();
}
