/**
 * Placeholder shell for Step 4 sprite atlas and 1-bit bitmap font loader.
 * Always resolve public assets via `${import.meta.env.BASE_URL}assets/...`.
 */
export class AssetLoader {
  public static resolveAssetUrl(relativePath: string): string {
    const clean = relativePath.replace(/^\/+/, "");
    return `${import.meta.env.BASE_URL}${clean}`;
  }
}
