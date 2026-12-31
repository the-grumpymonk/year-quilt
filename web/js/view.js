// Shows the cloth on the wall: camera, light, shadow, and working out what the mouse is over.
import { Cloth, CLIPS } from './cloth.js';
import { W, MARGIN, Sheet } from './draw.js';
import { CELLS } from './square.js';

const SH = 256;                      // shadow picture size
const FAR = 62;                      // how far away you are standing, in squares
const CAMERA = `
uniform vec4 cam; uniform vec2 screen;           // x, y, pixels per square, unused; canvas size
vec4 place(vec3 q){ float f=${FAR}.0/(${FAR}.0-q.z); vec2 s=(q.xy-cam.xy)*cam.z*f; return vec4(s/screen*2.0,-q.z*0.02,1.0); }`;
const QUILT_V = `#version 300 es
in vec3 p; in vec3 n; in vec2 uv; out vec3 N; out vec2 U; out float Z;${CAMERA}
void main(){ N=n; U=uv; Z=p.z; gl_Position=place(p); }`;
const QUILT_F = `#version 300 es
precision highp float; in vec3 N; in vec2 U; in float Z; uniform sampler2D art; uniform vec4 glow; uniform float dim; out vec4 c;
void main(){
  vec3 n=normalize(vec3(N.xy*1.5,N.z)); vec3 a;
  if(gl_FrontFacing) { a=texture(art,U,-.6).rgb; a=mix(vec3(dot(a,vec3(.3,.59,.11))),a,1.12)*1.06; } else { a=vec3(.80,.74,.62)*(.94+.06*sin(U.x*900.)*sin(U.y*945.)); n=-n; }
  float d=dot(n,normalize(vec3(-.42,.5,.86)));
  float l=.52+.56*max(d,0.0);
  vec3 lit=a*l; lit=mix(lit,lit*vec3(.86,.95,1.03),clamp((.86-d)*1.5,0.,1.)*.55);
  lit+=vec3(1.,.96,.86)*pow(max(d,0.),14.)*.045; lit*=.955+.045*clamp(Z,-1.,2.);
  vec2 g=(U*vec2(20.,21.)-glow.xy); if(glow.z>0. && gl_FrontFacing && g.x>0.&&g.x<1.&&g.y>0.&&g.y<1.){ float e=min(min(g.x,1.-g.x),min(g.y,1.-g.y)); lit+=vec3(1.,.93,.75)*(.10+.5*smoothstep(.09,.0,e))*glow.z; }
  c=vec4(lit*(1.-dim),1.);
}`;
const WALL_V = `#version 300 es
in vec2 p; out vec2 P; void main(){ P=p*.5+.5; gl_Position=vec4(p,.999,1.); }`;
const WALL_F = `#version 300 es
precision highp float; in vec2 P; uniform vec2 screen; uniform float px; out vec4 c;       // wool, painted once per window size
float h(vec2 v){ v=fract(v*vec2(123.34,456.21)); v+=dot(v,v+45.32); return fract(v.x*v.y); }
float noise(vec2 v){ vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec2 q=P*screen/px; vec3 w=vec3(.105,.212,.184);
  w*=1.+(noise(q*.9)-.5)*.10+(noise(q*vec2(7.,8.)+7.)-.5)*.16+(noise(q*vec2(17.,15.)+31.)-.5)*.30;
  float l=clamp(1.-distance(P,vec2(.12,1.02))*.95,0.,1.); w=mix(w*.74,w*1.5+vec3(.03,.028,.012),l);
  c=vec4(w,1.);
}`;
const SHOW_F = `#version 300 es
precision highp float; in vec2 P; uniform sampler2D wool, shade; uniform vec2 drop; uniform float dim; out vec4 c;
void main(){ vec3 w=texture(wool,P).rgb; w*=(1.-.62*texture(shade,P-drop).r)*(1.-.22*texture(shade,P-drop*.3).r); c=vec4(w*(1.-dim),1.); }`;
const BLUR_F = `#version 300 es
precision mediump float; in vec2 P; uniform sampler2D shade; uniform vec2 dir; out vec4 c;
void main(){ float s=0.,t=0.; for(int i=-5;i<=5;i++){ float k=exp(-float(i*i)*.09); s+=k*texture(shade,P+dir*float(i)*.2).r; t+=k; } c=vec4(s/t); }`;
const FLAT_F = `#version 300 es
precision mediump float; in vec3 N; in vec2 U; in float Z; out vec4 c; void main(){ c=vec4(1.); }`;
// rod and clips: N holds the base color, U runs around the wood
const WOOD_F = `#version 300 es
precision highp float; in vec3 N; in vec2 U; in float Z; uniform float dim; out vec4 c;
void main(){ float v=U.y*2.-1.; float l=.42+.66*sqrt(max(0.,1.-(v-.32)*(v-.32)*.62)); float g=.95+.05*sin(U.x*61.+sin(U.x*17.+v*3.)*2.)*sin(v*5.+U.x*3.); c=vec4(N*l*g*(1.-dim)+pow(max(0.,1.-abs(v-.35)*2.2),3.)*.09,1.); }`;

export class View {
  constructor(canvas, sheet) {
    this.canvas = canvas; this.sheet = sheet; this.cam = { x: 0, y: -10, s: 40 }; this.goal = null; this.glow = [0, 0, 0]; this.dim = 0; this.cells = [];
    const g = this.g = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
    if (!g) throw new Error('no-webgl');
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setup(); this.mesh(); this.wear(this.sheet.top); this.onrestore?.(); });
    this.setup();
  }
  program(v, f) {
    const g = this.g, p = g.createProgram();
    for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(h)); g.attachShader(p, h); }
    ['p', 'n', 'uv'].forEach((a, i) => g.bindAttribLocation(p, i, a)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return { p, u };
  }
  setup() {
    const g = this.g; this.P = { quilt: this.program(QUILT_V, QUILT_F), wall: this.program(WALL_V, WALL_F), show: this.program(WALL_V, SHOW_F), blur: this.program(WALL_V, BLUR_F), flat: this.program(QUILT_V, FLAT_F), wood: this.program(QUILT_V, WOOD_F) };
    this.wallVao = g.createVertexArray(); g.bindVertexArray(this.wallVao); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.tex = g.createTexture(); const pad = size => { const t = g.createTexture(), f = g.createFramebuffer(); this.blank(t, size, size); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.bindFramebuffer(g.FRAMEBUFFER, null); return { t, f }; };
    this.sa = pad(SH); this.sb = pad(SH); this.wool = pad(4); this.woolFor = '';
    this.wood();
  }
  blank(t, w, h) {
    const g = this.g; g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null);
    for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
  }
  wood() {
    const g = this.g, v = [], quad = (x0, y0, x1, y1, z, c, u = 1) => { const a = [[x0, y0, 0, 0], [x1, y0, u, 0], [x0, y1, 0, 1], [x0, y1, 0, 1], [x1, y0, u, 0], [x1, y1, u, 1]]; for (const [x, y, s, t] of a) v.push(x, y, z, ...c, s, t); };
    const rod = [.50, .33, .20], knob = [.42, .26, .15], clip = [.78, .62, .42];
    quad(-10.7, .34, 10.7, .84, -.2, rod, 6); quad(-11.15, .2, -10.6, .98, -.1, knob); quad(10.6, .2, 11.15, .98, -.1, knob);
    this.back = v.length / 8;
    for (let k = 0; k < CLIPS; k++) { const x = (k / (CLIPS - 1) - .5) * 19.0; quad(x - .13, -.42, x + .13, .94, .35, clip); quad(x - .15, .12, x + .15, .24, .4, [.55, .55, .53]); }
    this.woods = v.length / 8; this.woodVao = g.createVertexArray(); g.bindVertexArray(this.woodVao); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array(v), g.STATIC_DRAW);
    [[3, 0], [3, 12], [2, 24]].forEach(([n, o], i) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 32, o); });
  }
  hang(count) { this.cloth = new Cloth(count); this.cloth.settle(3); this.mesh(); }
  mesh() {
    const g = this.g, c = this.cloth; if (!c) return; this.vao = g.createVertexArray(); g.bindVertexArray(this.vao);
    this.bp = g.createBuffer(); this.bn = g.createBuffer(); const bu = g.createBuffer(), bi = g.createBuffer();
    [[this.bp, c.p, 3], [this.bn, c.n, 3], [bu, c.uv, 2]].forEach(([b, d, n], i) => { g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, d, i < 2 ? g.DYNAMIC_DRAW : g.STATIC_DRAW); g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, g.FLOAT, false, 0, 0); });
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, bi); g.bufferData(g.ELEMENT_ARRAY_BUFFER, c.tris, g.STATIC_DRAW); g.bindVertexArray(null);
  }
  wear(source) {
    const g = this.g; g.bindTexture(g.TEXTURE_2D, this.tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, source); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    const x = g.getExtension('EXT_texture_filter_anisotropic'); if (x) g.texParameterf(g.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  }
  size(w, h, dpr) { this.vw = w; this.vh = h; this.dpr = dpr; this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr); }
  /** camera that shows the whole quilt in the space left over by the panels */
  whole(left, top, right, bottom) {
    const w = this.vw - left - right, h = this.vh - top - bottom, s = Math.min(w / 23, h / 23.2), cx = left + w / 2, cy = top + h / 2;
    return { s, x: (this.vw / 2 - cx) / s, y: -10 - (this.vh / 2 - cy) / s };
  }
  render() {
    const g = this.g, c = this.cloth; if (this.lost || !c) return;
    c.normals(); g.bindBuffer(g.ARRAY_BUFFER, this.bp); g.bufferSubData(g.ARRAY_BUFFER, 0, c.p); g.bindBuffer(g.ARRAY_BUFFER, this.bn); g.bufferSubData(g.ARRAY_BUFFER, 0, c.n);
    const k = this.dpr, cw = this.canvas.width, ch = this.canvas.height, set = q => { g.useProgram(q.p); g.uniform4f(q.u.cam, this.cam.x, this.cam.y, this.cam.s * k, 0); g.uniform2f(q.u.screen, cw, ch); if (q.u.dim) g.uniform1f(q.u.dim, this.dim); };
    const full = () => { g.bindVertexArray(this.wallVao); g.drawArrays(g.TRIANGLES, 0, 3); };
    g.disable(g.DEPTH_TEST); g.activeTexture(g.TEXTURE0);
    if (this.woolFor !== cw + 'x' + ch) {
      this.woolFor = cw + 'x' + ch; this.blank(this.wool.t, cw, ch); g.bindFramebuffer(g.FRAMEBUFFER, this.wool.f); g.viewport(0, 0, cw, ch);
      const w = this.P.wall; g.useProgram(w.p); g.uniform2f(w.u.screen, cw, ch); g.uniform1f(w.u.px, 20 * k); full();
    }
    g.bindFramebuffer(g.FRAMEBUFFER, this.sa.f); g.viewport(0, 0, SH, SH); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); set(this.P.flat);
    g.bindVertexArray(this.vao); g.drawElements(g.TRIANGLES, c.tris.length, g.UNSIGNED_SHORT, 0); g.bindVertexArray(this.woodVao); g.drawArrays(g.TRIANGLES, 0, this.back);
    const soft = .42 * this.cam.s * k; g.useProgram(this.P.blur.p);
    for (const [to, from, x, y] of [[this.sb, this.sa, soft / cw, 0], [this.sa, this.sb, 0, soft / ch]]) { g.bindFramebuffer(g.FRAMEBUFFER, to.f); g.bindTexture(g.TEXTURE_2D, from.t); g.uniform2f(this.P.blur.u.dir, x, y); full(); }
    g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, cw, ch); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    const w = this.P.show; g.useProgram(w.p); g.uniform1i(w.u.wool, 0); g.uniform1i(w.u.shade, 1); g.uniform1f(w.u.dim, this.dim); g.uniform2f(w.u.drop, .38 * this.cam.s * k / cw, -.5 * this.cam.s * k / ch);
    g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.sa.t); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.wool.t); full(); g.bindTexture(g.TEXTURE_2D, null); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, null); g.activeTexture(g.TEXTURE0);
    g.enable(g.DEPTH_TEST);
    set(this.P.wood); g.bindVertexArray(this.woodVao); g.drawArrays(g.TRIANGLES, 0, this.back);
    set(this.P.quilt); g.uniform4f(this.P.quilt.u.glow, ...this.glow, 0); g.bindTexture(g.TEXTURE_2D, this.tex); g.bindVertexArray(this.vao); g.drawElements(g.TRIANGLES, c.tris.length, g.UNSIGNED_SHORT, 0);
    set(this.P.wood); g.bindVertexArray(this.woodVao); g.drawArrays(g.TRIANGLES, this.back, this.woods - this.back); g.bindVertexArray(null);
  }
  toScreen([x, y, z]) { const f = FAR / (FAR - z), c = this.cam; return [(x - c.x) * c.s * f + this.vw / 2, this.vh / 2 - (y - c.y) * c.s * f]; }
  toWorld(sx, sy, z = 0) { const f = FAR / (FAR - z), c = this.cam; return [(sx - this.vw / 2) / (c.s * f) + c.x, (this.vh / 2 - sy) / (c.s * f) + c.y]; }
  /** screen corners of day n's square, clockwise from top left */
  corners(n) { const [x, y] = CELLS[n - 1], X = x + MARGIN, Y = y + MARGIN; return [[X, Y], [X + 1, Y], [X + 1, Y + 1], [X, Y + 1]].map(([a, b]) => this.toScreen(this.cloth.spot(a, b))); }
  center(n) { const [x, y] = CELLS[n - 1]; return this.cloth.spot(x + MARGIN + .5, y + MARGIN + .5); }
  dayAt(sx, sy, count) {
    let best = 0, z = -99;
    for (let n = 1; n <= count; n++) {
      const q = this.corners(n); let pos = 0, neg = 0;
      for (let i = 0; i < 4; i++) { const [ax, ay] = q[i], [bx, by] = q[(i + 1) % 4], k = (bx - ax) * (sy - ay) - (by - ay) * (sx - ax); k > 0 ? pos++ : neg++; }
      if (pos && neg) continue; const d = this.center(n)[2]; if (d > z) { z = d; best = n; }
    }
    return best;
  }
  pointAt(sx, sy) {                    // the bit of cloth nearest the mouse, if it is close enough to hold
    const { p, on } = this.cloth; let best = -1, d = 1.1;
    for (let i = 0; i < on.length; i++) if (on[i] && this.cloth.w[i]) { const [x, y] = this.toWorld(sx, sy, p[i * 3 + 2]), e = Math.hypot(p[i * 3] - x, p[i * 3 + 1] - y) - p[i * 3 + 2] * .02; if (e < d) { d = e; best = i; } }
    return best;
  }
}
