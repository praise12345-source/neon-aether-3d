import * as THREE from 'three';

/**
 * Manages spawned 3D obstacles, collectible rings, shield cores, player plasma bolts, and explosion particles.
 */
export class EntityManager {
  constructor(scene) {
    this.scene = scene;
    this.obstacles = [];
    this.rings = [];
    this.bullets = [];
    this.particles = [];
    this.spawnTimer = 0;
    this.ringTimer = 0;

    // Shared geometries & materials for performance
    this.monolithGeo = new THREE.BoxGeometry(2.2, 8.5, 2.2);
    this.monolithMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      emissive: 0xff2a85,
      emissiveIntensity: 0.45,
      metalness: 0.75,
      roughness: 0.25
    });

    this.droneGeo = new THREE.OctahedronGeometry(1.35, 0);
    this.droneMat = new THREE.MeshStandardMaterial({
      color: 0xff2a85,
      emissive: 0xff1e56,
      emissiveIntensity: 0.9,
      metalness: 0.5,
      roughness: 0.2
    });

    this.ringGeo = new THREE.TorusGeometry(2.2, 0.18, 10, 28);
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0x00f3ff });

    this.shieldCoreGeo = new THREE.IcosahedronGeometry(0.9, 0);
    this.shieldCoreMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      wireframe: true
    });

    this.bulletGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.8, 8);
    this.bulletGeo.rotateX(Math.PI / 2);
    this.bulletMat = new THREE.MeshBasicMaterial({ color: 0x00f3ff });

    this.particleGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
  }

  reset() {
    for (const item of [...this.obstacles, ...this.rings, ...this.bullets, ...this.particles]) {
      this.scene.remove(item.mesh);
    }
    this.obstacles = [];
    this.rings = [];
    this.bullets = [];
    this.particles = [];
    this.spawnTimer = 0.4;
    this.ringTimer = 0.8;
  }

  spawnBullet(pos) {
    const mesh = new THREE.Mesh(this.bulletGeo, this.bulletMat);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.bullets.push({ mesh, speed: 125 });
  }

  spawnBurst(pos, colorHex, count = 14) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      mesh.position.copy(pos);
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18
      );
      this.scene.add(mesh);
      this.particles.push({ mesh, vel, life: 0.45 + Math.random() * 0.25, maxLife: 0.7 });
    }
  }

  #spawnWave(sector) {
    const roll = Math.random();
    if (roll < 0.48) {
      // Destructible Crimson Drone
      const mesh = new THREE.Mesh(this.droneGeo, this.droneMat);
      const x = (Math.random() - 0.5) * 20;
      const y = 2.0 + Math.random() * 5.8;
      mesh.position.set(x, y, -135);
      this.scene.add(mesh);
      this.obstacles.push({
        type: 'drone',
        mesh,
        radius: 1.55,
        destructible: true,
        driftPhase: Math.random() * Math.PI * 2,
        driftSpeed: 1.2 + sector * 0.25
      });
    } else {
      // Indestructible Obsidian Monolith
      const mesh = new THREE.Mesh(this.monolithGeo, this.monolithMat);
      const x = (Math.random() - 0.5) * 20;
      mesh.position.set(x, 4.25, -135);
      this.scene.add(mesh);
      this.obstacles.push({
        type: 'monolith',
        mesh,
        radius: 1.5,
        destructible: false
      });
    }
  }

  #spawnRing(needsShield) {
    const isShieldCore = needsShield && Math.random() < 0.22;
    const mesh = new THREE.Mesh(
      isShieldCore ? this.shieldCoreGeo : this.ringGeo,
      isShieldCore ? this.shieldCoreMat : this.ringMat
    );
    const x = (Math.random() - 0.5) * 18;
    const y = 2.2 + Math.random() * 5.2;
    mesh.position.set(x, y, -135);
    this.scene.add(mesh);
    this.rings.push({
      type: isShieldCore ? 'shield' : 'ring',
      mesh,
      radius: isShieldCore ? 1.8 : 2.55
    });
  }

  update(dt, worldSpeed, sector, playerPos, isBoosting, needsShield, callbacks) {
    // Spawn timers scale with sector
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.#spawnWave(sector);
      const baseInterval = Math.max(0.28, 0.78 - (sector - 1) * 0.08);
      this.spawnTimer = baseInterval * (0.8 + Math.random() * 0.4);
    }

    this.ringTimer -= dt;
    if (this.ringTimer <= 0) {
      this.#spawnRing(needsShield);
      this.ringTimer = 1.35 + Math.random() * 0.75;
    }

    // Update bullets & check drone hits
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.mesh.position.z -= b.speed * dt;

      let hit = false;
      for (let j = this.obstacles.length - 1; j >= 0; j--) {
        const obs = this.obstacles[j];
        if (!obs.destructible) continue;
        if (b.mesh.position.distanceTo(obs.mesh.position) < obs.radius + 0.9) {
          this.spawnBurst(obs.mesh.position, 0xff2a85, 16);
          this.scene.remove(obs.mesh);
          this.obstacles.splice(j, 1);
          callbacks.onDroneDestroyed();
          hit = true;
          break;
        }
      }

      if (hit || b.mesh.position.z < -145) {
        this.scene.remove(b.mesh);
        this.bullets.splice(i, 1);
      }
    }

    // Update obstacles & check player collision
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.mesh.position.z += worldSpeed * dt;

      if (obs.type === 'drone') {
        obs.driftPhase += dt * obs.driftSpeed;
        obs.mesh.position.x += Math.sin(obs.driftPhase) * 3.5 * dt;
        obs.mesh.rotation.y += dt * 2.4;
        obs.mesh.rotation.x += dt * 1.3;
      }

      const dx = Math.abs(obs.mesh.position.x - playerPos.x);
      const dz = Math.abs(obs.mesh.position.z - playerPos.z);
      const dy = obs.type === 'monolith' ? 0 : Math.abs(obs.mesh.position.y - playerPos.y);

      const hitX = dx < obs.radius + 0.85;
      const hitZ = dz < 1.6;
      const hitY = obs.type === 'monolith' ? playerPos.y < 8.6 : dy < obs.radius + 0.55;

      if (hitX && hitZ && hitY) {
        if (isBoosting && obs.destructible) {
          this.spawnBurst(obs.mesh.position, 0xffb800, 18);
          this.scene.remove(obs.mesh);
          this.obstacles.splice(i, 1);
          callbacks.onDroneDestroyed();
          continue;
        } else {
          this.spawnBurst(obs.mesh.position, 0xff2a85, 14);
          this.scene.remove(obs.mesh);
          this.obstacles.splice(i, 1);
          callbacks.onPlayerHit();
          continue;
        }
      }

      if (obs.mesh.position.z > 16) {
        this.scene.remove(obs.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    // Update rings & shield cores
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      ring.mesh.position.z += worldSpeed * dt;
      ring.mesh.rotation.z += dt * 1.8;
      if (ring.type === 'shield') {
        ring.mesh.rotation.x += dt * 1.6;
      }

      if (ring.mesh.position.distanceTo(playerPos) < ring.radius + 0.7) {
        const color = ring.type === 'shield' ? 0x10b981 : 0x00f3ff;
        this.spawnBurst(ring.mesh.position, color, 10);
        this.scene.remove(ring.mesh);
        this.rings.splice(i, 1);
        if (ring.type === 'shield') {
          callbacks.onShieldCollected();
        } else {
          callbacks.onRingCollected();
        }
        continue;
      }

      if (ring.mesh.position.z > 16) {
        this.scene.remove(ring.mesh);
        this.rings.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 6;
      p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }
}
