/**
 * The mark lit from behind, like an eclipse: a black silhouette, a bright rim on
 * the edges that face the light, and a soft glow that moves with it. The light
 * is blocked by the shape, so it casts shade and shines through the slit.
 */

export interface Light {
  /** Where the light is, in radians: 0 to the right, growing clockwise. */
  angle: number;
  /** How far the two layers are pulled apart, in mark units. */
  slide: number;
  /** 0 lit from one side, 1 lit all round. */
  full: number;
  /** 0 the tint, 1 a turning spectrum. */
  prism: number;
  boost: number;
  tint: [number, number, number];
  time: number;
}

const VERTEX = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';

const FRAGMENT = `
precision highp float;
uniform vec2 uSize;
uniform float uUnit, uAngle, uSlide, uFull, uPrism, uBoost, uTime;
uniform vec3 uTint;

float triangle(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = b - a, e1 = c - b, e2 = a - c;
  vec2 v0 = p - a, v1 = p - b, v2 = p - c;
  vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
  vec2 q1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
  vec2 q2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(q0, q0), s * (v0.x * e0.y - v0.y * e0.x)),
                   vec2(dot(q1, q1), s * (v1.x * e1.y - v1.y * e1.x))),
                   vec2(dot(q2, q2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}

// The two layers of the mark, on its 24 unit grid with the middle at zero.
float mark(vec2 p) {
  vec2 s = vec2(uSlide, uSlide * 0.3);
  float top = triangle(p + s, vec2(-8.8, -9.4), vec2(5.8, -1.0), vec2(-8.8, -1.0));
  float bottom = triangle(p - s, vec2(-5.8, 1.0), vec2(8.8, 1.0), vec2(-5.8, 9.4));
  return min(top, bottom);
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 p = (px - uSize * 0.5) / uUnit;
  float d = mark(p);
  float inside = 1.0 - smoothstep(-0.7 / uUnit, 0.7 / uUnit, d);
  vec4 black = vec4(0.012, 0.016, 0.026, 1.0);
  if (inside >= 1.0) { gl_FragColor = black; return; }

  vec2 light = vec2(cos(uAngle), sin(uAngle));
  float side = mix(smoothstep(-0.8, 1.0, dot(p / max(length(p), 0.001), light)), 1.0, uFull);
  vec2 e = vec2(0.04, 0.0);
  vec2 n = normalize(vec2(mark(p + e.xy) - mark(p - e.xy), mark(p + e.yx) - mark(p - e.yx)) + 0.00001);
  float facing = mix(smoothstep(-0.35, 0.75, dot(n, light)), 1.0, uFull);
  float out_ = max(d, 0.0);

  float rim = exp(-out_ * 1.9) * (0.05 + 0.95 * facing * (0.3 + 0.7 * side));
  float halo = exp(-out_ * 0.34) * (0.04 + 0.96 * side * side);

  // The wider air around the source, shaded wherever the shape is in the way.
  vec2 source = light * 15.0 * (1.0 - uFull);
  vec2 from = p - source * 0.4;
  float air = exp(-dot(from, from) / 260.0);
  float seen = 1.0;
  float grain = fract(sin(dot(px + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
  vec2 ray = source - p;
  float reach = length(ray);
  ray /= max(reach, 0.001);
  // Each pixel starts its march a little differently, which hides the steps as grain.
  float t = 0.15 + grain * 0.55;
  for (int i = 0; i < 28; i++) {
    if (t >= reach) break;
    float h = mark(p + ray * t);
    seen = min(seen, clamp(0.45 + h * 2.6 / t, 0.0, 1.0));
    t += max(abs(h), 0.45);
  }

  vec3 tint = uTint;
  float hue = atan(p.y, p.x) / 6.28318 + uTime * 0.09;
  vec3 spectrum = 0.55 + 0.45 * cos(6.28318 * (hue + vec3(0.0, 0.33, 0.67)));
  tint = mix(tint, spectrum, uPrism);

  // A faint edge stays even on the dark side, so both layers can always be seen.
  float hair = exp(-abs(d) * uUnit * 0.75) * (0.22 + 0.78 * facing);
  float glow = (rim * 0.78 + halo * (0.2 + 0.22 * seen) + air * seen * 0.3) * uBoost;
  vec3 colour = mix(tint, vec3(1.0), clamp(rim * rim * 0.85 * (1.0 - 0.6 * uPrism) + hair * 0.8, 0.0, 1.0));
  glow += hair * 0.55;
  // A little grain, so the soft edge never breaks into bands.
  glow += (grain - 0.5) * 0.07 * smoothstep(0.0, 0.12, glow);
  // Gone before the canvas ends.
  glow *= 1.0 - smoothstep(0.35, 1.0, length((px - uSize * 0.5) / (uSize * 0.5)));
  glow = clamp(glow, 0.0, 1.0);

  gl_FragColor = mix(vec4(colour * glow, glow * 0.7), black, inside);
}`;

/** Returns null where WebGL is not to be had. */
export function createEclipse(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { antialias: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('The light behind the mark is off:', gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  // One triangle large enough to cover the canvas.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const u = { size: at('uSize'), unit: at('uUnit'), angle: at('uAngle'), slide: at('uSlide'), full: at('uFull'), prism: at('uPrism'), boost: at('uBoost'), time: at('uTime'), tint: at('uTint') };

  return {
    /** `unit` is how many canvas pixels one unit of the mark takes. The mark sits in the middle. */
    draw(unit: number, light: Light) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.size, canvas.width, canvas.height);
      gl.uniform1f(u.unit, unit);
      gl.uniform1f(u.angle, light.angle);
      gl.uniform1f(u.slide, light.slide);
      gl.uniform1f(u.full, light.full);
      gl.uniform1f(u.prism, light.prism);
      gl.uniform1f(u.boost, light.boost);
      gl.uniform1f(u.time, light.time % 1000);
      gl.uniform3f(u.tint, ...light.tint);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
