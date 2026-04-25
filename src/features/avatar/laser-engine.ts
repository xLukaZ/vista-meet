// Adapted from @superviz/matterport-plugin (BSD-2-Clause)
// Original: github.com/SuperViz/superviz/tree/main/packages/matterport
import type { LaserEvent } from '@/types';

interface LaserNode {
  node: any;
  createdAt: number;
}

const LASER_TTL_MS = 3000;

export class LaserEngine {
  private sdk: any;
  private lasers: Map<string, LaserNode> = new Map();
  private cleanupInterval: ReturnType<typeof setInterval> | null = null;

  constructor(sdk: any) {
    this.sdk = sdk;
    this.cleanupInterval = setInterval(() => this.cleanupExpired(), 1000);
  }

  async showLaser(event: LaserEvent): Promise<void> {
    if (!this.sdk) return;

    // Alten Laser desselben Users entfernen
    this.removeLaser(event.userId);

    try {
      const [node] = await this.sdk.Scene.createNode();

      // Linie zwischen from und to mit Box-Geometrie approximieren
      const dx = event.toPosition.x - event.fromPosition.x;
      const dy = event.toPosition.y - event.fromPosition.y;
      const dz = event.toPosition.z - event.fromPosition.z;
      const length = Math.sqrt(dx * dx + dy * dy + dz * dz);

      const midX = (event.fromPosition.x + event.toPosition.x) / 2;
      const midY = (event.fromPosition.y + event.toPosition.y) / 2;
      const midZ = (event.fromPosition.z + event.toPosition.z) / 2;

      node.addComponent(this.sdk.Scene.Component.BOX, {
        localPosition: { x: midX, y: midY, z: midZ },
        localScale: { x: 0.02, y: 0.02, z: length },
        color: event.color || '#ff3333',
      });

      node.start();

      this.lasers.set(event.userId, { node, createdAt: Date.now() });
    } catch (err) {
      console.warn('Laser render error:', err);
    }
  }

  removeLaser(userId: string): void {
    const laser = this.lasers.get(userId);
    if (laser) {
      laser.node?.stop();
      this.lasers.delete(userId);
    }
  }

  private cleanupExpired(): void {
    const now = Date.now();
    for (const [userId, laser] of this.lasers) {
      if (now - laser.createdAt > LASER_TTL_MS) {
        this.removeLaser(userId);
      }
    }
  }

  destroy(): void {
    if (this.cleanupInterval) clearInterval(this.cleanupInterval);
    for (const [userId] of this.lasers) this.removeLaser(userId);
  }
}
