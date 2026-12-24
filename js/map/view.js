/* The 3D body: loads the model, colours muscles, moves joints. Knows nothing about the screens around it.
   Drawn only when something changes, so that a still picture costs no battery. */
import * as T from './three.module.js';
import { OrbitControls } from './OrbitControls.js';

const PARENT = { pelvis: null, spine: 'pelvis', thorax: 'spine', scapula: 'thorax', upperArm: 'scapula', forearm: 'upperArm', thigh: 'pelvis', shank: 'thigh', foot: 'shank' };
const MID = ['pelvis', 'spine', 'thorax'], RAD = Math.PI / 180;

export const load = async (dir, v) => {
  const get = async (f, as) => { const r = await fetch(dir + f + v); if (!r.ok) throw new Error(f + ' ' + r.status); return r[as](); };
  const [J, buf] = await Promise.all([get('body.json', 'json'), get('body.bin', 'arrayBuffer')]);
  return new View(J, buf);
};

class View {
  constructor(J, buf) {
    this.canvas = document.createElement('canvas'); this.canvas.tabIndex = 0;
    const r = this.gl = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(28, 1, .05, 40);
    this.scene.add(new T.HemisphereLight(0xffffff, 0x8a8f9c, 2.1)); this.sun = new T.DirectionalLight(0xffffff, 1.7); this.cam.add(this.sun); this.sun.position.set(-.6, .9, 1); this.scene.add(this.cam);
    this.orbit = new OrbitControls(this.cam, this.canvas); Object.assign(this.orbit, { enablePan: true, minDistance: .35, maxDistance: 16, rotateSpeed: .8, enableDamping: false }); this.orbit.addEventListener('change', () => this.touch());
    this.bones(J); this.parts(J, buf); this.floor();
    this.side = ''; this.size = [0, 0];
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); if (this.onlost) this.onlost(); });
    this.look('front', null, true);
  }
  bones(J) {
    const HANG = { spine: 'lumbar', thorax: 'lumbar', scapula: 'scapula', upperArm: 'shoulder', forearm: 'elbow', thigh: 'hip', shank: 'knee', foot: 'ankle' }; this.joints = J.joints;
    const at = n => new T.Vector3(...(HANG[n] ? J.joints[HANG[n]].center : [0, J.joints.hip.center[1], 0])); this.bone = {}; const list = [], pos = [];
    const add = (id, seg, flip) => {
      const b = new T.Bone(), p = at(seg); if (flip) p.x = -p.x; b.name = id; const up = PARENT[seg], from = up && (MID.includes(up) ? this.bone[up] : this.bone[up + (flip ? 'L' : 'R')]);
      b.userData.at = p; b.position.copy(from ? p.clone().sub(from.userData.at) : p); if (from) from.add(b); else this.scene.add(b); this.bone[id] = b; list.push(b); pos.push(p);
    };
    J.segments.forEach(s => { if (MID.includes(s)) add(s, s); else { add(s + 'R', s, false); add(s + 'L', s, true); } });
    this.index = Object.fromEntries(list.map((b, i) => [b.name, i])); this.skel = new T.Skeleton(list, pos.map(p => new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
  }
  parts(J, buf) {
    const base = { muscle: 0xb4564a, bone: 0xe9e1cf, ctx: 0xc08a80 }; this.mesh = [];
    J.parts.forEach(p => {
      const n = p.vertexCount, q = new Int16Array(buf, p.positionOffset, n * 3), w = new Uint8Array(buf, p.weightOffset, n * 4), ix = new Uint16Array(buf, p.indexOffset, p.indexCount);
      (p.mirror ? ['R', 'L'] : ['']).forEach(side => {
        const left = side === 'L', g = new T.BufferGeometry(), xyz = new Float32Array(n * 3), si = new Uint8Array(n * 4);
        for (let i = 0; i < n * 3; i++) xyz[i] = (J.offset[i % 3] + q[i] * J.scale[i % 3]) * (left && i % 3 === 0 ? -1 : 1);
        const seg = [0, 1, 2, 3].map(k => { const s = J.segments[p.segments[Math.min(k, p.segments.length - 1)]]; return this.index[MID.includes(s) ? s : s + (side || 'R')]; });
        for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) si[i * 4 + k] = seg[k];
        let id = ix; if (left) { id = new Uint16Array(ix.length); for (let i = 0; i < ix.length; i += 3) { id[i] = ix[i]; id[i + 1] = ix[i + 2]; id[i + 2] = ix[i + 1]; } }
        g.setAttribute('position', new T.BufferAttribute(xyz, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(w, 4, true)); g.setIndex(new T.BufferAttribute(id, 1)); g.computeVertexNormals();
        const m = new T.SkinnedMesh(g, new T.MeshLambertMaterial({ color: base[p.kind] })); m.bind(this.skel, new T.Matrix4()); m.frustumCulled = false; m.userData = { p, side, base: base[p.kind] }; this.scene.add(m); this.mesh.push(m);
      });
    });
  }
  /* the heel and the toes of the right foot, where it touches the floor */
  floor() {
    const a = this.mesh.find(m => m.userData.p.id === 'bone-foot' && m.userData.side === 'R').geometry.attributes.position, v = new T.Vector3(); let heel = null, toe = null;
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (v.y > .035) continue; if (!heel || v.z < heel.z) heel = v.clone(); if (!toe || v.z > toe.z) toe = v.clone(); }
    this.sole = [heel, toe]; this.sole.forEach(p => { p.y = 0; });
  }
  /* what to show: on = Map(part id, or part id:R, part id:L -> colour), side = '' | 'R' | 'L' (muscles of the other side are not shown), peel = how many layers are taken off, soft = parts that must let a deeper one show through,
     dim = the muscles that are not in on are see-through */
  show({ on = new Map(), side = '', peel = 0, soft = new Set(), dim = on.size > 0 }) {
    this.side = side;
    this.mesh.forEach(m => {
      const { p, side: s, base } = m.userData, own = on.get(p.id + ':' + s), hit = !!own || on.has(p.id) && (!side || !s || s === side), c = m.material, ghost = p.kind !== 'bone' && dim && !hit;
      const thin = hit && soft.has(p.id), glass = ghost || thin; m.visible = p.kind === 'bone' || hit || p.layer > peel && (!side || !s || s === side); c.color.set(hit ? own || on.get(p.id) : base);
      if (c.transparent !== glass) { c.transparent = glass; c.needsUpdate = true; } c.opacity = ghost ? .1 : thin ? .42 : 1; c.depthWrite = !glass; m.renderOrder = ghost ? 3 : thin ? 2 : 0; m.userData.ghost = ghost;
    });
    this.touch();
  }
  /* A pose: turns = [[joint, axis, degrees], ...], as the joints and axes of body.json give them for the right side; the left side is its mirror.
     Turns of one joint are done one after the other. sides = 'R', 'L' or 'RL'; left = other turns for the left side; lie = [axis, degrees] turns the whole body;
     stand = the feet that stay on the floor */
  set({ turns = [], sides = 'RL', left, lie, stand } = {}) {
    const SEG = { shoulder: 'upperArm', elbow: 'forearm', hip: 'thigh', knee: 'shank', ankle: 'foot', scapula: 'scapula' };
    const about = (c, dir, deg) => new T.Matrix4().makeTranslation(...c).multiply(new T.Matrix4().makeRotationAxis(new T.Vector3(...dir).normalize(), deg * RAD)).multiply(new T.Matrix4().makeTranslation(-c[0], -c[1], -c[2]));
    const sum = list => { const by = {}; list.forEach(([j, a, deg]) => { const J = this.joints[j], x = J.axes[a]; (by[j] = by[j] || new T.Matrix4()).premultiply(about(x.center || J.center, x.dir, j === 'lumbar' ? deg / 2 : deg)); }); return by; };
    const by = { R: sum(turns), L: sum(left || turns) };
    const put = (b, M, flip) => {
      const p = b.userData.at.clone(), q = new T.Quaternion(), up = b.parent.isBone ? b.parent.userData.at : new T.Vector3();
      if (M) { if (flip) p.x = -p.x; p.applyMatrix4(M); q.setFromRotationMatrix(M); if (flip) { p.x = -p.x; q.y = -q.y; q.z = -q.z; } }
      b.position.copy(p.sub(up)); b.quaternion.copy(q);
    };
    MID.forEach(n => put(this.bone[n], n === 'pelvis' ? null : by.R.lumbar));
    Object.entries(SEG).forEach(([j, seg]) => ['R', 'L'].forEach(k => put(this.bone[seg + k], sides.includes(k) ? by[k][j] : null, k === 'L')));
    const hips = this.bone.pelvis; if (lie) hips.quaternion.setFromAxisAngle(new T.Vector3(lie[0] === 'x' ? 1 : 0, 0, lie[0] === 'z' ? 1 : 0), lie[1] * RAD);
    if (stand) {
      hips.updateMatrixWorld(true); let y = 9, z = 0, n = 0; const v = new T.Vector3();
      [...stand].forEach(k => { const b = this.bone['foot' + k]; this.sole.forEach(p => { v.copy(p); if (k === 'L') v.x = -v.x; v.sub(b.userData.at).applyMatrix4(b.matrixWorld); y = Math.min(y, v.y); }); b.getWorldPosition(v); z += v.z; n++; });
      hips.position.y -= y; hips.position.z -= z / n - this.bone.footR.userData.at.z;
    }
    this.posed = true; this.touch();
  }
  /* camera: from = front, back, right, left or a direction. ids = frame these parts, otherwise the whole body. poses = all of these must fit in */
  look(from, ids, now, poses) {
    const box = new T.Box3(), v = new T.Vector3();
    const take = () => { this.scene.updateMatrixWorld(true); this.skel.update();
      this.mesh.forEach(m => { const { p, side } = m.userData; if (ids ? !ids.has(p.id) || (this.side && side && side !== this.side) : p.kind !== 'bone') return; const a = m.geometry.attributes.position, step = Math.max(1, a.count >> 6); for (let i = 0; i < a.count; i += step) box.expandByPoint(m.applyBoneTransform(i, v.fromBufferAttribute(a, i))); }); };
    if (poses) poses.forEach(p => { this.set(p); take(); }); else take();
    if (box.isEmpty()) return;
    const c = box.getCenter(new T.Vector3()), d = box.getSize(new T.Vector3()), dir = new T.Vector3(...(Array.isArray(from) ? from : { front: [0, .08, 1], back: [0, .08, -1], right: [-1, .08, 0], left: [1, .08, 0] }[from]));
    this.shot = { d, room: ids && !poses ? 1.7 : 1.1, min: ids ? .9 : .5 }; this.from = from; this.glide(dir.setLength(this.far(dir)), c, now);
  }
  /* how far away the camera must stand, on the side of dir, for what was framed last (shot) to fill the free part of the canvas as it is now */
  far(dir) {
    const { d, room, min } = this.shot, k = Math.hypot(dir.x, dir.z) || 1, sx = Math.abs(dir.z) / k, sz = Math.abs(dir.x) / k, flat = d.x * sx + d.z * sz, deep = d.x * sz + d.z * sx, t = Math.tan(this.cam.fov * RAD / 2);
    return Math.min(15, Math.max(min, Math.max(d.y / 2 / t / (this.free || 1), flat / 2 / t / this.cam.aspect) * room + deep / 2));
  }
  /* the camera seen from what it looks at; while it moves: as it will be at the end */
  aimed() { const g = this.go; return g ? [g.p1.clone().setLength(g.L1), g.aim.clone()] : [this.cam.position.clone().sub(this.orbit.target), this.orbit.target.clone()]; }
  glide(p1, aim, now) { // p1 = where the camera stands, seen from aim
    cancelAnimationFrame(this.moving); const p0 = this.cam.position.clone().sub(this.orbit.target), a0 = this.orbit.target.clone(), t0 = performance.now(), g = this.go = { p1, aim, L0: p0.length() || 1, L1: p1.length() };
    const s0 = new T.Spherical().setFromVector3(p0), s1 = new T.Spherical().setFromVector3(p1); let dt = s1.theta - s0.theta; dt = Math.atan2(Math.sin(dt), Math.cos(dt)); // the short way round
    const step = t => { const k = now ? 1 : Math.min(1, (t - t0) / 450), e = k * k * (3 - 2 * k); this.orbit.target.lerpVectors(a0, aim, e); this.cam.position.setFromSpherical(new T.Spherical(g.L0 + (g.L1 - g.L0) * e, s0.phi + (s1.phi - s0.phi) * e, s0.theta + dt * e)).add(this.orbit.target); this.orbit.update(); this.touch(); if (k < 1) this.moving = requestAnimationFrame(step); else this.go = null; };
    step(t0);
  }
  turn(dx, dy) { const s = new T.Spherical().setFromVector3(this.cam.position.clone().sub(this.orbit.target)); s.theta += dx; s.phi = Math.min(3, Math.max(.15, s.phi + dy)); this.cam.position.setFromSpherical(s).add(this.orbit.target); this.orbit.update(); this.touch(); }
  zoom(k) { const d = this.cam.position.clone().sub(this.orbit.target); d.setLength(Math.min(this.orbit.maxDistance, Math.max(this.orbit.minDistance, d.length() * k))); this.cam.position.copy(this.orbit.target).add(d); this.orbit.update(); this.touch(); }
  /* the muscle under the finger. What cannot be seen is not chosen: a bone in front hides it. Around a finger that fell just beside a muscle there are 8 more tries */
  pick(x, y, around = 0) {
    this.mesh.forEach(m => { if (this.posed) m.boundingSphere = null; }); this.posed = false;
    const r = this.canvas.getBoundingClientRect(), ray = new T.Raycaster(), seen = this.mesh.filter(m => m.visible), low = r.bottom - (this.low || 0);
    const one = (px, py) => {
      if (px < r.left || px > r.right || py < r.top || py > low) return null;
      ray.setFromCamera(new T.Vector2((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2), this.cam);
      const hits = ray.intersectObjects(seen, false).map(h => h.object.userData), front = hits.find(u => !u.ghost);
      return front && front.p.kind !== 'bone' ? front : hits.find(u => u.ghost) || null;
    };
    let u = one(x, y); for (let k = 0; !u && around && k < 8; k++) u = one(x + around * Math.cos(k * Math.PI / 4), y + around * Math.sin(k * Math.PI / 4));
    return u && { id: u.p.id, side: u.side };
  }
  /* where on the canvas a bone is now, for the words right and left */
  spot(bone) { const v = this.bone[bone].getWorldPosition(new T.Vector3()).project(this.cam); return v.z > 1 ? null : [(v.x + 1) / 2 * this.size[0], (1 - v.y) / 2 * this.size[1]]; }
  /* low, top = how many pixels at the bottom are under the card, and at the top under the buttons: the body is centred in what is left.
     A new size (a phone that was turned, a card that opened) moves the camera nearer or farther, so that the body fills it as it filled the old one; the direction and a person's own zoom stay */
  resize(w, h, low = 0, top = 0) {
    if (!w || !h || (w === this.size[0] && h === this.size[1] && low === this.low && top === this.top)) return; const [dir] = this.aimed(), was = this.far(dir); this.size = [w, h]; this.low = low; this.top = top; this.free = 1 - (low + top) / h;
    this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.cam.setViewOffset(w, h, 0, (low - top) / 2, w, h); this.cam.updateProjectionMatrix();
    const k = this.far(dir) / was, g = this.go; if (g) { g.L0 *= k; g.L1 *= k; } this.zoom(k);
  }
  /* the view as it is, to come back to it later, also when the canvas has another size by then */
  here() { const [p, aim] = this.aimed(); return { p, aim, shot: this.shot, far: this.far(p) }; }
  back({ p, aim, shot, far }, now) { this.shot = shot; this.glide(p.clone().multiplyScalar(this.far(p) / far), aim, now); }
  touch() { if (this.wait) return; this.wait = requestAnimationFrame(() => { this.wait = 0; this.gl.render(this.scene, this.cam); if (this.ondraw) this.ondraw(); }); }
}
