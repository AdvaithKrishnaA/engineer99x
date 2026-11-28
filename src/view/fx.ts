import * as THREE from 'three'
import { mat } from './kit'

interface Bit {
  mesh: THREE.Mesh
  vel: THREE.Vector3
  spin: THREE.Vector3
  size: THREE.Vector3
  life: number
  ttl: number
  gravity: number
  /** Set on a dust puff: a soft ball that swells and fades instead of a tumbling cube. */
  puff?: THREE.MeshBasicMaterial
}

/** Short-lived bits: cubes for squash bursts and splinters, soft puffs for dust. */
export class Bits {
  private pool: Bit[] = []
  private geo = new THREE.BoxGeometry(1, 1, 1)
  private round = new THREE.SphereGeometry(0.5, 14, 10)

  constructor(private scene: THREE.Scene) {}

  add(pos: THREE.Vector3, vel: THREE.Vector3, color: number, size: THREE.Vector3, ttl: number, gravity = 22): void {
    const mesh = new THREE.Mesh(this.geo, mat(color))
    mesh.position.copy(pos)
    mesh.scale.copy(size)
    mesh.castShadow = gravity > 5
    this.scene.add(mesh)
    this.pool.push({ mesh, vel: vel.clone(), spin: new THREE.Vector3(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4), size: size.clone(), life: 0, ttl, gravity })
  }

  burst(pos: THREE.Vector3, color: number, count: number, power = 5): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const s = 0.09 + Math.random() * 0.14
      this.add(pos, new THREE.Vector3(Math.cos(a) * (1 + Math.random() * power * 0.6), 2 + Math.random() * power, Math.sin(a) * (1 + Math.random() * power * 0.6) + 2), color, new THREE.Vector3(s, s, s), 0.6 + Math.random() * 0.5)
    }
  }

  /** Dust kicked up off the floor: a few soft puffs that roll outwards, swell and fade. */
  dust(pos: THREE.Vector3, count: number, spread = 0.3): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const s = 0.16 + Math.random() * 0.16
      const puff = new THREE.MeshBasicMaterial({ color: 0xd6d2c6, transparent: true, opacity: 0.6, depthWrite: false })
      const mesh = new THREE.Mesh(this.round, puff)
      mesh.position.copy(pos).add(new THREE.Vector3(Math.cos(a) * spread * 0.4, s * 0.3, Math.sin(a) * spread * 0.4))
      mesh.scale.setScalar(s * 0.4)
      this.scene.add(mesh)
      this.pool.push({
        mesh,
        // Outwards along the floor, barely up, and left behind as the team runs on.
        vel: new THREE.Vector3(Math.cos(a) * (0.7 + Math.random() * 0.7), 0.15 + Math.random() * 0.3, Math.sin(a) * 0.5 + 2.4),
        spin: new THREE.Vector3(),
        size: new THREE.Vector3(s, s * 0.75, s),
        life: 0,
        ttl: 0.34 + Math.random() * 0.22,
        gravity: 0,
        puff,
      })
    }
  }

  update(dt: number): void {
    for (let i = this.pool.length - 1; i >= 0; i--) {
      const b = this.pool[i]
      b.life += dt
      if (b.puff) {
        const k = Math.min(1, b.life / b.ttl)
        b.mesh.position.addScaledVector(b.vel, dt)
        // Lose the sideways push quickly, like dust in still air.
        b.vel.x *= Math.exp(-5 * dt)
        b.vel.y *= Math.exp(-3 * dt)
        b.mesh.scale.copy(b.size).multiplyScalar(0.4 + 1.1 * (1 - (1 - k) * (1 - k)))
        b.puff.opacity = 0.6 * (1 - k) * (1 - k)
        if (b.life > b.ttl) {
          this.scene.remove(b.mesh)
          b.puff.dispose()
          this.pool.splice(i, 1)
        }
        continue
      }
      b.vel.y -= b.gravity * dt
      b.mesh.position.addScaledVector(b.vel, dt)
      b.mesh.rotation.x += b.spin.x * dt
      b.mesh.rotation.y += b.spin.y * dt
      b.mesh.rotation.z += b.spin.z * dt
      if (b.gravity > 0 && b.mesh.position.y < b.size.y / 2) {
        b.mesh.position.y = b.size.y / 2
        b.vel.y *= -0.35
        b.vel.x *= 0.7
        b.spin.multiplyScalar(0.6)
      }
      // Shrink away over the last third rather than vanishing.
      const k = b.life / b.ttl
      b.mesh.scale.copy(b.size).multiplyScalar(k > 0.66 ? Math.max(0.01, (1 - k) * 3) : 1)
      if (b.life > b.ttl) {
        this.scene.remove(b.mesh)
        this.pool.splice(i, 1)
      }
    }
  }

  clear(): void {
    for (const b of this.pool) {
      this.scene.remove(b.mesh)
      b.puff?.dispose()
    }
    this.pool.length = 0
  }
}
