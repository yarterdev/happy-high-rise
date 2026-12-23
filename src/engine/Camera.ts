/**
 * Placeholder shell for Step 4 vertical touch-drag Camera.
 */
export class Camera {
  private paused = false;

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public isPaused(): boolean {
    return this.paused;
  }
}
