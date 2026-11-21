// Persistent WebGL2/WebGL1 Plane Stage (Robin Noguier inspired)
// Zero external dependencies: custom GLSL shaders + procedural editorial cover textures.

const VERT_SRC = `
  attribute vec2 aPosition;
  attribute vec2 aUv;

  uniform vec2 uResolution;
  uniform vec4 uBounds; // x, y, w, h in CSS pixels (top-left origin)
  uniform float uVelocity;
  uniform float uHover;
  uniform vec2 uMouseUv;
  uniform float uTime;

  varying vec2 vUv;
  varying float vWave;

  void main() {
    vUv = aUv;

    // Position inside plane in CSS pixels
    vec2 local = aPosition * uBounds.zw;
    vec2 pos = uBounds.xy + local;

    // Subtle Robin Noguier style inertia bend on scroll / transition
    float bend = sin(aUv.x * 3.14159265) * uVelocity * 28.0;
    pos.y += bend;

    // Gentle hover liquid elevation near pointer
    float dist = distance(aUv, uMouseUv);
    float ripple = exp(-dist * 4.5) * sin(dist * 18.0 - uTime * 3.8) * uHover;
    pos.y += ripple * 6.0;
    vWave = ripple + abs(uVelocity) * 0.45;

    // Convert CSS pixels to NDC (-1..1)
    vec2 clip = (pos / uResolution) * 2.0 - 1.0;
    clip.y = -clip.y;

    gl_Position = vec4(clip, 0.0, 1.0);
  }
`;

const FRAG_SRC = `
  precision mediump float;

  uniform sampler2D uTexCurrent;
  uniform sampler2D uTexNext;
  uniform float uMix;
  uniform float uHover;
  uniform float uVelocity;
  uniform vec2 uMouseUv;
  uniform float uTime;

  varying vec2 vUv;
  varying float vWave;

  void main() {
    vec2 uv = vUv;

    // Subtle zoom on hover
    vec2 centered = uv - 0.5;
    uv = centered * (1.0 - uHover * 0.035) + 0.5;

    // Liquid transition displacement during work switch
    float transPeak = sin(uMix * 3.14159265);
    float disp = sin(uv.y * 10.0 + uTime * 2.4) * 0.022 * transPeak;
    disp += sin(uv.x * 8.0 - uTime * 1.8) * 0.012 * uHover;

    // Micro chromatic aberration driven by scroll velocity + transition
    float shift = (abs(uVelocity) * 0.012 + transPeak * 0.014);

    vec2 uvCur = vec2(uv.x + disp, uv.y);
    vec2 uvNext = vec2(uv.x - disp, uv.y);

    vec4 curR = texture2D(uTexCurrent, uvCur + vec2(shift, 0.0));
    vec4 curG = texture2D(uTexCurrent, uvCur);
    vec4 curB = texture2D(uTexCurrent, uvCur - vec2(shift, 0.0));
    vec4 colorCur = vec4(curR.r, curG.g, curB.b, 1.0);

    vec4 nextR = texture2D(uTexNext, uvNext + vec2(shift, 0.0));
    vec4 nextG = texture2D(uTexNext, uvNext);
    vec4 nextB = texture2D(uTexNext, uvNext - vec2(shift, 0.0));
    vec4 colorNext = vec4(nextR.r, nextG.g, nextB.b, 1.0);

    vec4 finalColor = mix(colorCur, colorNext, smoothstep(0.0, 1.0, uMix));

    // Soft editorial pointer highlight
    float glow = exp(-distance(vUv, uMouseUv) * 3.6) * uHover * 0.06;
    finalColor.rgb += glow;

    gl_FragColor = finalColor;
  }
`;

// Generates crisp, high-DPI editorial cover textures for each work (zero external images needed)
function createEditorialCoverCanvas(work) {
  const c = document.createElement("canvas");
  c.width = 1200;
  c.height = 900;
  const ctx = c.getContext("2d");

  const [bg, panel, accent, ink] = work.visual.palette;
  const isLight = bg.toLowerCase().startsWith("#e") || bg.toLowerCase().startsWith("#f");

  // Base fill
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle architectural grid
  ctx.strokeStyle = isLight ? "rgba(17,17,17,0.08)" : "rgba(241,240,236,0.07)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= c.width; x += 60) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, c.height);
    ctx.stroke();
  }
  for (let y = 0; y <= c.height; y += 60) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(c.width, y);
    ctx.stroke();
  }

  // Outer editorial frame
  ctx.strokeStyle = isLight ? "rgba(17,17,17,0.22)" : "rgba(241,240,236,0.22)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 48, c.width - 96, c.height - 96);

  // Motif artwork per project (pure white / morning mist light palette)
  ctx.save();
  if (work.visual.motif === "sakura") {
    const cx = 600;
    const cy = 430;
    for (let i = 0; i < 4; i++) {
      const w = 680 - i * 115;
      const h = 390 - i * 68;
      ctx.fillStyle = i === 0 ? panel : "transparent";
      ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
      ctx.strokeStyle = i === 3 ? "rgba(25,28,26,0.75)" : "rgba(25,28,26,0.18)";
      ctx.lineWidth = i === 3 ? 2 : 1.2;
      ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
    }
    const nodes = [
      [340, 310, "MODEL"],
      [860, 310, "TOOLS"],
      [340, 550, "SESSION"],
      [860, 550, "POLICY"],
    ];
    ctx.font = '500 18px "JetBrains Mono", monospace';
    nodes.forEach(([nx, ny, label]) => {
      ctx.fillStyle = ink;
      ctx.fillRect(nx - 5, ny - 5, 10, 10);
      ctx.fillStyle = ink;
      ctx.fillText(label, nx + 16, ny + 6);
    });
    ctx.fillStyle = ink;
    ctx.fillRect(cx - 88, cy - 26, 176, 52);
    ctx.fillStyle = bg;
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    ctx.fillText("AGENT CORE", cx, cy + 7);
  } else if (work.visual.motif === "infinity") {
    ctx.strokeStyle = "rgba(25,28,26,0.12)";
    ctx.lineWidth = 1.2;
    for (let r = 80; r <= 320; r += 60) {
      ctx.beginPath();
      ctx.arc(600, 440, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(25,28,26,0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(150, 440);
    ctx.lineTo(1050, 440);
    ctx.stroke();

    const stages = [
      [240, "PAPER"],
      [480, "DATA"],
      [720, "LEASE RUN"],
      [960, "ARTIFACT"],
    ];
    ctx.font = '500 17px "JetBrains Mono", monospace';
    ctx.textAlign = "center";
    stages.forEach(([sx, label], idx) => {
      ctx.fillStyle = idx === 2 ? ink : bg;
      ctx.strokeStyle = "rgba(25,28,26,0.45)";
      ctx.lineWidth = 1.4;
      ctx.fillRect(sx - 68, 412, 136, 56);
      ctx.strokeRect(sx - 68, 412, 136, 56);
      ctx.fillStyle = idx === 2 ? bg : ink;
      ctx.fillText(label, sx, 446);
    });
  } else if (work.visual.motif === "ciss") {
    ctx.fillStyle = panel;
    ctx.fillRect(120, 170, 960, 520);
    ctx.strokeStyle = "rgba(25,28,26,0.35)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(120, 170, 960, 520);

    const cols = ["01 INTAKE", "02 EXAM", "03 RESULT", "04 RECORD"];
    cols.forEach((col, i) => {
      const x = 156 + i * 228;
      ctx.fillStyle = i === 3 ? ink : bg;
      ctx.fillRect(x, 220, 200, 390);
      ctx.strokeStyle = "rgba(25,28,26,0.22)";
      ctx.strokeRect(x, 220, 200, 390);
      ctx.fillStyle = i === 3 ? bg : ink;
      ctx.font = '500 16px "JetBrains Mono", monospace';
      ctx.fillText(col, x + 18, 256);

      for (let l = 0; l < 5; l++) {
        ctx.fillStyle = i === 3 ? "rgba(248,248,246,0.28)" : "rgba(25,28,26,0.12)";
        ctx.fillRect(x + 18, 290 + l * 36, 150 - (l % 3) * 28, 7);
      }
    });
  } else {
    const cols = 6;
    const rows = 4;
    const startX = 180;
    const startY = 210;
    const cellW = 140;
    const cellH = 105;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const x = startX + col * cellW;
        const y = startY + r * cellH;
        const active = (r + col) % 4 === 0;
        ctx.fillStyle = active ? ink : panel;
        ctx.fillRect(x + 8, y + 8, cellW - 16, cellH - 16);
        ctx.strokeStyle = "rgba(25,28,26,0.16)";
        ctx.strokeRect(x + 8, y + 8, cellW - 16, cellH - 16);
      }
    }
  }
  ctx.restore();

  // Top-left index & top-right year
  ctx.fillStyle = isLight ? "#111111" : "#f1f0ec";
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.textAlign = "left";
  ctx.fillText(`FIG. ${work.no}  /  ${work.categoryLabel.toUpperCase()}`, 84, 112);

  ctx.textAlign = "right";
  ctx.fillText(work.year, c.width - 84, 112);

  // Bottom bar with code line
  ctx.textAlign = "left";
  ctx.font = '400 20px "JetBrains Mono", monospace';
  ctx.fillStyle = isLight ? "rgba(17,17,17,0.72)" : "rgba(241,240,236,0.72)";
  ctx.fillText(work.visual.codeLine, 84, c.height - 84);

  // Small minimalist mark bottom right
  ctx.fillStyle = isLight ? "rgba(22,24,23,0.45)" : "rgba(241,240,236,0.45)";
  ctx.fillRect(c.width - 102, c.height - 100, 14, 14);

  return c;
}

export class WebGLStage {
  constructor(canvas, works) {
    this.canvas = canvas;
    this.works = works;
    this.gl = null;
    this.program = null;
    this.textures = new Map();
    this.planes = []; // { el, currentId, nextId, mix, targetMix, hover, targetHover, mouseUv }
    this.scrollY = window.scrollY;
    this.velocity = 0;
    this.startTime = performance.now();
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.rafId = null;

    this.init();
  }

  init() {
    const gl = this.canvas.getContext("webgl", { alpha: true, antialias: true });
    if (!gl) return;
    this.gl = gl;

    const vs = this.compileShader(gl.VERTEX_SHADER, VERT_SRC);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    this.program = prog;
    gl.useProgram(prog);

    // Subdivided plane mesh (24x18) so vertex bending & ripples look silky smooth
    this.createGridGeometry(24, 18);

    // Initialize clean warm-paper base texture, then upload real editorial cover images
    for (const work of this.works) {
      const base = document.createElement("canvas");
      base.width = 1600;
      base.height = 900;
      const bctx = base.getContext("2d");
      bctx.fillStyle = "#f7f5f0";
      bctx.fillRect(0, 0, base.width, base.height);

      const tex = this.createTexture(base);
      this.textures.set(work.id, tex);

      if (work.image) {
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          const c = document.createElement("canvas");
          c.width = 1600;
          c.height = 900;
          const ctx = c.getContext("2d");
          ctx.fillStyle = "#f7f5f0";
          ctx.fillRect(0, 0, c.width, c.height);

          const scale = Math.min(c.width / img.naturalWidth, c.height / img.naturalHeight);
          const dw = img.naturalWidth * scale;
          const dh = img.naturalHeight * scale;
          const dx = (c.width - dw) / 2;
          const dy = (c.height - dh) / 2;
          ctx.drawImage(img, dx, dy, dw, dh);

          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
        };
        img.src = work.image;
      }
    }

    this.resize();
    window.addEventListener("resize", () => this.resize());
    this.loop();
  }

  compileShader(type, src) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(shader));
      return null;
    }
    return shader;
  }

  createGridGeometry(cols, rows) {
    const gl = this.gl;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const v = r / rows;
        positions.push(u, v);
        uvs.push(u, v);
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i0 = r * (cols + 1) + c;
        const i1 = i0 + 1;
        const i2 = i0 + (cols + 1);
        const i3 = i2 + 1;
        indices.push(i0, i1, i2, i1, i3, i2);
      }
    }

    this.indexCount = indices.length;

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(this.program, "aPosition");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
    const aUv = gl.getAttribLocation(this.program, "aUv");
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  }

  createTexture(sourceCanvas) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
    return tex;
  }

  resize() {
    if (!this.gl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  clearPlanes() {
    this.planes = [];
  }

  registerPlane(el, workId) {
    const plane = {
      el,
      currentId: workId,
      nextId: workId,
      mix: 0,
      hover: 0,
      targetHover: 0,
      mouseUv: [0.5, 0.5],
      transitioning: false,
    };

    el.addEventListener("pointerenter", () => {
      plane.targetHover = 1;
    });
    el.addEventListener("pointerleave", () => {
      plane.targetHover = 0;
    });
    el.addEventListener("pointermove", (e) => {
      const rect = el.getBoundingClientRect();
      plane.mouseUv = [
        Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
        Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
      ];
    });

    this.planes.push(plane);
    return plane;
  }

  transitionPlane(plane, nextWorkId) {
    if (!plane || plane.nextId === nextWorkId) return;
    if (plane.transitioning) {
      plane.currentId = plane.nextId;
    }
    plane.nextId = nextWorkId;
    plane.mix = 0;
    plane.transitioning = true;
    // Give a brief velocity impulse for tactile liquid snap
    this.velocity += 0.32;
  }

  setVisible(visible) {
    this.canvas.classList.toggle("is-hidden", !visible);
  }

  loop() {
    this.rafId = requestAnimationFrame(() => this.loop());
    if (!this.gl || !this.program) return;

    const gl = this.gl;
    const now = (performance.now() - this.startTime) * 0.001;

    // Track scroll velocity with smooth damping
    const nextScrollY = window.scrollY;
    const delta = nextScrollY - this.scrollY;
    this.scrollY = nextScrollY;
    const targetVel = this.reducedMotion ? 0 : Math.max(-1.2, Math.min(1.2, delta * 0.015));
    this.velocity += (targetVel - this.velocity) * 0.12;
    this.velocity *= 0.92;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (this.planes.length === 0) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    gl.uniform2f(gl.getUniformLocation(this.program, "uResolution"), w, h);
    gl.uniform1f(gl.getUniformLocation(this.program, "uTime"), now);

    for (const plane of this.planes) {
      if (!document.body.contains(plane.el)) continue;
      const rect = plane.el.getBoundingClientRect();
      if (rect.bottom < -40 || rect.top > h + 40 || rect.width === 0) continue;

      plane.hover += (plane.targetHover - plane.hover) * 0.1;

      if (plane.transitioning) {
        plane.mix += this.reducedMotion ? 1 : 0.055;
        if (plane.mix >= 1) {
          plane.mix = 0;
          plane.currentId = plane.nextId;
          plane.transitioning = false;
        }
      }

      const texCur = this.textures.get(plane.currentId);
      const texNext = this.textures.get(plane.nextId) || texCur;
      if (!texCur) continue;

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texCur);
      gl.uniform1i(gl.getUniformLocation(this.program, "uTexCurrent"), 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texNext);
      gl.uniform1i(gl.getUniformLocation(this.program, "uTexNext"), 1);

      gl.uniform4f(
        gl.getUniformLocation(this.program, "uBounds"),
        rect.left,
        rect.top,
        rect.width,
        rect.height
      );
      gl.uniform1f(gl.getUniformLocation(this.program, "uMix"), plane.mix);
      gl.uniform1f(
        gl.getUniformLocation(this.program, "uHover"),
        this.reducedMotion ? 0 : plane.hover
      );
      gl.uniform1f(gl.getUniformLocation(this.program, "uVelocity"), this.velocity);
      gl.uniform2f(
        gl.getUniformLocation(this.program, "uMouseUv"),
        plane.mouseUv[0],
        plane.mouseUv[1]
      );

      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    }
  }
}

/* ==========================================================================
   Ambient Mountain Mist Shader (Pure White Morning Mist / Dark Ink Night Mist)
   ========================================================================== */

const MIST_VERT = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const MIST_FRAG = `
  precision mediump float;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uScroll;
  uniform float uDark; // 0.0 = pure white morning mist, 1.0 = dark ink night mist

  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  // Soft distant mountain ridge silhouette
  float ridge(float x, float baseY, float amp, float freq, float phase, float softness, float y) {
    float h = baseY
      + sin(x * freq + phase) * amp
      + sin(x * freq * 2.3 - phase * 0.7) * (amp * 0.42)
      + (noise(vec2(x * freq * 1.4, phase)) - 0.5) * (amp * 0.55);
    return smoothstep(h + softness, h - softness, y);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = vec2(uv.x * aspect, uv.y);

    // Subtle pointer + scroll parallax
    vec2 drift = (uMouse - 0.5) * 0.045;
    float scrollShift = uScroll * 0.00018;

    // Three ultra-soft layered mountain ridges receding into mist
    float rFar  = ridge(p.x + drift.x * 0.35, 0.56 - scrollShift * 0.4, 0.095, 1.45, 0.9, 0.14, uv.y);
    float rMid  = ridge(p.x + drift.x * 0.7,  0.40 - scrollShift * 0.7, 0.085, 1.85, 2.7, 0.12, uv.y);
    float rNear = ridge(p.x + drift.x * 1.1,  0.24 - scrollShift * 1.0, 0.075, 1.30, 4.4, 0.11, uv.y);

    // Drifting FBM cloud/mist veils
    float t = uTime * 0.045;
    float mist1 = fbm(vec2(p.x * 1.35 + t, p.y * 1.9 - t * 0.35) + drift * 1.4);
    float mist2 = fbm(vec2(p.x * 2.1 - t * 0.7, p.y * 2.4 + t * 0.2));
    float mist = mix(mist1, mist2, 0.45);

    // Vertical mist wash: denser near bottom & mid-horizon, airy pure white at top
    float horizonWash = smoothstep(0.95, 0.12, uv.y);

    // Light palette: pure morning mist white (#fafaf8) + pale cool stone-grey ridges
    vec3 lightBase = vec3(0.982, 0.982, 0.975);
    vec3 lightRidgeFar  = vec3(0.922, 0.930, 0.924);
    vec3 lightRidgeMid  = vec3(0.878, 0.890, 0.884);
    vec3 lightRidgeNear = vec3(0.835, 0.848, 0.842);
    vec3 lightVeil      = vec3(0.992, 0.993, 0.990);

    vec3 colLight = lightBase;
    colLight = mix(colLight, lightRidgeFar,  rFar * 0.48);
    colLight = mix(colLight, lightRidgeMid,  rMid * 0.52);
    colLight = mix(colLight, lightRidgeNear, rNear * 0.42);
    // Soft rolling mist clouds veil over the ridges
    colLight = mix(colLight, lightVeil, smoothstep(0.32, 0.82, mist) * 0.74 * horizonWash);

    // Dark palette: quiet ink night mist
    vec3 darkBase = vec3(0.036, 0.040, 0.040);
    vec3 darkRidgeFar  = vec3(0.080, 0.088, 0.086);
    vec3 darkRidgeMid  = vec3(0.110, 0.120, 0.116);
    vec3 darkRidgeNear = vec3(0.068, 0.074, 0.072);
    vec3 darkVeil      = vec3(0.145, 0.155, 0.150);

    vec3 colDark = darkBase;
    colDark = mix(colDark, darkRidgeFar,  rFar * 0.55);
    colDark = mix(colDark, darkRidgeMid,  rMid * 0.58);
    colDark = mix(colDark, darkRidgeNear, rNear * 0.50);
    colDark = mix(colDark, darkVeil, smoothstep(0.38, 0.88, mist) * 0.36 * horizonWash);

    vec3 color = mix(colLight, colDark, uDark);

    // Ultra-fine paper film grain (prevents banding, adds tactile calm)
    float grain = (hash(gl_FragCoord.xy + fract(uTime) * 10.0) - 0.5) * 0.012;
    color += grain;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export class MistAtmosphere {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = null;
    this.program = null;
    this.mouse = [0.5, 0.5];
    this.targetMouse = [0.5, 0.5];
    this.dark = 0;
    this.targetDark = 0;
    this.active = true;
    this.startTime = performance.now();
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.init();
  }

  init() {
    const gl = this.canvas.getContext("webgl", { alpha: false, antialias: false });
    if (!gl) return;
    this.gl = gl;

    const vs = this.compile(gl.VERTEX_SHADER, MIST_VERT);
    const fs = this.compile(gl.FRAGMENT_SHADER, MIST_FRAG);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    this.program = prog;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.resize();
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("pointermove", (e) => {
      this.targetMouse = [e.clientX / window.innerWidth, 1 - e.clientY / window.innerHeight];
    });

    this.loop();
  }

  compile(type, src) {
    const gl = this.gl;
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) return null;
    return s;
  }

  resize() {
    if (!this.gl) return;
    // Half-res mist is softer, silkier, and ultra-light on GPU
    const scale = 0.65;
    this.canvas.width = Math.max(1, Math.floor(window.innerWidth * scale));
    this.canvas.height = Math.max(1, Math.floor(window.innerHeight * scale));
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  setMode(theme) {
    this.active = theme !== "grid";
    this.targetDark = theme === "ink" ? 1 : 0;
  }

  setSubtle(isSubtle) {
    this.canvas.classList.toggle("is-subtle", isSubtle);
  }

  loop() {
    requestAnimationFrame(() => this.loop());
    if (!this.gl || !this.program || !this.active) return;

    const gl = this.gl;
    const t = this.reducedMotion ? 0 : (performance.now() - this.startTime) * 0.001;

    this.mouse[0] += (this.targetMouse[0] - this.mouse[0]) * 0.04;
    this.mouse[1] += (this.targetMouse[1] - this.mouse[1]) * 0.04;
    this.dark += (this.targetDark - this.dark) * 0.08;

    gl.uniform2f(gl.getUniformLocation(this.program, "uResolution"), this.canvas.width, this.canvas.height);
    gl.uniform1f(gl.getUniformLocation(this.program, "uTime"), t);
    gl.uniform2f(gl.getUniformLocation(this.program, "uMouse"), this.mouse[0], this.mouse[1]);
    gl.uniform1f(gl.getUniformLocation(this.program, "uScroll"), window.scrollY);
    gl.uniform1f(gl.getUniformLocation(this.program, "uDark"), this.dark);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}
