/** WebGL helpers shared by the apparition and the galaxy behind it. */

/** Every point is white; its shape and alpha carry the rest. */
export const POINT_FRAG = `
precision mediump float;
varying float vAlpha;
varying float vShape; // 0 crisp dot, 1 soft blob, 2 flare, 3 four-point star

void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a;
  if (vShape < 0.5) {
    a = smoothstep(0.5, 0.2, d);
  } else if (vShape < 1.5) {
    a = exp(-d * d * 16.0);
  } else if (vShape < 2.5) {
    // A hot core, a halo and a thin horizontal flare.
    a = exp(-d * d * 220.0) + 0.32 * exp(-d * d * 30.0)
      + 0.6 * exp(-abs(c.y) * 150.0) * (1.0 - smoothstep(0.0, 0.5, abs(c.x)));
  } else {
    float fade = 1.0 - smoothstep(0.08, 0.5, d);
    a = exp(-d * d * 500.0) + 0.5 * (exp(-abs(c.x) * 140.0) + exp(-abs(c.y) * 140.0)) * fade;
  }
  gl_FragColor = vec4(1.0, 1.0, 1.0, clamp(a * vAlpha, 0.0, 1.0));
}
`;

const compile = (gl, type, source) => {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) || "Shader failed to compile");
  }
  return shader;
};

/** Links a program and looks up all of its uniforms by name. */
export const program = (gl, vert, frag) => {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vert));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(p) || "Program failed to link");
  }
  const uniforms = {};
  const total = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < total; i += 1) {
    const { name } = gl.getActiveUniform(p, i);
    uniforms[name] = gl.getUniformLocation(p, name);
  }
  return { p, uniforms };
};
