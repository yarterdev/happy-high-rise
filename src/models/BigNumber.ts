export interface BigNumberJSON {
  m: number;
  e: number;
}

const STANDARD_SUFFIXES = ["", "K", "M", "B", "T"] as const;

/**
 * Base-10 mantissa/exponent numeric model for scalable idle economy values.
 * Normalized invariant:
 * - Zero is always { mantissa: 0, exponent: 0 }
 * - Non-zero values satisfy 1 <= |mantissa| < 10
 */
export class BigNumber {
  public mantissa: number;
  public exponent: number;

  constructor(mantissa = 0, exponent = 0) {
    this.mantissa = mantissa;
    this.exponent = exponent;
    this.normalize();
  }

  public static zero(): BigNumber {
    return new BigNumber(0, 0);
  }

  public static fromNumber(value: number): BigNumber {
    if (!Number.isFinite(value) || value === 0) {
      return new BigNumber(0, 0);
    }
    const sign = value < 0 ? -1 : 1;
    const abs = Math.abs(value);
    const exp = Math.floor(Math.log10(abs));
    const man = sign * (abs / Math.pow(10, exp));
    return new BigNumber(man, exp);
  }

  public static fromJSON(raw: unknown): BigNumber {
    if (typeof raw === "number") {
      return BigNumber.fromNumber(raw);
    }
    if (
      raw &&
      typeof raw === "object" &&
      "m" in raw &&
      "e" in raw &&
      typeof (raw as BigNumberJSON).m === "number" &&
      typeof (raw as BigNumberJSON).e === "number"
    ) {
      const { m, e } = raw as BigNumberJSON;
      if (!Number.isFinite(m) || !Number.isFinite(e)) {
        return BigNumber.zero();
      }
      return new BigNumber(m, Math.trunc(e));
    }
    return BigNumber.zero();
  }

  /**
   * Floor purchase cost formula.
   * builtFloorCount = count of floors with floorIndex >= 1.
   * floorCost = 1000 * (1.15 ^ builtFloorCount)
   */
  public static floorCost(builtFloorCount: number): BigNumber {
    const n = Math.max(0, Math.floor(builtFloorCount));
    const logVal = 3 + n * Math.log10(1.15);
    const exp = Math.floor(logVal);
    const man = Math.pow(10, logVal - exp);
    return new BigNumber(man, exp);
  }

  /**
   * Construction duration formula (seconds).
   * builtFloorCount = count of floors with floorIndex >= 1.
   * constructionSeconds = min(14400, round(30 * 1.18 ^ builtFloorCount))
   */
  public static constructionSeconds(builtFloorCount: number): number {
    const n = Math.max(0, Math.floor(builtFloorCount));
    return Math.min(14400, Math.round(30 * Math.pow(1.18, n)));
  }

  public static suffixForTier(tier: number): string {
    if (tier <= 0) return "";
    if (tier < STANDARD_SUFFIXES.length) {
      return STANDARD_SUFFIXES[tier];
    }
    // tier 5 (10^15) => "aa", tier 6 (10^18) => "ab", ... zero "B" collision!
    const idx = tier - STANDARD_SUFFIXES.length;
    const first = Math.floor(idx / 26);
    const second = idx % 26;
    if (first >= 26) {
      return `e${tier * 3}`;
    }
    return String.fromCharCode(97 + first) + String.fromCharCode(97 + second);
  }

  public normalize(): this {
    if (!Number.isFinite(this.mantissa) || !Number.isFinite(this.exponent) || this.mantissa === 0) {
      this.mantissa = 0;
      this.exponent = 0;
      return this;
    }

    this.exponent = Math.trunc(this.exponent);
    const sign = this.mantissa < 0 ? -1 : 1;
    let abs = Math.abs(this.mantissa);

    if (abs >= 10) {
      const shift = Math.floor(Math.log10(abs));
      abs /= Math.pow(10, shift);
      this.exponent += shift;
    } else if (abs < 1) {
      const shift = Math.ceil(-Math.log10(abs));
      abs *= Math.pow(10, shift);
      this.exponent -= shift;
    }

    // Correct floating-point boundary drift (e.g. 9.999999999999998 or 0.9999999999999999)
    if (abs >= 10 - 1e-12) {
      abs /= 10;
      this.exponent += 1;
    } else if (abs < 1) {
      abs *= 10;
      this.exponent -= 1;
    }

    this.mantissa = sign * abs;
    return this;
  }

  public clone(): BigNumber {
    return new BigNumber(this.mantissa, this.exponent);
  }

  public add(other: BigNumber): BigNumber {
    if (other.mantissa === 0) return this.clone();
    if (this.mantissa === 0) return other.clone();

    const diff = this.exponent - other.exponent;
    if (diff > 15) return this.clone();
    if (diff < -15) return other.clone();

    if (diff >= 0) {
      return new BigNumber(this.mantissa + other.mantissa * Math.pow(10, -diff), this.exponent);
    }
    return new BigNumber(other.mantissa + this.mantissa * Math.pow(10, diff), other.exponent);
  }

  /**
   * Subtracts `other` from this value, clamped strictly >= 0.
   */
  public subtract(other: BigNumber): BigNumber {
    if (other.mantissa === 0) return this.clone();
    if (this.mantissa === 0) return BigNumber.zero();
    if (this.compare(other) <= 0) return BigNumber.zero();

    const diff = this.exponent - other.exponent;
    if (diff > 15) return this.clone();

    const result = new BigNumber(this.mantissa - other.mantissa * Math.pow(10, -diff), this.exponent);
    return result.mantissa <= 0 ? BigNumber.zero() : result;
  }

  public multiplyFloat(factor: number): BigNumber {
    if (!Number.isFinite(factor) || factor === 0 || this.mantissa === 0) {
      return BigNumber.zero();
    }
    return new BigNumber(this.mantissa * factor, this.exponent);
  }

  public multiplyBig(other: BigNumber): BigNumber {
    if (this.mantissa === 0 || other.mantissa === 0) {
      return BigNumber.zero();
    }
    return new BigNumber(this.mantissa * other.mantissa, this.exponent + other.exponent);
  }

  public compare(other: BigNumber): -1 | 0 | 1 {
    const aZero = this.mantissa === 0;
    const bZero = other.mantissa === 0;
    if (aZero && bZero) return 0;
    if (aZero) return other.mantissa > 0 ? -1 : 1;
    if (bZero) return this.mantissa > 0 ? 1 : -1;

    const aSign = this.mantissa > 0 ? 1 : -1;
    const bSign = other.mantissa > 0 ? 1 : -1;
    if (aSign !== bSign) return aSign > bSign ? 1 : -1;

    if (this.exponent !== other.exponent) {
      const expCmp = this.exponent > other.exponent ? 1 : -1;
      return aSign > 0 ? expCmp : (expCmp === 1 ? -1 : 1);
    }

    const eps = 1e-12;
    if (Math.abs(this.mantissa - other.mantissa) <= eps) return 0;
    return this.mantissa > other.mantissa ? 1 : -1;
  }

  public gte(other: BigNumber): boolean {
    return this.compare(other) >= 0;
  }

  public toNumber(): number {
    if (this.mantissa === 0) return 0;
    if (this.exponent > 308) return this.mantissa > 0 ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
    return this.mantissa * Math.pow(10, this.exponent);
  }

  public toJSON(): BigNumberJSON {
    return { m: this.mantissa, e: this.exponent };
  }

  /**
   * Formats economy values cleanly:
   * - < 1,000: rounded integer with commas (e.g. "0", "42", "999")
   * - 10^3..10^12: K, M, B, T
   * - 10^15+: aa, ab, ac... (zero "B" collision)
   */
  public toFormattedString(): string {
    if (this.mantissa === 0) return "0";
    if (this.mantissa < 0) {
      return `-${new BigNumber(-this.mantissa, this.exponent).toFormattedString()}`;
    }

    if (this.exponent < 3) {
      const n = Math.round(this.toNumber());
      if (n < 1000) {
        return n.toLocaleString("en-US");
      }
      // Rounding pushed 999.6 -> 1000
      return BigNumber.fromNumber(n).toFormattedString();
    }

    let tier = Math.floor(this.exponent / 3);
    const rem = this.exponent - tier * 3;
    let scaled = this.mantissa * Math.pow(10, rem);

    // Handle decimal rounding carry (e.g. 999.999K -> 1.00M)
    let decimals = scaled < 100 ? 2 : 1;
    let rounded = Number(scaled.toFixed(decimals));
    if (rounded >= 1000) {
      tier += 1;
      scaled /= 1000;
      decimals = scaled < 100 ? 2 : 1;
      rounded = Number(scaled.toFixed(decimals));
    }

    const suffix = BigNumber.suffixForTier(tier);
    return `${rounded.toFixed(decimals)}${suffix}`;
  }
}
