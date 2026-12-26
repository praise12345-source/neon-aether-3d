import * as THREE from 'three';

/**
 * Renders the infinite synthwave grid floor, starfield, and scrolling canyon pylons.
 */
export class CyberWorld {
  constructor(scene) {
    this.scene = scene;
    this.pylons = [];
    this.gridZOffset = 0;
    this.gridSpacing = 4;

    this.#buildEnvironment();
    this.#buildPylons();
  }

  #buildEnvironment() {
    this.scene.background = new THREE.Color(0x050510);
    this.scene.fog = new THREE.FogExp2(0x060618, 0.0115);

    // Lighting
    const ambient = new THREE.AmbientLight(0x8ba4d0, 0.75);
    this.scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0x00f3ff, 1.4);
    dirLight.position.set(14, 28, 12);
    this.scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0xff2a85, 0.9);
    rimLight.position.set(-16, 12, -20);
    this.scene.add(rimLight);

    // Distant synthwave sun disc
    const sunGeo = new THREE.CircleGeometry(28, 48);
    const sunMat = new THREE.MeshBasicMaterial({
      color: 0xff2a85,
      fog: false
    });
    this.sun = new THREE.Mesh(sunGeo, sunMat);
    this.sun.position.set(0, 18, -165);
    this.scene.add(this.sun);

    // Dark reflective ground plane
    const groundGeo = new THREE.PlaneGeometry(160, 260);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x060816,
      roughness: 0.7,
      metalness: 0.4
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.05, -90);
    this.scene.add(ground);

    // Scrolling neon grid
    this.grid = new THREE.GridHelper(160, 40, 0x00f3ff, 0x2d1b69);
    this.grid.position.set(0, 0, -60);
    this.scene.add(this.grid);

    // Starfield
    const starCount = 500;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 180;
      positions[i * 3 + 1] = Math.random() * 65 + 4;
      positions[i * 3 + 2] = -Math.random() * 190 + 10;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.45,
      transparent: true,
      opacity: 0.85
    });
    this.stars = new THREE.Points(starGeo, starMat);
    this.scene.add(this.stars);
  }

  #buildPylons() {
    const pylonGeo = new THREE.BoxGeometry(1.6, 18, 1.6);
    const stripGeo = new THREE.BoxGeometry(0.24, 17.5, 0.24);
    const pylonMat = new THREE.MeshStandardMaterial({
      color: 0x0e1326,
      metalness: 0.7,
      roughness: 0.35
    });
    const stripCyan = new THREE.MeshBasicMaterial({ color: 0x00f3ff });
    const stripMagenta = new THREE.MeshBasicMaterial({ color: 0xff2a85 });

    const pairs = 14;
    const stepZ = 14;
    for (let i = 0; i < pairs; i++) {
      const z = -i * stepZ;
      [-15.5, 15.5].forEach((x, sideIdx) => {
        const group = new THREE.Group();
        const body = new THREE.Mesh(pylonGeo, pylonMat);
        const strip = new THREE.Mesh(stripGeo, (i + sideIdx) % 2 === 0 ? stripCyan : stripMagenta);
        strip.position.x = x < 0 ? 0.82 : -0.82;
        group.add(body, strip);
        group.position.set(x, 8.8, z);
        this.scene.add(group);
        this.pylons.push(group);
      });
    }
    this.pylonLoopDepth = pairs * stepZ;
  }

  update(dt, speed, elapsed) {
    // Scroll grid seamlessly
    this.gridZOffset = (this.gridZOffset + speed * dt) % this.gridSpacing;
    this.grid.position.z = -60 + this.gridZOffset;

    // Recycle canyon pylons
    for (const pylon of this.pylons) {
      pylon.position.z += speed * dt;
      if (pylon.position.z > 18) {
        pylon.position.z -= this.pylonLoopDepth;
      }
    }

    // Gentle starfield drift
    const posAttr = this.stars.geometry.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      let z = posAttr.getZ(i) + speed * 0.45 * dt;
      if (z > 15) z = -180;
      posAttr.setZ(i, z);
    }
    posAttr.needsUpdate = true;

    // Subtle sun pulse
    const sunScale = 1 + Math.sin(elapsed * 1.8) * 0.015;
    this.sun.scale.set(sunScale, sunScale, 1);
  }
}
