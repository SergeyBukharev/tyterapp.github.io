/**
 * Fluid simulation and OKLCH pigment rendering adapted from the Uniter
 * hypothesis cards. Instantiated only when a pointer uses an accent button.
 */
export function attachButtonFluid(el, canvas, initialEvent) {
  const motion = matchMedia(
    "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
  );
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let gl,
    ready = false,
    raf = 0,
    last = 0,
    lastInput = -Infinity,
    lastRipple = -Infinity,
    origin = [0.5, 0.5],
    pointer = null,
    pending = null,
    waves = [],
    grid = [],
    programs = [],
    visible = true;
  function showFallback() {
    el.dataset.fluid = "fallback";
  }
  function drawRipple(point, now) {
    const surface = canvas.parentElement;
    if (!surface || now - lastRipple < 180 || surface.childElementCount >= 9)
      return;
    const ripple = document.createElement("span");
    ripple.className = "site-accent-button__ripple";
    ripple.style.left = point[0] * 100 + "%";
    ripple.style.top = (1 - point[1]) * 100 + "%";
    ripple.addEventListener("animationend", () => ripple.remove(), {
      once: true,
    });
    ripple.addEventListener("animationcancel", () => ripple.remove(), {
      once: true,
    });
    surface.prepend(ripple);
    lastRipple = now;
  }
  function clearRipples() {
    canvas.parentElement
      ?.querySelectorAll(".site-accent-button__ripple")
      .forEach((ripple) => ripple.remove());
    lastRipple = -Infinity;
  }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const vertex = `#version 300 es
 in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
  const header = `#version 300 es
 precision highp float;in vec2 uv;out vec4 outColor;uniform sampler2D src,vel,aux;uniform vec2 texel,aspect,point,force;uniform float dt,decay,inject;uniform vec4 ripples[8];
 vec4 sampleB(sampler2D t,vec2 p){vec2 z=p/texel-.5;vec2 i=floor(z),f=fract(z);vec2 a=(i+.5)*texel;return mix(mix(texture(t,a),texture(t,a+vec2(texel.x,0)),f.x),mix(texture(t,a+vec2(0,texel.y)),texture(t,a+texel),f.x),f.y);}
 vec2 V(vec2 p){return texture(vel,p).xy;} float P(vec2 p){return texture(src,p).x;}
 `;
  const shaders = {
    velocity: `void main(){vec2 v=V(uv);vec2 w=sampleB(vel,uv-v*dt).xy*decay;vec2 q=(uv-point)*aspect;float g=exp(-dot(q,q)/.24);vec2 swirl=vec2(-q.y,q.x)*.36;vec2 q1=q-vec2(.36,.20),q2=q+vec2(.36,.20);vec2 eddy=(vec2(-q1.y,q1.x)*exp(-dot(q1,q1)/.32)-vec2(-q2.y,q2.x)*exp(-dot(q2,q2)/.32))*.34;w+=(force+swirl/aspect)*g*inject+eddy/aspect*inject;w*=smoothstep(0.,.025,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));outColor=vec4(w,0,1);}`,
    divergence: `void main(){vec2 l=V(uv-vec2(texel.x,0)),r=V(uv+vec2(texel.x,0)),b=V(uv-vec2(0,texel.y)),t=V(uv+vec2(0,texel.y));outColor=vec4(.5*((r.x-l.x)/texel.x+(t.y-b.y)/texel.y),0,0,1);}`,
    pressure: `void main(){float l=P(uv-vec2(texel.x,0)),r=P(uv+vec2(texel.x,0)),b=P(uv-vec2(0,texel.y)),t=P(uv+vec2(0,texel.y));vec2 k=1./(texel*texel);float d=texture(aux,uv).x;outColor=vec4(((l+r)*k.x+(b+t)*k.y-d)/(2.*(k.x+k.y)),0,0,1);}`,
    project: `void main(){float l=P(uv-vec2(texel.x,0)),r=P(uv+vec2(texel.x,0)),b=P(uv-vec2(0,texel.y)),t=P(uv+vec2(0,texel.y));outColor=vec4(V(uv)-.5*vec2((r-l)/texel.x,(t-b)/texel.y),0,1);}`,
    dye: `void main(){vec2 v=V(uv);vec2 d=sampleB(src,uv-v*dt).xy*decay;vec2 q=(uv-point)*aspect;vec2 edge=texel*2.1;vec2 z=uv-v*dt;vec2 spread=(sampleB(src,z+vec2(edge.x,0)).xy+sampleB(src,z-vec2(edge.x,0)).xy+sampleB(src,z+vec2(0,edge.y)).xy+sampleB(src,z-vec2(0,edge.y)).xy)*.25;d=mix(d,spread*decay,.18);float g=exp(-dot(q,q)/.22);float pigment=.18+.64*smoothstep(0.,1.,point.x);d+=vec2(.22,.22*pigment)*g*inject;outColor=vec4(d,0,1);}`,
    render: `vec3 oklch(float L,float C,float H){float a=C*cos(radians(H)),b=C*sin(radians(H));vec3 lms=vec3(L+.3963377774*a+.2158037573*b,L-.1055613458*a-.0638541728*b,L-.0894841775*a-1.2914855480*b);lms=lms*lms*lms;vec3 rgb=vec3(dot(lms,vec3(4.0767416621,-3.3077115913,.2309699292)),dot(lms,vec3(-1.2684380046,2.6097574011,-.3413193965)),dot(lms,vec3(-.0041960863,-.7034186147,1.7076147010)));rgb=clamp(rgb,0.,1.);return mix(12.92*rgb,1.055*pow(rgb,vec3(1./2.4))-.055,step(vec3(.0031308),rgb));}
 void main(){vec2 e=texel*2.;vec2 d=sampleB(src,uv).xy*.4+.15*(sampleB(src,uv+vec2(e.x,0)).xy+sampleB(src,uv-vec2(e.x,0)).xy+sampleB(src,uv+vec2(0,e.y)).xy+sampleB(src,uv-vec2(0,e.y)).xy);
 float wave=0.;for(int i=0;i<8;i++){vec4 w=ripples[i];float p=clamp(w.z,0.,1.);float r=length((uv-w.xy)*aspect);float farthest=length(max(w.xy,1.-w.xy)*aspect);float radius=(1.-pow(1.-p,1.18))*(farthest+.55);float width=.48+2.25*p;float offset=(r-radius)/width;float f=exp(-.75*offset*offset)*pow(1.-p,1.35)*smoothstep(0.,.075,p)*w.w;wave=1.-(1.-wave)*(1.-f);}
 float ink=1.-exp(-max(d.x,0.)*1.1);float pigment=d.y/max(d.x,.035);float hue=mix(228.,310.,clamp(.75*pigment+.25*uv.x,0.,1.));float bright=clamp(ink+.50*wave,0.,1.);vec3 c=oklch(.53+.19*bright,.145+.065*bright,hue);float a=1.-(1.-.61*ink)*(1.-.46*wave);outColor=vec4(c,a); }`,
  };
  let vao,
    quad,
    targets,
    simW = 0,
    simH = 0,
    asp = [1, 1];
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  function program(fragment) {
    const p = gl.createProgram(),
      v = compile(gl.VERTEX_SHADER, vertex),
      f = compile(gl.FRAGMENT_SHADER, header + fragment);
    gl.attachShader(p, v);
    gl.attachShader(p, f);
    gl.bindAttribLocation(p, 0, "a");
    gl.linkProgram(p);
    gl.deleteShader(v);
    gl.deleteShader(f);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(p));
    programs.push(p);
    const u = {};
    for (const k of [
      "src",
      "vel",
      "aux",
      "texel",
      "aspect",
      "point",
      "force",
      "dt",
      "decay",
      "inject",
    ])
      u[k] = gl.getUniformLocation(p, k);
    u.ripples = gl.getUniformLocation(p, "ripples[0]");
    return { p, u };
  }
  function target() {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA16F,
      simW,
      simH,
      0,
      gl.RGBA,
      gl.HALF_FLOAT,
      null,
    );
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      t,
      0,
    );
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error("Fluid framebuffer");
    gl.viewport(0, 0, simW, simH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const out = { t, f };
    grid.push(out);
    return out;
  }
  const pair = () => [target(), target()];
  const swap = (a) => a.reverse();
  let P;
  function init() {
    try {
      gl = canvas.getContext("webgl2", {
        alpha: true,
        premultipliedAlpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false,
        powerPreference: "low-power",
      });
      if (!gl || !gl.getExtension("EXT_color_buffer_float"))
        throw Error("WebGL2 float targets unavailable");
      P = Object.fromEntries(
        Object.entries(shaders).map(([k, v]) => [k, program(v)]),
      );
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        gl.STATIC_DRAW,
      );
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.disable(gl.BLEND);
      ready = true;
      el.dataset.fluid = "webgl2";
    } catch (e) {
      ready = false;
      el.dataset.fluid = "fallback";
    }
  }
  function resize() {
    const r = { width: el.clientWidth, height: el.clientHeight };
    if (r.width < 2 || r.height < 2) return false;
    const dpr = Math.min(devicePixelRatio || 1, 1.5),
      w = Math.min(1600, Math.round(r.width * dpr)),
      h = Math.max(1, Math.round((w * r.height) / r.width));
    const a = r.width / r.height;
    const sw = Math.min(320, Math.max(96, Math.round(a * 30))),
      sh = Math.max(24, Math.min(96, Math.round(sw / a)));
    asp = [a, 1];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (simW !== sw || simH !== sh || !targets) {
      for (const a of grid) {
        gl.deleteTexture(a.t);
        gl.deleteFramebuffer(a.f);
      }
      grid = [];
      simW = sw;
      simH = sh;
      targets = { v: pair(), p: pair(), d: pair(), div: target() };
    }
    return true;
  }
  function draw(key, dest, src, vel, aux, opts = {}) {
    const { p, u } = P[key];
    gl.useProgram(p);
    gl.bindVertexArray(vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dest?.f || null);
    gl.viewport(0, 0, dest ? simW : canvas.width, dest ? simH : canvas.height);
    for (const [i, name, t] of [
      [0, "src", src],
      [1, "vel", vel],
      [2, "aux", aux],
    ]) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t?.t || null);
      gl.uniform1i(u[name], i);
    }
    gl.uniform2f(u.texel, 1 / simW, 1 / simH);
    gl.uniform2fv(u.aspect, asp);
    gl.uniform2fv(u.point, opts.point || origin);
    gl.uniform2fv(u.force, opts.force || [0, 0]);
    for (const k of ["dt", "decay", "inject"]) gl.uniform1f(u[k], opts[k] ?? 0);
    if (u.ripples !== null) {
      const data = new Float32Array(32);
      waves.forEach((w, i) =>
        data.set([w.x, w.y, clamp((opts.now - w.t) / 2000, 0, 1), 1], i * 4),
      );
      gl.uniform4fv(u.ripples, data);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function clear() {
    if (!ready) return;
    for (const a of grid) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, a.f);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    pending = null;
    pointer = null;
    waves = [];
    canvas.style.opacity = "0";
    if (ready) clear();
  }
  function tick(now) {
    raf = 0;
    if (!ready || !motion.matches || !visible || el.hidden || document.hidden) {
      stop();
      return;
    }
    const age = now - lastInput;
    waves = waves.filter((w) => now - w.t < 2000);
    if (age >= 2000 && !waves.length) {
      stop();
      return;
    }
    try {
      if (!resize()) {
        stop();
        return;
      }
      const dt = last ? clamp((now - last) / 1000, 0.008, 0.033) : 0.016;
      last = now;
      const t = targets;
      const q = pending;
      pending = null;
      const opts = {
        dt,
        decay: Math.exp(-dt * 2.4),
        inject: q ? 1 : 0,
        point: q?.point || origin,
        force: q?.force || [0, 0],
      };
      draw("velocity", t.v[1], null, t.v[0], null, opts);
      swap(t.v);
      draw("divergence", t.div, null, t.v[0]);
      for (let i = 0; i < 8; i++) {
        draw("pressure", t.p[1], t.p[0], null, t.div);
        swap(t.p);
      }
      draw("project", t.v[1], t.p[0], t.v[0]);
      swap(t.v);
      draw("dye", t.d[1], t.d[0], t.v[0], null, {
        ...opts,
        decay: Math.exp(-dt * (1.6 + 8 * clamp((age - 450) / 1550, 0, 1) ** 2)),
      });
      swap(t.d);
      draw("render", null, t.d[0], t.v[0], null, { now });
      canvas.style.opacity = "1";
      raf = requestAnimationFrame(tick);
    } catch {
      stop();
      ready = false;
      showFallback();
      drawRipple(origin, now);
    }
  }
  function input(e, enter = false) {
    if (
      !motion.matches ||
      e.pointerType === "touch" ||
      !visible ||
      document.hidden
    )
      return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const p = [
      clamp((e.clientX - r.left) / r.width, 0, 1),
      clamp(1 - (e.clientY - r.top) / r.height, 0, 1),
    ];
    const now = performance.now();
    if (!ready && el.dataset.fluid !== "fallback") init();
    if (!ready) {
      drawRipple(p, now);
      return;
    }
    if (enter || !raf) {
      origin = p;
      pointer = null;
      if (waves.length < 8) waves.push({ x: p[0], y: p[1], t: now });
    }
    const aspect = r.width / r.height;
    const force = pointer
      ? [
          clamp((p[0] - pointer[0]) * 8, -0.7 / aspect, 0.7 / aspect),
          clamp((p[1] - pointer[1]) * 8, -0.7, 0.7),
        ]
      : [0.12 / aspect, 0.05];
    pointer = p;
    pending = { point: p, force };
    lastInput = now;
    if (!raf) raf = requestAnimationFrame(tick);
  }
  el.addEventListener("pointerenter", (e) => input(e, true), options);
  el.addEventListener("pointermove", (e) => input(e), options);
  el.addEventListener(
    "pointerleave",
    () => {
      pointer = null;
    },
    options,
  );
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      ready = false;
      stop();
      showFallback();
    },
    options,
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      grid = [];
      targets = null;
      programs = [];
      simW = simH = 0;
      delete el.dataset.fluid;
    },
    options,
  );
  const observer =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          if (!visible) stop();
        })
      : null;
  observer?.observe(el);
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) stop();
    },
    options,
  );
  motion.addEventListener(
    "change",
    () => {
      if (!motion.matches) {
        stop();
        clearRipples();
      }
    },
    options,
  );
  input(initialEvent, true);
  return () => {
    observer?.disconnect();
    listeners.abort();
    stop();
    clearRipples();
    if (gl && !gl.isContextLost()) {
      for (const { t, f } of grid) {
        gl.deleteTexture(t);
        gl.deleteFramebuffer(f);
      }
      for (const program of programs) gl.deleteProgram(program);
      gl.deleteBuffer(quad);
      gl.deleteVertexArray(vao);
    }
    delete el.dataset.fluid;
  };
}
