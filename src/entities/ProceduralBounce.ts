export interface BounceTransform {
  scaleX: number;
  scaleY: number;
  /** Upward pixel offset (negative moves sprite up in canvas coordinates). */
  hopOffsetY: number;
}

/**
 * Pure procedural walk-bob animation calculator for cozy chibi sprites.
 * - Walking: ~3–4 gentle 1px hops/sec synced to horizontal walk speed, soft squash/stretch
 * - Idle: calm, subtle breathing cycle
 * - Respects `reducedMotion` by flattening hop height and softening amplitude further
 */
export class ProceduralBounce {
  private phase = 0;

  constructor(initialPhase = 0) {
    this.phase = initialPhase;
  }

  public advance(dtSec: number, walking: boolean, walkSpeedPxPerSec = 17): void {
    // One |sin| hop per PI radians -> target ~2.8–3.8 gentle hops/sec synced to walk speed
    const hopsPerSec = Math.max(2.6, Math.min(4.0, walkSpeedPxPerSec / 5.0));
    const speed = walking ? hopsPerSec * Math.PI : 1.9;
    this.phase += dtSec * speed;
    if (this.phase > Math.PI * 200) {
      this.phase %= Math.PI * 2;
    }
  }

  public sample(walking: boolean, reducedMotion = false): BounceTransform {
    if (walking) {
      const absSin = Math.abs(Math.sin(this.phase));
      // Subtle cozy 1px bob and gentle squash/stretch (zero rapid rubber-ball bouncing)
      const amp = reducedMotion ? 0.012 : 0.035;
      const hopMax = reducedMotion ? 0.0 : 1.0;
      const stretch = absSin * 2 - 1; // -1..+1
      const scaleX = 1 - stretch * amp; // ~0.965..1.035
      const scaleY = 1 + stretch * amp; // ~1.035..0.965
      const hopOffsetY = -absSin * hopMax;
      return { scaleX, scaleY, hopOffsetY };
    }

    // Gentle cozy idle breathing that survives integer pixel rounding (visible 1px rise/stretch)
    const wave = (Math.sin(this.phase) + 1) * 0.5; // 0..1
    if (reducedMotion) {
      return {
        scaleX: 1,
        scaleY: 1 + (wave > 0.5 ? 0.03 : 0),
        hopOffsetY: 0,
      };
    }
    const scaleY = 1 + wave * 0.06; // 22px -> 22..23px gently
    const scaleX = 1 - wave * 0.025; // subtle volume conservation
    const hopOffsetY = wave > 0.65 ? -1 : 0; // soft 1px breathing lift
    return {
      scaleX,
      scaleY,
      hopOffsetY,
    };
  }
}
