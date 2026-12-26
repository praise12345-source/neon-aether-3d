import * as THREE from 'three';

/**
 * Builds the procedural 3D cyber-glider and manages its smooth flight physics.
 */
export class PlayerShip {
  constructor(scene) {
    this.group = new THREE.Group();
    this.thrusters = [];
    this.shieldMesh = null;
    this.muzzleOffsets = [
      new THREE.Vector3(-1.35, -0.08, -1.2),
      new THREE.Vector3(1.35, -0.08, -1.2)
    ];

    this.bounds = { x: 11.5, minY: 1.4, maxY: 8.5 };
    this.position = new THREE.Vector3(0, 3.2, 0);
    this.velocity = new THREE.Vector2(0, 0);
    this.invulnerableTimer = 0;

    this.#buildMesh();
    this.group.position.copy(this.position);
    scene.add(this.group);
  }

  #buildMesh() {
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x162238,
      metalness: 0.78,
      roughness: 0.22
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x00f3ff,
      emissive: 0x00f3ff,
      emissiveIntensity: 1.6,
      roughness: 0.2
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0x8be9fd,
      emissive: 0x1e3a8a,
      emissiveIntensity: 0.8,
      metalness: 0.9,
      roughness: 0.1
    });

    // Sleek central fuselage
    const fuselageGeo = new THREE.ConeGeometry(0.55, 3.6, 6);
    fuselageGeo.rotateX(-Math.PI / 2);
    const fuselage = new THREE.Mesh(fuselageGeo, hullMat);
    this.group.add(fuselage);

    // Cockpit canopy
    const canopyGeo = new THREE.BoxGeometry(0.48, 0.34, 1.35);
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.set(0, 0.28, -0.15);
    this.group.add(canopy);

    // Swept wings
    const wingGeo = new THREE.BoxGeometry(3.4, 0.09, 1.15);
    const wings = new THREE.Mesh(wingGeo, hullMat);
    wings.position.set(0, -0.04, 0.45);
    this.group.add(wings);

    // Wingtip neon rails
    const railGeo = new THREE.BoxGeometry(0.12, 0.16, 1.45);
    [-1.7, 1.7].forEach((x) => {
      const rail = new THREE.Mesh(railGeo, trimMat);
      rail.position.set(x, -0.02, 0.35);
      this.group.add(rail);
    });

    // Twin rear thruster pods + glowing exhaust cones
    const podGeo = new THREE.CylinderGeometry(0.22, 0.26, 0.95, 10);
    podGeo.rotateX(Math.PI / 2);
    const glowGeo = new THREE.ConeGeometry(0.2, 1.1, 10);
    glowGeo.rotateX(Math.PI / 2);

    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x00f3ff,
      transparent: true,
      opacity: 0.85
    });

    [-0.55, 0.55].forEach((x) => {
      const pod = new THREE.Mesh(podGeo, hullMat);
      pod.position.set(x, -0.05, 1.25);
      this.group.add(pod);

      const flame = new THREE.Mesh(glowGeo, glowMat.clone());
      flame.position.set(x, -0.05, 2.2);
      this.group.add(flame);
      this.thrusters.push(flame);
    });

    // Subtle underglow point light
    this.shipLight = new THREE.PointLight(0x00f3ff, 2.2, 14);
    this.shipLight.position.set(0, 0.4, 1.2);
    this.group.add(this.shipLight);

    // Energy shield bubble (visible during boost or hit recovery)
    const shieldGeo = new THREE.SphereGeometry(2.15, 20, 14);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x00f3ff,
      wireframe: true,
      transparent: true,
      opacity: 0
    });
    this.shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    this.group.add(this.shieldMesh);
  }

  reset() {
    this.position.set(0, 3.2, 0);
    this.velocity.set(0, 0);
    this.invulnerableTimer = 0;
    this.group.position.copy(this.position);
    this.group.rotation.set(0, 0, 0);
    this.group.visible = true;
  }

  update(dt, inputX, inputY, boosting, elapsed) {
    const accel = boosting ? 54 : 42;
    const damping = 7.5;

    this.velocity.x += inputX * accel * dt;
    this.velocity.y += inputY * accel * dt;

    this.velocity.x -= this.velocity.x * damping * dt;
    this.velocity.y -= this.velocity.y * damping * dt;

    this.position.x = THREE.MathUtils.clamp(
      this.position.x + this.velocity.x * dt,
      -this.bounds.x,
      this.bounds.x
    );
    this.position.y = THREE.MathUtils.clamp(
      this.position.y + this.velocity.y * dt,
      this.bounds.minY,
      this.bounds.maxY
    );

    // Smooth banking and pitch
    const targetRoll = -this.velocity.x * 0.048;
    const targetPitch = this.velocity.y * 0.035;
    this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, targetRoll, 1 - Math.exp(-12 * dt));
    this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, targetPitch, 1 - Math.exp(-12 * dt));
    this.group.position.copy(this.position);

    // Thruster flame animation
    const pulse = 0.85 + Math.sin(elapsed * 38) * 0.15;
    const flameScaleZ = (boosting ? 1.85 : 1.0) * pulse;
    const flameColor = boosting ? 0xffb800 : 0x00f3ff;
    for (const flame of this.thrusters) {
      flame.scale.set(boosting ? 1.25 : 1, boosting ? 1.25 : 1, flameScaleZ);
      flame.material.color.setHex(flameColor);
    }
    this.shipLight.color.setHex(flameColor);
    this.shipLight.intensity = boosting ? 4.0 : 2.2;

    // Invulnerability / boost shield bubble
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
      this.group.visible = Math.floor(elapsed * 20) % 2 === 0;
    } else {
      this.group.visible = true;
    }

    const showBubble = boosting || this.invulnerableTimer > 0;
    const targetOpacity = boosting ? 0.28 : this.invulnerableTimer > 0 ? 0.2 : 0;
    this.shieldMesh.material.opacity = THREE.MathUtils.lerp(
      this.shieldMesh.material.opacity,
      targetOpacity,
      1 - Math.exp(-14 * dt)
    );
    if (showBubble) {
      this.shieldMesh.rotation.y += dt * 2.4;
      this.shieldMesh.material.color.setHex(boosting ? 0xffb800 : 0x00f3ff);
    }
  }

  getMuzzleWorldPositions() {
    return this.muzzleOffsets.map((offset) => {
      const world = offset.clone();
      world.applyEuler(this.group.rotation);
      world.add(this.position);
      return world;
    });
  }
}
