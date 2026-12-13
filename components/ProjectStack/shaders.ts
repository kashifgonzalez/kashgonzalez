/**
 * Shaders for the project stack.
 *
 * The strip runs across the screen on phones and top to bottom on tablet/desktop (as in
 * the template). Everything works in "strip space": a = along the strip, c = across it.
 * The whole strip is drawn by one full-screen fragment shader:
 *  - slides sit edge to edge along the strip, read from a single texture atlas;
 *  - inside the "flat zone" around the centre the strip is drawn 1:1;
 *  - outside it a lens squeezes the strip along x, stretches it vertically,
 *    smears it, and splits the colour channels slightly (the template's look);
 *  - while loading, the slides are thin bars that light up, then grow into the
 *    slides while each photo wipes in from the bottom;
 *  - behind everything is a dimmed, zoomed copy of the current photo with a vignette.
 */

export const VERTEX = `attribute vec2 aPos;void main(){gl_Position=vec4(aPos,0.0,1.0);}`;

export const fragment = (hasLod: boolean) => `
${hasLod ? "#extension GL_EXT_shader_texture_lod : enable\n#define HAS_LOD 1" : ""}
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uRes;          // canvas size, device px
uniform float uDpr;
uniform sampler2D uAtlas;
uniform vec2 uGrid;         // atlas columns, rows
uniform vec2 uCell;         // one image's size in atlas uv
uniform vec2 uStride;       // distance between cells in atlas uv
uniform float uCount;       // number of projects
uniform float uTexAlong;    // one image's width in texels

uniform float uPos;         // scroll position, in slides
uniform float uGrow;        // 0 = loading bars, 1 = full slides
uniform float uShow;        // 0..1 photo reveal
uniform float uProgress;    // loading progress 0..1 (lights up the bars)
uniform float uMaskT;       // seconds into the intro wipe
uniform float uReady;       // atlas uploaded

uniform vec3 uSlide;        // slide width, height, gap (device px)
uniform vec3 uBar;          // bar height, bar width, bar pitch (device px)

uniform float uFlat;        // flat (undistorted) share of the half-width, 0..1
uniform float uStrength;
uniform float uSqueeze;
uniform float uStretch;
uniform float uBlur;
uniform float uChroma;

uniform float uBgOn;
uniform float uBgDim;
uniform float uBgZoom;
uniform float uBgCycle;     // >= 0 forces a background image while loading
uniform float uAspect;

// intro wipe timing (seconds)
uniform vec4 uWipe;         // whiteDelay, photoDelay, duration, stagger
uniform float uDrift;

// live video for the centre card (one at a time)
uniform sampler2D uVideo;
uniform float uVidOn;       // 0..1 fade between poster and video
uniform float uVidIdx;      // which project is playing
uniform vec2 uVidScale;     // crop to fill the card, like object-fit: cover

uniform float uVert;         // 1 = vertical strip (tablet/desktop), 0 = horizontal (phones)
uniform vec4 uEase;          // wipe easing, cubic-bezier(x1, y1, x2, y2)

float bez(float a, float b, float s){ // 1D cubic bezier with ends at 0 and 1
  float r = 1.0 - s;
  return 3.0 * r * r * s * a + 3.0 * r * s * s * b + s * s * s;
}

float easeInOut(float t){ // CSS-style cubic-bezier(uEase), solved by bisection
  t = clamp(t, 0.0, 1.0);
  float lo = 0.0, hi = 1.0, s = t;
  for (int i = 0; i < 14; i++) {
    s = 0.5 * (lo + hi);
    if (bez(uEase.x, uEase.z, s) < t) lo = s; else hi = s;
  }
  return bez(uEase.y, uEase.w, s);
}

vec2 cellUV(float project, vec2 uv){
  float pr = mod(floor(project + 0.5), uCount);
  if (pr >= uCount - 0.5) pr = 0.0;
  float row = floor((pr + 0.5) / uGrid.x);
  float col = pr - row * uGrid.x;
  uv = clamp(uv, vec2(0.003), vec2(0.997));
  return vec2(col, row) * uStride + uv * uCell;
}

vec3 withVideo(float project, vec2 uv, vec3 still){
  if (uVidOn <= 0.0) return still;
  float pr = mod(floor(project + 0.5), uCount);
  if (pr >= uCount - 0.5) pr = 0.0;
  if (abs(pr - uVidIdx) > 0.5) return still;
  vec2 vuv = (clamp(uv, vec2(0.0), vec2(1.0)) - 0.5) * uVidScale + 0.5;
  return mix(still, texture2D(uVideo, vuv).rgb, uVidOn);
}

vec3 sampleLod(float project, vec2 uv, float lod){
#ifdef HAS_LOD
  vec3 still = texture2DLodEXT(uAtlas, cellUV(project, uv), lod).rgb;
#else
  vec3 still = texture2D(uAtlas, cellUV(project, uv)).rgb;
#endif
  return withVideo(project, uv, still);
}

vec3 sampleFlat(float project, vec2 uv){
  return withVideo(project, uv, texture2D(uAtlas, cellUV(project, uv)).rgb);
}

// colour (premultiplied) + coverage of the strip at strip-space point (a, c)
vec4 strip(float a, float c, float lodScale){
  float px = uDpr;
  float pitch = mix(uBar.z, uSlide.x + uSlide.z, uGrow);
  float gap = mix(uBar.z - uBar.y, uSlide.z, uGrow);
  float w = pitch - gap;                 // slide width along x
  float h = mix(uBar.x, uSlide.y, uGrow); // slide height
  float f = a / pitch + uPos - 0.5 * (1.0 - uGrow);
  float n = floor(f + 0.5);
  float la = (f - n) * pitch;
  float order = n + 5.0;                  // 10 loading bars, left to right
  float exist = (order > -0.5 && order < 9.5) ? 1.0 : smoothstep(0.85, 1.0, uShow);

  float hw = 0.5 * w;
  float hh = 0.5 * h;
  float cov = smoothstep(hw + px, hw - px, abs(la)) * smoothstep(hh + px, hh - px, abs(c));

  float lit = clamp(uProgress * 10.0 - order, 0.0, 1.0);
  vec3 bar = vec3(mix(0.34, 0.86, lit));
  float barA = mix(0.32, 1.0, lit);

  // bottom-up wipes: white bar leaves, photo follows
  float rowT = uMaskT - uWipe.w * clamp(order, 0.0, 9.0);
  float qW = easeInOut((rowT - uWipe.x) / uWipe.z);
  float qI = easeInOut((rowT - uWipe.y) / uWipe.z);
  // horizontal: photos wipe in from the bottom; vertical: from the top (template)
  float yd = uVert > 0.5 ? -la : -c;
  float ext = uVert > 0.5 ? hw : hh;
  float hi = min(ext, 0.5 * uRes.y);
  float lo = max(-ext, -0.5 * uRes.y);
  float eW = mix(hi + 2.0 * px, lo - 2.0 * px, qW);
  float eI = mix(hi + 2.0 * px, lo - 2.0 * px, qI);
  float mW = smoothstep(eW + px, eW - px, yd);
  float mI = smoothstep(eI - px, eI + px, yd);
  float off = (1.0 - qI) * uDrift;

  vec2 uv = uVert > 0.5
    ? vec2(c / h + 0.5, la / w + 0.5 + off)   // along = down the screen, across = right
    : vec2(la / w + 0.5, 0.5 - c / h - off);
  vec3 img = vec3(0.0);
  if (mI > 0.0) img = sampleLod(n, uv, max(0.0, log2(max(uTexAlong / w * lodScale, 1e-4))));

  float aI = cov * exist * mI * uReady;
  float aW = cov * exist * barA * mW;
  return vec4(img * aI + bar * aW * (1.0 - aI), aI + aW * (1.0 - aI));
}

vec3 background(vec2 p){
  float hc = max(uRes.y, uRes.x / uAspect);
  float wc = hc * uAspect;
  vec2 uv = vec2(p.x / wc, -p.y / hc) / uBgZoom + 0.5;
  float base = floor(uPos);
  float fr = uPos - base;
  vec3 col = mix(sampleFlat(base, uv), sampleFlat(base + 1.0, uv), smoothstep(0.2, 0.8, fr));
  if (uBgCycle > -0.5) col = sampleFlat(uBgCycle, uv);
  vec2 q = p / uRes;
  float vig = clamp(1.0 - 0.9 * dot(q, q), 0.0, 1.0);
  return col * uBgDim * vig * uReady;
}

// --- lens -------------------------------------------------------------------
float lensU(float d){ return clamp((d - uFlat) / (1.0 - uFlat), 0.0, 1.0); }

// screen point -> strip point. f picks the colour channel (+1 red, 0 green, -1 blue).
vec2 lens(float a, float c, float Ha, float f){
  float S = uStrength;
  float u0 = lensU(abs(a) / Ha);
  float k = 1.0 / (1.0 + f * 0.018 * u0 * u0 * u0 * uChroma * S);
  a *= k;
  c *= k;
  float d = abs(a) / Ha;
  float u = lensU(d);
  float q = u + 0.6 * uSqueeze * S * u * u * u;
  float along = d > uFlat ? (uFlat + (1.0 - uFlat) * q) * Ha : abs(a);
  float m = 1.0 + uStretch * S * 0.4 * u * u * u;
  return vec2(sign(a) * along, c / m);
}

void main(){
  vec2 p = gl_FragCoord.xy - 0.5 * uRes;
  bool vert = uVert > 0.5;
  float a = vert ? -p.y : p.x;   // along the strip (down, or right)
  float c = vert ? p.x : p.y;    // across it
  float Ha = 0.5 * (vert ? uRes.y : uRes.x);
  float S = uStrength;
  float u = lensU(abs(a) / Ha);

  float smear = uBlur * S * 0.047 * u * u * u * u * Ha;
  float taps = smear > 0.5 * uDpr ? 8.0 : 1.0;
  float lodScale = (1.0 + 1.8 * uSqueeze * S * u * u) * max(1.0, smear / taps);

  vec3 col = vec3(0.0);
  vec3 cov = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    if (float(i) >= taps) break;
    float aa = a + (taps > 1.0 ? smear * ((float(i) + 0.5) / taps - 0.5) : 0.0);
    vec2 r = lens(aa, c, Ha, 1.0);
    vec2 g = lens(aa, c, Ha, 0.0);
    vec2 b = lens(aa, c, Ha, -1.0);
    vec4 sr = strip(r.x, r.y, lodScale);
    vec4 sg = strip(g.x, g.y, lodScale);
    vec4 sb = strip(b.x, b.y, lodScale);
    col += vec3(sr.r, sg.g, sb.b);
    cov += vec3(sr.a, sg.a, sb.a);
  }
  col /= taps;
  cov /= taps;

  if (uBgOn < 0.5) {
    gl_FragColor = vec4(col, clamp(max(cov.r, max(cov.g, cov.b)), 0.0, 1.0));
    return;
  }
  gl_FragColor = vec4(background(p) * (1.0 - cov) + col, 1.0);
}
`;
