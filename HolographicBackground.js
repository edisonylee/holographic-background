/**
 * HolographicBackground.js
 * 
 * Animated holographic fabric background using Three.js
 * 
 * USAGE (Vanilla JS):
 *   import HolographicBackground from './HolographicBackground.js';
 *   const bg = new HolographicBackground('#my-container');
 *   // later: bg.destroy();
 * 
 * USAGE (React):
 *   useEffect(() => {
 *     const bg = new HolographicBackground(containerRef.current);
 *     return () => bg.destroy();
 *   }, []);
 * 
 * OPTIONS:
 *   new HolographicBackground(el, {
 *     speed: 1.0,        // animation speed multiplier
 *     intensity: 1.0,    // fold depth multiplier
 *     saturation: 1.38,  // color saturation
 *     interactive: true, // enable drag-to-rotate
 *   });
 */

const VERTEX_SHADER = `
  uniform float uTime;
  uniform float uIntensity;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vFold;
  varying float vDiag;
  varying float vCrease;

  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n2d(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){return n2d(p)*0.5+n2d(p*2.03+3.7)*0.25+n2d(p*4.01+7.3)*0.125+n2d(p*8.05+13.1)*0.0625;}

  float getDisp(vec2 p,float t){
    float w1=fbm(vec2(p.x*0.28+t*0.018,p.y*0.22))*0.55-0.275;
    float w2=fbm(vec2(p.x*0.22+1.5,p.y*0.28-t*0.013))*0.38-0.19;
    float diag=(p.x+w1)*0.6+(p.y+w2)*1.0;
    float fM=1.0+fbm(vec2(p.x*0.18+5.0,p.y*0.14+3.0))*0.55;
    float amp=0.21*uIntensity*(1.0+0.35*fbm(vec2(p.x*0.22+t*0.008,p.y*0.18)));
    float aM=mix(1.5,0.42,smoothstep(-3.0,3.0,p.x));
    float f1=sin(diag*1.45*fM+t*0.24)*amp;
    float f2=sin(diag*2.35*fM+t*0.14+0.7)*0.10*uIntensity;
    float f3=sin(diag*3.8-t*0.17+1.8)*0.048*uIntensity;
    float f4=sin(diag*5.8+t*0.21+3.0)*0.020*uIntensity;
    float f5=sin(diag*8.2-t*0.14+5.0)*0.009*uIntensity;
    float cr=(p.x+w1*0.3)*0.72-(p.y+w2*0.3)*0.33;
    float cf=sin(cr*0.55+t*0.07)*0.038*uIntensity+sin(cr*1.5-t*0.10+1.0)*0.016*uIntensity;
    float cx=p.x+1.05,cy=p.y+0.45;
    float cd1=cx*0.44+cy*0.90;
    float crease1=exp(-cd1*cd1*8.0)*0.28*uIntensity;
    float cd2=cd1-0.40;
    float crease2=exp(-cd2*cd2*6.0)*0.12*uIntensity;
    float cd3=cd1+0.35;
    float crease3=exp(-cd3*cd3*5.0)*0.06*uIntensity;
    float cS=exp(-((p.x-0.6)*(p.x-0.6)*0.10+p.y*p.y*0.08))*0.28;
    float uT=smoothstep(0.2,2.5,p.y)*sin(diag*4.8*fM+t*0.17)*0.038*uIntensity;
    float lB=smoothstep(0.0,-2.0,p.x)*sin(diag*2.8*fM+t*0.16+0.5)*0.065*uIntensity;
    return (f1+f2+f3+f4+f5+cf+uT+lB)*aM*(1.0-cS)+crease1+crease2+crease3;
  }

  void main(){
    vUv=uv;float t=uTime;vec3 pos=position;
    float displacement=getDisp(pos.xy,t);
    vFold=displacement;
    float w1=fbm(vec2(pos.x*0.28+t*0.018,pos.y*0.22))*0.55-0.275;
    float w2=fbm(vec2(pos.x*0.22+1.5,pos.y*0.28-t*0.013))*0.38-0.19;
    vDiag=(pos.x+w1)*0.6+(pos.y+w2)*1.0;
    float cx=pos.x+1.05,cy=pos.y+0.45,cd=cx*0.44+cy*0.90;
    vCrease=exp(-cd*cd*8.0)*0.28+exp(-(cd-0.40)*(cd-0.40)*6.0)*0.12;
    float e=0.01;
    float dx=getDisp(pos.xy+vec2(e,0),t);
    float dy=getDisp(pos.xy+vec2(0,e),t);
    vNormal=normalize(cross(vec3(e,0,dx-displacement),vec3(0,e,dy-displacement)));
    vWorldPos=(modelMatrix*vec4(pos,1.0)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uSaturation;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying float vFold;
  varying float vDiag;
  varying float vCrease;

  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n2d(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}

  void main(){
    vec3 n=normalize(vNormal);
    vec3 vd=normalize(cameraPosition-vWorldPos);
    float fresnel=pow(1.-abs(dot(n,vd)),1.3);
    float nx=n.x,ny=n.y;
    float foldStr=length(vec2(nx,ny));
    float cn=n2d(vUv*5.+uTime*0.007)*0.07;

    vec3 hotPink=vec3(1.0,0.25,0.52);
    vec3 brightPink=vec3(0.98,0.48,0.64);
    vec3 softPink=vec3(0.96,0.64,0.74);
    vec3 lightPink=vec3(0.98,0.78,0.84);
    vec3 salmonPink=vec3(0.98,0.62,0.56);
    vec3 magenta=vec3(0.92,0.22,0.58);
    vec3 deepMagenta=vec3(0.72,0.10,0.45);
    vec3 deepBlue=vec3(0.26,0.34,0.82);
    vec3 indigo=vec3(0.33,0.26,0.68);
    vec3 midPurple=vec3(0.55,0.42,0.78);
    vec3 lavender=vec3(0.72,0.60,0.84);
    vec3 cyanBlue=vec3(0.14,0.62,0.92);
    vec3 skyBlue=vec3(0.50,0.78,0.95);
    vec3 peachOrange=vec3(0.98,0.72,0.42);
    vec3 warmOrange=vec3(0.98,0.60,0.30);
    vec3 coral=vec3(0.98,0.52,0.46);
    vec3 turquoise=vec3(0.35,0.90,0.78);
    vec3 mintGreen=vec3(0.48,0.92,0.70);
    vec3 yellow=vec3(0.98,0.90,0.48);
    vec3 yellowGreen=vec3(0.78,0.92,0.48);

    float peakness=smoothstep(-0.04,0.10,vFold);
    float valleyness=smoothstep(0.04,-0.08,vFold);
    float slopeness=smoothstep(0.06,0.22,foldStr);

    vec3 vCol=midPurple;
    vCol=mix(vCol,deepBlue,smoothstep(0.55,0.04,vUv.x)*smoothstep(0.35,0.82,vUv.y)*0.68);
    vCol=mix(vCol,lavender,smoothstep(0.45,0.92,vUv.x)*0.55);
    vCol=mix(vCol,mix(cyanBlue,midPurple,0.35),smoothstep(0.38,0.0,vUv.y)*0.55);
    vCol=mix(vCol,indigo,smoothstep(0.42,0.08,vUv.x)*smoothstep(0.18,0.48,vUv.y)*0.38);

    vec3 pCol=brightPink;
    pCol=mix(pCol,hotPink,smoothstep(0.55,0.0,vUv.x)*0.68);
    pCol=mix(pCol,lightPink,smoothstep(0.28,0.68,vUv.x)*smoothstep(0.15,0.52,vUv.y)*0.35);
    pCol=mix(pCol,salmonPink,smoothstep(0.25,0.55,vUv.x)*smoothstep(0.52,0.18,vUv.y)*0.30);
    pCol=mix(pCol,peachOrange,0.12+cn*0.5);
    pCol=mix(pCol,yellow,smoothstep(0.55,0.90,vUv.y)*0.22);
    pCol=mix(pCol,yellowGreen,smoothstep(0.70,0.98,vUv.y)*smoothstep(0.20,0.60,vUv.x)*0.15);

    vec3 color=softPink;
    color=mix(color,pCol,peakness*0.58);
    color=mix(color,vCol,valleyness*0.70);
    color=mix(color,mix(magenta,midPurple,0.45+cn),slopeness*0.28);

    float leftZ=smoothstep(0.55,0.0,vUv.x+cn*0.2);
    color=mix(color,hotPink,leftZ*(1.0-valleyness)*0.42);
    color=mix(color,deepMagenta,smoothstep(0.0,0.20,vCrease)*0.48);

    float topZone=smoothstep(0.60,0.98,vUv.y);
    color=mix(color,turquoise,topZone*smoothstep(0.15,0.55,vUv.x)*0.38);
    color=mix(color,mintGreen,topZone*smoothstep(0.30,0.65,vUv.x)*0.20);
    color=mix(color,cyanBlue,topZone*smoothstep(0.50,0.05,vUv.x)*0.25);

    float botZ=smoothstep(0.45,0.0,vUv.y-cn*0.06);
    color=mix(color,cyanBlue,botZ*0.58);
    color=mix(color,skyBlue,botZ*smoothstep(0.28,0.88,vUv.x)*0.30);
    color=mix(color,cyanBlue,valleyness*smoothstep(0.50,0.15,vUv.y)*0.15);

    float trZ=smoothstep(0.55,0.98,vUv.x)*smoothstep(0.72,0.98,vUv.y);
    color=mix(color,turquoise,trZ*0.55);

    float eL=smoothstep(0.14,0.0,vUv.x)*0.68;
    float eR=smoothstep(0.86,1.0,vUv.x)*0.58;
    float eT=smoothstep(0.86,1.0,vUv.y)*smoothstep(0.55,0.04,vUv.x)*0.52;
    float eTR=smoothstep(0.86,1.0,vUv.y)*smoothstep(0.45,0.92,vUv.x)*0.42;
    float eBL=smoothstep(0.14,0.0,vUv.y)*smoothstep(0.42,0.0,vUv.x)*0.48;
    float eBR=smoothstep(0.12,0.0,vUv.y)*smoothstep(0.48,0.95,vUv.x)*0.32;
    float ePE=(smoothstep(0.18,0.0,vUv.x)+smoothstep(0.82,1.0,vUv.x)+smoothstep(0.82,1.0,vUv.y)+smoothstep(0.18,0.0,vUv.y))*peakness*0.15;
    color=mix(color,peachOrange,clamp(eL+eR+eT+eTR+eBL+eBR+ePE,0.0,0.68));
    color=mix(color,warmOrange,smoothstep(0.88,1.0,vUv.x)*smoothstep(0.25,0.72,vUv.y)*0.38);
    color=mix(color,yellow,smoothstep(0.88,1.0,vUv.y)*smoothstep(0.35,0.08,vUv.x)*0.25);
    color=mix(color,coral,smoothstep(0.25,0.0,vUv.x+cn)*smoothstep(0.22,0.0,vUv.y+cn)*0.32);
    color=mix(color,salmonPink,smoothstep(0.30,0.08,vUv.y)*smoothstep(0.20,0.50,vUv.x)*smoothstep(0.80,0.50,vUv.x)*0.25);

    float s1=sin(vDiag*7.0+uTime*0.022)*0.5+0.5;
    float s2=sin(vDiag*10.5-uTime*0.016+1.3)*0.5+0.5;
    float s3=sin(vDiag*14.0+uTime*0.012+2.8)*0.5+0.5;
    color=mix(color,yellow,s1*peakness*0.10*smoothstep(0.15,0.55,vUv.x));
    color=mix(color,peachOrange,s2*peakness*0.08);
    color=mix(color,cyanBlue,s3*valleyness*0.08);
    color=mix(color,mintGreen,s1*peakness*smoothstep(0.55,0.90,vUv.y)*0.10);

    color=mix(color,cyanBlue,smoothstep(0.0,0.18,nx)*0.13);
    color=mix(color,magenta,smoothstep(0.0,-0.18,nx)*0.11);
    color=mix(color,mix(lavender,skyBlue,vUv.x+cn),fresnel*0.08);

    vec3 l1=normalize(vec3(0.05,0.07,1.0));
    vec3 l2=normalize(vec3(-0.25,0.18,0.95));
    float diff=max(dot(n,l1),0.)*0.16+max(dot(n,l2),0.)*0.05;
    float spec=pow(max(dot(n,normalize(l1+vd)),0.),42.)*0.04+pow(max(dot(n,normalize(l2+vd)),0.),26.)*0.015;

    vec3 fc=color*(0.78+diff)+vec3(1.,0.97,0.98)*spec;
    fc=max(fc,vec3(0.28,0.22,0.26));
    float g=dot(fc,vec3(0.299,0.587,0.114));
    fc=mix(vec3(g),fc,uSaturation);
    vec2 cv=vUv-0.5;
    fc*=1.-dot(cv,cv)*0.025;
    gl_FragColor=vec4(clamp(fc,0.,1.),1.);
  }
`;

class HolographicBackground {
  /**
   * @param {string|HTMLElement} container - CSS selector or DOM element
   * @param {Object} options
   * @param {number} [options.speed=1.0] - Animation speed multiplier
   * @param {number} [options.intensity=1.0] - Fold depth multiplier
   * @param {number} [options.saturation=1.38] - Color saturation (1.0 = neutral)
   * @param {boolean} [options.interactive=false] - Enable drag-to-rotate
   * @param {number} [options.meshDetail=300] - Geometry subdivisions
   */
  constructor(container, options = {}) {
    this.el = typeof container === 'string' 
      ? document.querySelector(container) 
      : container;
    
    if (!this.el) throw new Error('HolographicBackground: container not found');

    this.opts = {
      speed: options.speed ?? 1.0,
      intensity: options.intensity ?? 1.0,
      saturation: options.saturation ?? 1.38,
      interactive: options.interactive ?? false,
      meshDetail: options.meshDetail ?? 300,
    };

    this._running = true;
    this._camAngle = { x: 0, y: 0 };
    this._camDist = 2.8;
    this._dragging = false;
    this._prev = { x: 0, y: 0 };

    this._init();
  }

  _init() {
    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#e0a8b8');

    // Camera
    this.camera = new THREE.PerspectiveCamera(55, this.el.clientWidth / this.el.clientHeight, 0.1, 100);
    this.camera.position.set(0, 0, 2.8);
    this.camera.lookAt(0, 0, 0);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setSize(this.el.clientWidth, this.el.clientHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.domElement.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;z-index:0;';
    
    // Ensure container is positioned
    const pos = getComputedStyle(this.el).position;
    if (pos === 'static') this.el.style.position = 'relative';
    this.el.appendChild(this.renderer.domElement);

    // Material
    this.uniforms = {
      uTime: { value: 0 },
      uIntensity: { value: this.opts.intensity },
      uSaturation: { value: this.opts.saturation },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      side: THREE.DoubleSide,
    });

    const geo = new THREE.PlaneGeometry(6, 6, this.opts.meshDetail, this.opts.meshDetail);
    this.mesh = new THREE.Mesh(geo, mat);
    this.scene.add(this.mesh);

    // Icons overlay
    this._setupIcons();

    // Events
    this._onResize = this._handleResize.bind(this);
    window.addEventListener('resize', this._onResize);

    if (this.opts.interactive) this._setupInteraction();

    // Start
    this.clock = new THREE.Clock();
    this.renderer.autoClear = false;
    this._animate();
  }

  _setupIcons() {
    this.iconScene = new THREE.Scene();
    this.iconCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 10);
    this.iconCam.position.z = 5;

    // Broadcast icon
    const bG = new THREE.Group();
    bG.position.set(0.82, 0.82, 0);
    bG.add(new THREE.Mesh(
      new THREE.CircleGeometry(0.05, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })
    ));
    for (let i = 0; i < 3; i++) {
      const a = new THREE.Mesh(
        new THREE.TorusGeometry(0.012 + i * 0.008, 0.0015, 4, 16, Math.PI * 0.5),
        new THREE.MeshBasicMaterial({ color: 0x555555 })
      );
      a.rotation.z = Math.PI * 0.25;
      a.position.set(0.002, -0.002, 0.01);
      bG.add(a);
    }
    const bd = new THREE.Mesh(
      new THREE.CircleGeometry(0.004, 12),
      new THREE.MeshBasicMaterial({ color: 0x555555 })
    );
    bd.position.z = 0.01;
    bG.add(bd);
    this.iconScene.add(bG);

    // Sparkle icon
    const sG = new THREE.Group();
    sG.position.set(0.88, -0.88, 0);
    const ss = new THREE.Shape();
    const R = 0.028, r = 0.007;
    ss.moveTo(0, R); ss.lineTo(r * .38, r * .38); ss.lineTo(R * .42, 0);
    ss.lineTo(r * .38, -r * .38); ss.lineTo(0, -R);
    ss.lineTo(-r * .38, -r * .38); ss.lineTo(-R * .42, 0);
    ss.lineTo(-r * .38, r * .38); ss.closePath();
    sG.add(new THREE.Mesh(
      new THREE.ShapeGeometry(ss),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
    ));
    this.iconScene.add(sG);
  }

  _setupInteraction() {
    const el = this.renderer.domElement;
    const onDown = (x, y) => { this._dragging = true; this._prev = { x, y }; };
    const onMove = (x, y) => {
      if (!this._dragging) return;
      this._camAngle.x += (x - this._prev.x) * 0.004;
      this._camAngle.y += (y - this._prev.y) * 0.004;
      this._camAngle.y = Math.max(-0.5, Math.min(0.5, this._camAngle.y));
      this._prev = { x, y };
    };
    const onUp = () => { this._dragging = false; };

    el.addEventListener('mousedown', e => onDown(e.clientX, e.clientY));
    el.addEventListener('mousemove', e => onMove(e.clientX, e.clientY));
    el.addEventListener('mouseup', onUp);
    el.addEventListener('mouseleave', onUp);
    el.addEventListener('touchstart', e => onDown(e.touches[0].clientX, e.touches[0].clientY));
    el.addEventListener('touchmove', e => { e.preventDefault(); onMove(e.touches[0].clientX, e.touches[0].clientY); }, { passive: false });
    el.addEventListener('touchend', onUp);
    el.addEventListener('wheel', e => {
      this._camDist += e.deltaY * 0.002;
      this._camDist = Math.max(1.5, Math.min(5, this._camDist));
    });
  }

  _handleResize() {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _animate() {
    if (!this._running) return;
    requestAnimationFrame(() => this._animate());

    this.uniforms.uTime.value = this.clock.getElapsedTime() * this.opts.speed * 0.048;

    if (this.opts.interactive) {
      this.camera.position.set(
        Math.sin(this._camAngle.x) * this._camDist,
        this._camAngle.y * 2,
        Math.cos(this._camAngle.x) * this._camDist
      );
      this.camera.lookAt(0, 0, 0);
    }

    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.clearDepth();
    this.renderer.render(this.iconScene, this.iconCam);
  }

  // ── Public API ──

  /** Update options at runtime */
  setOptions(opts) {
    if (opts.speed !== undefined) this.opts.speed = opts.speed;
    if (opts.intensity !== undefined) {
      this.opts.intensity = opts.intensity;
      this.uniforms.uIntensity.value = opts.intensity;
    }
    if (opts.saturation !== undefined) {
      this.opts.saturation = opts.saturation;
      this.uniforms.uSaturation.value = opts.saturation;
    }
  }

  /** Show/hide the overlay icons */
  showIcons(visible) {
    this.iconScene.visible = visible;
  }

  /** Pause animation */
  pause() { this._running = false; }

  /** Resume animation */
  resume() {
    if (!this._running) {
      this._running = true;
      this._animate();
    }
  }

  /** Clean up everything */
  destroy() {
    this._running = false;
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}

// Export for ES modules, or attach to window for script tags
if (typeof module !== 'undefined' && module.exports) {
  module.exports = HolographicBackground;
} else {
  window.HolographicBackground = HolographicBackground;
}
