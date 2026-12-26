"use strict";
const $ = (id) => document.getElementById(id);
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const GET = svg('<path d="M12 4.500v10M7.500 10.500l4.500 4.500 4.500-4.500M5.500 19h13"/>');
const ALL = svg('<rect x="4.500" y="4.500" width="6" height="6" rx="1.500"/><rect x="13.500" y="4.500" width="6" height="6" rx="1.500"/><rect x="4.500" y="13.500" width="6" height="6" rx="1.500"/><rect x="13.500" y="13.500" width="6" height="6" rx="1.500"/>');
const SCENES = {
  Day: '<circle cx="12" cy="12" r="3.700"/><path d="M12 3.500v2M12 18.500v2M3.500 12h2M18.500 12h2M6 6l1.400 1.400M16.600 16.600 18 18M18 6l-1.400 1.400M7.400 16.600 6 18"/>',
  Night: '<path d="M19.500 14A8 8 0 0 1 10 4.500a8 8 0 1 0 9.500 9.500z"/>',
  Sunset: '<path d="M7.500 15.500a4.500 4.500 0 0 1 9 0M3.500 15.500h17M8 19h8M12 5.500v2M4.800 8.800l1.400 1.400M19.200 8.800l-1.400 1.400"/>',
  Clouds: '<path d="M7.500 18a4 4 0 0 1-.4-8A5.200 5.200 0 0 1 17 11.200a3.400 3.400 0 0 1-.3 6.800z"/>',
  Space: '<path d="M10.500 5.500 12 10l4.500 1.500L12 13l-1.500 4.500L9 13l-4.500-1.500L9 10zM18 4v4M16 6h4M18 16.500v3M16.500 18h3"/>',
  Planets: '<circle cx="12" cy="12" r="4.700"/><path d="M16.300 8.500c2.700-.7 4.500-.6 4.800.2.500 1.300-3.200 3.900-8.200 5.800s-9.500 2.500-10 1.200c-.3-.8 1-2.100 3.400-3.500"/>',
  Aurora: '<path d="M5 19V9c0-3 3.500-3 3.500 0v6c0 3 3.500 3 3.500 0V8c0-3 3.500-3 3.500 0v7c0 3 3.500 3 3.500 0V5"/>',
  Mountains: '<path d="m3.500 18 6-10 4 6.500 2-3L20.500 18z"/>',
  Sea: '<path d="M3.500 9c1.700-1.500 3.200-1.500 4.900 0s3.200 1.500 4.800 0 3.200-1.500 4.900 0 1.600 1 2.400.7M3.500 15c1.700-1.500 3.200-1.500 4.900 0s3.200 1.500 4.800 0 3.200-1.500 4.900 0 1.600 1 2.400.7"/>',
  Snow: '<path d="M12 4v16M5.100 8l13.800 8M18.900 8 5.100 16M9.800 5.500 12 7.500l2.200-2M9.800 18.500l2.200-2 2.200 2"/>',
  City: '<path d="M4.500 19.500V10h5v9.500M9.500 19.500v-15h6v15M15.500 11.500h4v8M3.500 19.500h17M12.500 8v.01M12.500 11.500v.01M12.500 15v.01"/>',
  Cartoon: '<path d="M12 4a8 8 0 1 0 0 16c1.300 0 1.900-.9 1.700-1.900-.3-1.500.5-2.400 1.900-2.400H17a3 3 0 0 0 3-3C20 7.700 16.400 4 12 4zM8 12v.01M10 8.200v.01M14.500 8.200v.01"/>',
};
const COLOURS = { Blue: "#5b93e6", Purple: "#9068dc", Pink: "#e47fb8", Red: "#d9534f", Orange: "#ec9447", Green: "#62b26b", Grey: "#9a9a9a", Black: "#050505" };

// On GitHub Pages (<user>.github.io/<repo>/) the zips are the files of the repo's "skies" release;
// anywhere else (a local preview) they are read from zip/.
const owner = location.hostname.match(/^([\w-]+)\.github\.io$/)?.[1];
const ZIPS = owner ? `https://github.com/${owner}/${location.pathname.split("/")[1]}/releases/download/skies/` : "zip/";
const zip = (s) => `${ZIPS}${s.id}.zip`;
const pic = (kind, s) => `${kind}/${s.id}.webp?v=${s.v}`;
const mb = (s) => `${Math.max(0.1, s.bytes / 1048576).toFixed(1)} MB`;

let skies = [], shown = [];
const tags = [];        // the sidebar buttons
const on = new Set();   // the tags picked: a sky must have all of them

function list() {
  const words = $("q").value.toLowerCase().split(/[\s_]+/).filter(Boolean);
  shown = skies.filter((s) => [...on].every((t) => s.tags.includes(t)) && words.every((w) => `${s.name} ${s.id} ${s.tags.join(" ")}`.toLowerCase().includes(w)));
  $("list").replaceChildren(...shown.map((s) => s.el ??= card(s)));
  $("none").hidden = shown.length > 0;
  for (const b of tags) {
    const t = b.dataset.tag;
    b.setAttribute("aria-pressed", t ? on.has(t) : !on.size);
    b.disabled = !!t && !on.has(t) && !shown.some((s) => s.tags.includes(t));   // would leave nothing
  }
  $("crumb").innerHTML = on.size ? `<span>Skies</span>${[...on].join(", ")}` : "Skies";
}
// A new filter starts from the top of the list.
function filter() { list(); $("scroll").scrollTop = 0; }

function card(s) {
  const li = document.createElement("li");
  li.innerHTML = `<a href="#${s.id}"><img src="${pic("thumb", s)}" alt="" width="640" height="400" loading="lazy"><b></b></a>
    <p>${s.tags.join(", ")}</p>
    <a class="icon" href="${zip(s)}" title="Download, ${mb(s)}" download>${GET}</a>`;
  li.querySelector("b").textContent = s.name;
  li.querySelector(".icon").setAttribute("aria-label", `Download ${s.name}, ${mb(s)}`);
  return li;
}

// ---- looking around in a sky: drag, or the arrow keys -------------------------------------
// The picture is a 3x2 atlas of the faces (rt lf bk / ft up dn), read the way GoldSrc draws them.
const VERT = "attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision highp float;
varying vec2 q;uniform sampler2D t;uniform vec2 a;uniform vec3 f,r,u;uniform float n;
void main(){
  vec3 d=f+r*q.x*a.x+u*q.y*a.y,m=abs(d);vec2 s,c;float w;
  if(m.x>=m.y&&m.x>=m.z){w=m.x;if(d.x>0.){s=vec2(-d.y,d.z);c=vec2(0.,0.);}else{s=vec2(d.y,d.z);c=vec2(1.,0.);}}
  else if(m.y>=m.z){w=m.y;if(d.y>0.){s=vec2(d.x,d.z);c=vec2(2.,0.);}else{s=vec2(-d.x,d.z);c=vec2(0.,1.);}}
  else{w=m.z;if(d.z>0.){s=vec2(-d.y,-d.x);c=vec2(1.,1.);}else{s=vec2(-d.y,d.x);c=vec2(2.,1.);}}
  vec2 k=clamp(vec2(s.x,-s.y)/w*.5+.5,.5/n,1.-.5/n);
  gl_FragColor=vec4(texture2D(t,(c+k)/vec2(3.,2.)).rgb,1.);
}`;
const FOV = 95, RAD = Math.PI / 180;
const cv = $("v-canvas"), dlg = $("viewer");
let gl, U, sky = null, loaded = false, yaw = 0, pitch = 10, drift = false, raf = 0, last = 0;

function start() {
  if (gl !== undefined) return;
  gl = cv.getContext("webgl", { alpha: false });
  if (!gl) return;   // no WebGL: the still picture stays
  const prog = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, code); gl.compileShader(sh); gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const k of ["MIN_FILTER", "MAG_FILTER"]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], gl.LINEAR);
  for (const k of ["WRAP_S", "WRAP_T"]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], gl.CLAMP_TO_EDGE);
  U = Object.fromEntries(["a", "f", "r", "u", "n"].map((k) => [k, gl.getUniformLocation(prog, k)]));
  new ResizeObserver(ask).observe(cv);
}

function draw(now) {
  raf = 0;
  if (!loaded || !dlg.open) return;
  if (drift && last) yaw -= Math.min(50, now - last) * 0.0025;
  last = now;
  const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  gl.viewport(0, 0, w, h);
  // 95 degrees along the longer side
  const k = Math.tan(FOV / 2 * RAD) / Math.max(w, h), y = yaw * RAD, p = pitch * RAD;
  const cy = Math.cos(y), sy = Math.sin(y), cp = Math.cos(p), sp = Math.sin(p);
  gl.uniform2f(U.a, w * k, h * k);
  gl.uniform3f(U.f, cy * cp, sy * cp, sp);
  gl.uniform3f(U.r, sy, -cy, 0);
  gl.uniform3f(U.u, -cy * sp, -sy * sp, cp);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (drift) ask();
}
function ask() { raf ||= requestAnimationFrame(draw); }
function turn(dx, dy) { drift = false; yaw += dx; pitch = Math.max(-89, Math.min(89, pitch + dy)); ask(); }

function open(s) {
  sky = s; loaded = false;
  $("v-name").textContent = s.name;
  $("v-info").textContent = `${s.tags.join(", ")}. ${s.faces} x ${s.faces}`;
  $("v-get").textContent = `Download, ${mb(s)}`;
  $("v-get").href = zip(s);
  const from = shown.includes(s) ? shown : skies, i = from.indexOf(s);
  $("v-prev").href = "#" + from[(i + from.length - 1) % from.length].id;
  $("v-next").href = "#" + from[(i + 1) % from.length].id;
  $("v-still").src = pic("thumb", s);
  cv.classList.remove("on");
  if (!dlg.open) { dlg.showModal(); cv.focus({ focusVisible: false }); }
  document.title = `${s.name} skybox`;
  start();
  if (!gl) return;
  const img = new Image();
  img.onload = () => {
    if (sky !== s) return;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.uniform1f(U.n, img.width / 3);
    loaded = true; yaw = s.yaw; pitch = 10; last = 0;
    drift = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    cv.classList.add("on");
    ask();
  };
  img.src = pic("view", s);
}

function route() {
  const s = skies.find((x) => x.id === decodeURIComponent(location.hash.slice(1)));
  if (s) return open(s);
  sky = null; document.title = "Skyboxes";
  if (dlg.open) dlg.close();
}

let px = 0, py = 0;
cv.addEventListener("pointerdown", (e) => { px = e.clientX; py = e.clientY; drift = false; cv.setPointerCapture(e.pointerId); });
cv.addEventListener("pointermove", (e) => {
  if (!cv.hasPointerCapture(e.pointerId)) return;
  const deg = FOV / Math.max(cv.clientWidth, cv.clientHeight);
  turn((e.clientX - px) * deg, (e.clientY - py) * deg);
  px = e.clientX; py = e.clientY;
});
cv.addEventListener("keydown", (e) => {
  const d = { ArrowLeft: [6, 0], ArrowRight: [-6, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[e.key];
  if (d) { e.preventDefault(); turn(...d); }
});
$("v-close").onclick = () => dlg.close();
dlg.addEventListener("close", () => { if (location.hash) history.replaceState(null, "", location.pathname + location.search); sky = null; document.title = "Skyboxes"; });
// Stepping through skies shouldn't fill the back button's history.
for (const id of ["v-prev", "v-next"]) $(id).onclick = (e) => { e.preventDefault(); location.replace(e.currentTarget.href); };

function tag(t, mark) {
  const b = document.createElement("button");
  b.type = "button"; b.dataset.tag = t; b.innerHTML = mark + (t || "All skies");
  b.onclick = () => { if (!t) on.clear(); else if (!on.delete(t)) on.add(t); filter(); };
  tags.push(b); $("kinds").append(b);
}
function group(name) { const h = document.createElement("h2"); h.textContent = name; $("kinds").append(h); }
tag("", ALL);
group("Scene");
for (const [t, d] of Object.entries(SCENES)) tag(t, svg(d));
group("Colour");
for (const [t, c] of Object.entries(COLOURS)) tag(t, `<i style="background:${c}"></i>`);

$("q").oninput = filter;
$("clear").onclick = () => { on.clear(); $("q").value = ""; filter(); };
const how = $("how");
$("help").onclick = () => how.showModal();
how.querySelector("button").onclick = () => how.close();
how.onclick = (e) => {   // a click beside the popup closes it
  const r = how.getBoundingClientRect();
  if (e.target === how && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) how.close();
};
fetch("skies.json", { cache: "no-cache" }).then((r) => r.json()).then((rows) => {
  skies = rows;
  list(); route();
  addEventListener("hashchange", route);
});
