// 히어로 배경: 로고 o의 사선(/)을 격자로 깔고, 시간에 따라 흐르는 물결과
// 포인터 근처에서 사선들이 포인터를 향해 돌아서는 장(field)을 WebGL2 한 장의 셰이더로 그린다.
// 화면 밖이거나 탭이 숨으면 멈춘다. 동작 줄이기 설정이면 한 프레임만 그린다.

const VERT = `#version 300 es
in vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
uniform float uPointerOn;
uniform float uScale;
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float segment(vec2 q, vec2 dir, float halfLen) {
  float t = clamp(dot(q, dir), -halfLen, halfLen);
  return length(q - dir * t);
}
// 로고의 점(▲)과 같은 비율의 삼각형
float triangle(vec2 q, float s) {
  q.y = -q.y;
  const float k = 1.7320508;
  q.x = abs(q.x) - s;
  q.y = q.y + s / k;
  if (q.x + k * q.y > 0.0) q = vec2(q.x - k * q.y, -k * q.x - q.y) / 2.0;
  q.x -= clamp(q.x, -2.0 * s, 0.0);
  return -length(q) * sign(q.y);
}

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float cell = 28.0 * uScale;
  vec2 g = frag / cell;
  vec2 id = floor(g);
  vec2 center = (id + 0.5) * cell;
  vec2 q = (fract(g) - 0.5) * cell;

  vec2 d = center - uPointer;
  float r = 200.0 * uScale;
  float infl = uPointerOn * exp(-dot(d, d) / (2.0 * r * r));

  float n = noise(id * 0.16 + vec2(uTime * 0.11, -uTime * 0.06));
  float wave = 0.5 + 0.5 * sin((id.x - id.y) * 0.33 - uTime * 1.05);

  // 기본은 로고의 사선 방향(/). 포인터 근처에서는 포인터를 향해 돈다.
  float baseAngle = -0.78539816;
  float toward = atan(d.y, d.x);
  float delta = atan(sin(toward - baseAngle), cos(toward - baseAngle));
  float ang = baseAngle + delta * smoothstep(0.0, 1.0, infl * 1.4);
  vec2 dir = vec2(cos(ang), sin(ang));

  float halfLen = cell * (0.05 + 0.30 * smoothstep(0.3, 0.92, n) * (0.45 + 0.55 * wave) + 0.26 * infl);
  float w = 0.55 * uScale * (1.0 + 0.9 * infl);
  float aa = 0.9 * uScale;
  float line = 1.0 - smoothstep(w, w + aa, segment(q, dir, halfLen));
  float a = line * (0.07 + 0.30 * n * wave + 0.62 * infl);

  // 드물게 로고의 점(▲)이 물결 꼭대기에서 깜박인다: 새로 올라온 로그.
  float rare = step(0.985, hash(id + 7.0));
  float tri = 1.0 - smoothstep(0.0, aa, triangle(q, cell * 0.16));
  a = max(a, rare * tri * smoothstep(0.82, 1.0, wave) * 0.85);

  vec2 uv = frag / uRes;
  a *= smoothstep(1.02, 0.5, uv.y) * mix(0.55, 1.0, smoothstep(0.0, 0.3, uv.x));

  vec3 ink = mix(vec3(1.0), vec3(0.52, 0.57, 1.0), clamp(infl * 1.2, 0.0, 1.0));
  outColor = vec4(ink * a, a);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(message);
  }
  return s;
}

/** canvas에 장을 붙인다. 정리 함수를 돌려준다. WebGL2가 없으면 null. */
export function mountField(canvas, { reduced = false } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return null;

  try {
    const prog = gl.createProgram();
    const vert = compile(gl, gl.VERTEX_SHADER, VERT);
    gl.attachShader(prog, vert);
    gl.deleteShader(vert);
    const frag = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    gl.attachShader(prog, frag);
    gl.deleteShader(frag);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const u = Object.fromEntries(
      ['uRes', 'uTime', 'uPointer', 'uPointerOn', 'uScale'].map((n) => [n, gl.getUniformLocation(prog, n)]),
    );

    // 해상도 배율: 기본은 기기 배율(최대 2). 프레임이 무거우면 낮춘다.
    let scale = Math.min(window.devicePixelRatio || 1, 2);
    let redraw = () => {};
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      redraw();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const pointer = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, on: 0, target: 0 };
    const host = canvas.parentElement;
    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      pointer.tx = (e.clientX - rect.left) * scale;
      pointer.ty = (e.clientY - rect.top) * scale;
      if (pointer.target === 0) {
        pointer.x = pointer.tx;
        pointer.y = pointer.ty;
      }
      pointer.target = 1;
    };
    const onLeave = () => { pointer.target = 0; };
    host.addEventListener('pointermove', onMove);
    host.addEventListener('pointerleave', onLeave);

    const draw = (t) => {
      pointer.x += (pointer.tx - pointer.x) * 0.12;
      pointer.y += (pointer.ty - pointer.y) * 0.12;
      pointer.on += (pointer.target - pointer.on) * 0.06;
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform1f(u.uTime, t);
      gl.uniform2f(u.uPointer, pointer.x, pointer.y);
      gl.uniform1f(u.uPointerOn, pointer.on);
      gl.uniform1f(u.uScale, scale);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    if (reduced) {
      redraw = () => draw(12);
      redraw();
      return () => {
        ro.disconnect();
        host.removeEventListener('pointermove', onMove);
        host.removeEventListener('pointerleave', onLeave);
        gl.deleteBuffer(buf);
        gl.deleteProgram(prog);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      };
    }

    let raf = 0, visible = true, last = 0, slow = 0, frames = 0;
    const t0 = performance.now();
    const loop = (now) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const dt = last ? now - last : 16;
      last = now;
      // 처음 90프레임 중 느린 프레임이 많으면 해상도를 한 단계 낮춘다.
      if (frames < 90) {
        frames++;
        if (dt > 24) slow++;
        if (frames === 90 && slow > 30 && scale > 0.75) {
          scale = Math.max(0.75, scale * 0.6);
          resize();
        }
      }
      draw((now - t0) / 1000);
      raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
    });
    io.observe(canvas);
    const onVis = () => { if (!document.hidden) start(); };
    document.addEventListener('visibilitychange', onVis);
    start();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  } catch (error) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    throw error;
  }
}
