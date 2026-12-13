"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/components/work/motion";

/**
 * The template Contact page's backdrop: soft shapes drifting slowly, drawn as fine grain
 * (more dots where a shape is brighter) on near-black. One small WebGL shader, drawn at
 * 30fps at CSS-pixel resolution, paused while the tab is hidden, a still frame for
 * reduced motion, and a plain dark gradient where WebGL isn't available.
 */
const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 r;
uniform float t;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<4;k++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
void main(){
  vec2 p=gl_FragCoord.xy/r.y*1.5;
  vec2 q=vec2(fbm(p+vec2(0.,t*.035)),fbm(p+vec2(5.2,1.3)-t*.03));
  float v=fbm(p+1.9*q+vec2(t*.02,0.));
  v=smoothstep(.3,.78,v);
  float grain=h(floor(gl_FragCoord.xy));
  float dotOn=step(grain,v*.9);
  vec3 base=vec3(.012,.05,.058)*(1.-v*.6);
  vec3 ink=vec3(.66);
  gl_FragColor=vec4(mix(base,ink,dotOn*(.3+.7*v)),1.);
}`;

export function GrainField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let raf = 0;
    let cancelled = false;
    let cleanupGL = () => {};

    // Started once the page has painted and gone quiet, so it never delays the page itself.
    // The grain fades in over 1.4s anyway, so the short wait isn't visible.
    const init = () => {
      if (cancelled) return;
      const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
      if (!gl || gl.isContextLost()) {
        canvas.dataset.fallback = "";
        return;
      }
      delete canvas.dataset.fallback;

      const compile = (type: number, src: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };
      const prog = gl.createProgram()!;
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      const buf = gl.createBuffer();
      cleanupGL = () => {
        // Free the GPU objects but keep the context: React (dev) re-runs this effect on the same canvas.
        gl.deleteBuffer(buf);
        gl.deleteProgram(prog);
      };
      // Don't ask for the link result until the GPU has finished (asking early would block).
      const parallel = gl.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;
      let waited = 0;

      let uR: WebGLUniformLocation | null = null;
      let uT: WebGLUniformLocation | null = null;
      const setup = () => {
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          canvas.dataset.fallback = "";
          return false;
        }
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, "a");
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        uR = gl.getUniformLocation(prog, "r");
        uT = gl.getUniformLocation(prog, "t");
        return true;
      };

      const size = () => {
        // One dot per CSS pixel, like the template's grain.
        const w = Math.max(1, Math.round(canvas.clientWidth));
        const h = Math.max(1, Math.round(canvas.clientHeight));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          gl.viewport(0, 0, w, h);
        }
        gl.uniform2f(uR, w, h);
      };

      const still = prefersReducedMotion();
      const start = performance.now() - 20000; // start mid-drift, not from a blank pattern
      let ready = false;
      let last = 0;
      const draw = (now: number) => {
        if (!ready) {
          raf = requestAnimationFrame(draw);
          if (parallel ? !gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR) : ++waited < 2) return;
          if (!setup()) {
            cancelAnimationFrame(raf);
            return;
          }
          ready = true;
          last = 0;
        }
        raf = still ? 0 : requestAnimationFrame(draw);
        if (!still && now - last < 33) return; // ~30fps is plenty for a slow drift
        last = now;
        size();
        gl.uniform1f(uT, (now - start) / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };

      onVisible = () => {
        cancelAnimationFrame(raf);
        if (!document.hidden) raf = requestAnimationFrame(draw);
      };
      onResize = () => {
        if (still && ready) requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);
    };

    let onVisible = () => {};
    let onResize = () => {};
    const visible = () => onVisible();
    const resized = () => onResize();
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("resize", resized);

    // Safari has no requestIdleCallback: fall back to a short timeout there.
    const hasIdle = typeof window.requestIdleCallback === "function";
    const idleId = hasIdle ? window.requestIdleCallback(init, { timeout: 800 }) : window.setTimeout(init, 200);

    return () => {
      cancelled = true;
      if (hasIdle) window.cancelIdleCallback(idleId);
      else clearTimeout(idleId);
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("resize", resized);
      cleanupGL();
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
