import { MilkdropBase } from '../core/MilkdropBase.js';

const SHARDS = 28;
const TAU = Math.PI * 2;

/** Beats fire spinning polygons out of the center; the zoom stretches them into streaks. */
export default class MilkdropStarburst extends MilkdropBase {
    static preset = {
        decay: 0.925,
        comp: `vec3 comp(vec2 uv, vec2 p) { return texture2D(uMain, uv).rgb + 0.25 * texture2D(uBlur, uv).rgb; }`,
    };

    setup() {
        this.shards = Array.from({ length: SHARDS }, () => ({ mesh: this.addShape({ sides: 3 }), life: 0, vx: 0, vy: 0, spin: 0 }));
        this.ring = this.addWave({ points: 128, width: 1.5 });
        this.shock = this.addWave({ points: 96, width: 3 });
        this.next = 0;
        this.sinceBurst = 1e9;
        this.colorIndex = 0;
    }

    frame({ time, bass, beat, isBeat, vol, dt, speed }) {
        const m = this.motion;
        m.zoom = Math.pow(1.045 + 0.02 * Math.min(bass, 2), speed);
        m.rot = 0.01 * Math.sin(time * 0.4) * speed;

        this.sinceBurst += dt;
        if (isBeat ? this.sinceBurst > 6 : this.sinceBurst > 60) {
            this.sinceBurst = 0;
            const count = isBeat ? 6 + Math.floor(Math.random() * 5) : 3;
            for (let n = 0; n < count; n++) this.launch(vol);
        }

        for (const shard of this.shards) {
            const mesh = shard.mesh;
            if (shard.life <= 0) { mesh.visible = false; continue; }
            shard.life -= 0.014 * dt * speed;
            mesh.visible = true;
            mesh.position.x += shard.vx * dt * speed;
            mesh.position.y += shard.vy * dt * speed;
            mesh.rotation.z += shard.spin * dt;
            mesh.scale.multiplyScalar(Math.pow(1.02, dt));
            mesh.material.opacity = Math.max(0, shard.life);
        }

        for (let i = 0; i < this.ring.count; i++) {
            const t = i / (this.ring.count - 1);
            const r = 0.07 + 0.06 * this.waveAt(t);
            this.ring.set(i, r * Math.cos(t * TAU + time), r * Math.sin(t * TAU + time));
        }
        this.paletteColor(2, this.ring.color);
        this.ring.opacity = 0.15;

        // A shockwave ring that races outward after each beat.
        const radius = 0.1 + 1.4 * (1 - beat);
        for (let i = 0; i < this.shock.count; i++) {
            const a = (i / (this.shock.count - 1)) * TAU;
            this.shock.set(i, radius * Math.cos(a), radius * Math.sin(a));
        }
        this.paletteColor(1, this.shock.color);
        this.shock.opacity = beat > 0.15 ? beat * 0.8 : 0;
    }

    launch(vol) {
        const shard = this.shards[this.next++ % SHARDS];
        const angle = Math.random() * TAU;
        const velocity = 0.008 + 0.012 * Math.random() + 0.01 * vol;
        shard.life = 1;
        shard.vx = Math.cos(angle) * velocity;
        shard.vy = Math.sin(angle) * velocity;
        shard.spin = (Math.random() - 0.5) * 0.3;
        shard.mesh.position.set(0, 0, 0);
        shard.mesh.scale.setScalar(0.06 + 0.08 * Math.random());
        shard.mesh.rotation.z = angle;
        this.paletteColor(this.colorIndex++, shard.mesh.material.color);
    }
}
