import type {
  ChemicalCalculationState,
  ConcordanceSummary,
  TitrationCurvePoint,
  TitrationTrial,
} from "../types";

/** Standard laboratory constants at 25 °C */
export const STANDARD_NAOH_MOLARITY = 0.1; // M (mol/L)
export const DEFAULT_HCL_MOLARITY = 0.1; // M (mol/L)
export const DEFAULT_HCL_VOLUME_ML = 20.0; // mL
export const BURETTE_CAPACITY_ML = 50.0; // mL
export const FLASK_CAPACITY_ML = 250.0; // mL
export const PIPETTE_CAPACITY_ML = 20.0; // mL
export const CYLINDER_CAPACITY_ML = 50.0; // mL
export const BEAKER_CAPACITY_ML = 100.0; // mL
export const DROP_VOLUME_ML = 0.05; // 1 standard burette drop = 0.05 mL
export const INDICATOR_DROP_VOLUME_ML = 0.05; // mL per indicator drop
export const KW_25C = 1.0e-14; // Water autoionization constant at 25 °C

/** Phenolphthalein transition constants */
export const PHENOLPHTHALEIN_PK_IN = 9.3;
export const PHENOLPHTHALEIN_MIN_PH = 8.2;
export const PHENOLPHTHALEIN_MAX_PH = 10.0;

/**
 * Flow rates (mL/sec) for stopcock valve positions
 */
export const STOPCOCK_FLOW_RATES_ML_PER_SEC = {
  closed: 0,
  dropwise: 0.12, // ~2.4 drops per second
  slow: 0.65,
  fast: 2.2,
} as const;

/**
 * Round a floating point value to fixed decimal places cleanly.
 */
export function roundTo(value: number, decimals = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Clamp a numeric value inside [min, max].
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Calculate the exact idealized strong acid (HCl) + strong base (NaOH)
 * titration state at 25 °C using charge balance with water autoionization:
 *
 *   HCl + NaOH -> NaCl + H2O   (1:1 stoichiometry)
 *
 *   [H+] - Kw / [H+] = (n_HCl - n_NaOH) / V_total
 *   [H+] = (delta + sqrt(delta^2 + 4 * Kw)) / 2
 */
export function calculateTitrationState(params: {
  acidVolumeMl: number;
  acidMolarity: number;
  baseAddedMl: number;
  baseMolarity: number;
  extraWaterMl?: number;
  indicatorDrops: number;
}): ChemicalCalculationState {
  const acidVolumeMl = Math.max(0, params.acidVolumeMl);
  const acidMolarity = Math.max(0, params.acidMolarity);
  const baseAddedMl = Math.max(0, params.baseAddedMl);
  const baseMolarity = Math.max(0, params.baseMolarity);
  const extraWaterMl = Math.max(0, params.extraWaterMl ?? 0);
  const indicatorDrops = Math.max(0, Math.floor(params.indicatorDrops));

  const indicatorVolumeMl = indicatorDrops * INDICATOR_DROP_VOLUME_ML;
  const totalVolumeMl = acidVolumeMl + baseAddedMl + extraWaterMl + indicatorVolumeMl;

  // Moles = M (mol/L) * V (mL) / 1000
  const initialMolesHCl = (acidMolarity * acidVolumeMl) / 1000;
  const addedMolesNaOH = (baseMolarity * baseAddedMl) / 1000;

  const netAcidMoles = initialMolesHCl - addedMolesNaOH;
  const remainingMolesHCl = Math.max(0, netAcidMoles);
  const excessMolesNaOH = Math.max(0, -netAcidMoles);

  // Equivalence volume: M_acid * V_acid = M_base * V_base
  const equivalenceVolumeMl =
    baseMolarity > 0 && acidVolumeMl > 0
      ? (acidMolarity * acidVolumeMl) / baseMolarity
      : 0;

  const volumeDeltaFromEquivalenceMl = baseAddedMl - equivalenceVolumeMl;
  const hasValidReactants = acidVolumeMl > 0 && acidMolarity > 0;

  // Calculate idealized pH at 25 °C
  let pH = 7.0;
  if (totalVolumeMl > 0) {
    const totalVolumeL = totalVolumeMl / 1000;
    const deltaConc = netAcidMoles / totalVolumeL; // [H+]_net (>0 acid, <0 base)
    // Numerically stable quadratic solution for [H+]
    let hPlus: number;
    if (deltaConc >= 0) {
      hPlus = 0.5 * (deltaConc + Math.sqrt(deltaConc * deltaConc + 4 * KW_25C));
    } else {
      // For basic solutions, compute [OH-] first to prevent catastrophic cancellation
      const excessBaseConc = -deltaConc;
      const ohMinus =
        0.5 * (excessBaseConc + Math.sqrt(excessBaseConc * excessBaseConc + 4 * KW_25C));
      hPlus = KW_25C / ohMinus;
    }
    pH = clamp(-Math.log10(hPlus), 0, 14);
  }

  const atOrPastEquivalence =
    hasValidReactants && baseAddedMl >= equivalenceVolumeMl - 1e-6;

  // Phenolphthalein ionization fraction (pK_In ≈ 9.3, visible onset at pH ~8.2)
  const rawFraction = 1 / (1 + Math.pow(10, PHENOLPHTHALEIN_PK_IN - pH));
  const phenolphthaleinPinkFraction =
    pH < PHENOLPHTHALEIN_MIN_PH ? 0 : clamp(rawFraction, 0, 1);

  // Determine colour phase strictly from chemical state (pH, excess NaOH) AND indicator presence.
  // Distinguishes exact chemical equivalence (pH 7.00, still colourless) from indicator endpoint (pH >= 8.2).
  let colourPhase: ChemicalCalculationState["colourPhase"] = "colourless";
  let pinkOpacity = 0;

  if (indicatorDrops > 0 && pH >= PHENOLPHTHALEIN_MIN_PH) {
    // Indicator dye concentration multiplier (2-3 drops is optimal; >5 drops deepens hue)
    const dyeFactor = clamp(0.65 + indicatorDrops * 0.14, 0.75, 1.35);

    // Note: For 0.1 M strong acid + 0.1 M strong base, a single 0.05 mL drop past 20.00 mL
    // yields pH ≈ 10.10 and excess = 0.05 mL. Within 0.01–0.18 mL excess (1–3 drops past eq),
    // the flask displays a realistic faint persistent pink endpoint. Larger excess deepens to
    // medium and then dark magenta pink.
    const excessOhConc =
      totalVolumeMl > 0 ? excessMolesNaOH / (totalVolumeMl / 1000) : 0;

    if (
      pH < 10.35 &&
      (!hasValidReactants || volumeDeltaFromEquivalenceMl <= 0.18)
    ) {
      colourPhase = "faint-pink";
      const transitionScale = clamp((pH - PHENOLPHTHALEIN_MIN_PH) / 2.15, 0.25, 1);
      pinkOpacity = clamp((0.14 + 0.14 * transitionScale) * dyeFactor, 0.14, 0.34);
    } else if (
      pH < 10.85 &&
      (!hasValidReactants || volumeDeltaFromEquivalenceMl <= 0.45)
    ) {
      colourPhase = "medium-pink";
      pinkOpacity = clamp(0.42 * dyeFactor, 0.36, 0.56);
    } else {
      colourPhase = "dark-pink";
      const deepBoost = clamp(Math.log10(Math.max(excessOhConc, 1e-4) / 1e-4) * 0.2, 0, 0.35);
      pinkOpacity = clamp((0.6 + deepBoost) * dyeFactor, 0.58, 0.88);
    }
  }

  const isEndpointReached =
    hasValidReactants && indicatorDrops > 0 && pH >= PHENOLPHTHALEIN_MIN_PH;

  const isOvershot =
    hasValidReactants &&
    volumeDeltaFromEquivalenceMl > 0.25 &&
    pH >= 10.5;

  return {
    initialMolesHCl,
    addedMolesNaOH,
    remainingMolesHCl,
    excessMolesNaOH,
    totalVolumeMl: roundTo(totalVolumeMl, 3),
    pH: roundTo(pH, 2),
    equivalenceVolumeMl: roundTo(equivalenceVolumeMl, 2),
    volumeDeltaFromEquivalenceMl: roundTo(volumeDeltaFromEquivalenceMl, 3),
    atOrPastEquivalence,
    phenolphthaleinPinkFraction: roundTo(phenolphthaleinPinkFraction, 4),
    colourPhase,
    pinkOpacity: roundTo(pinkOpacity, 3),
    isEndpointReached,
    isOvershot,
    hasValidReactants,
  };
}

/**
 * Compute unknown acid concentration using M1 * V1 = M2 * V2
 * M_acid = (M_base * V_base) / V_acid
 */
export function calculateAcidConcentration(
  baseMolarity: number,
  baseVolumeMl: number,
  acidVolumeMl: number
): number {
  if (acidVolumeMl <= 0 || baseMolarity <= 0 || baseVolumeMl < 0) return 0;
  return roundTo((baseMolarity * baseVolumeMl) / acidVolumeMl, 4);
}

/**
 * Calculate percentage error between measured/calculated value and true value.
 */
export function calculatePercentageError(
  calculatedValue: number,
  trueValue: number
): number {
  if (trueValue <= 0) return 0;
  return roundTo((Math.abs(calculatedValue - trueValue) / trueValue) * 100, 2);
}

/**
 * Generate a high-resolution theoretical titration curve (with dense sampling around
 * the equivalence point so the vertical pH inflection is crisp and accurate).
 */
export function generateTheoreticalTitrationCurve(params: {
  acidVolumeMl: number;
  acidMolarity: number;
  baseMolarity: number;
  maxVolumeMl?: number;
  extraWaterMl?: number;
}): TitrationCurvePoint[] {
  const maxV = params.maxVolumeMl ?? 40;
  const eqV =
    params.baseMolarity > 0
      ? (params.acidMolarity * params.acidVolumeMl) / params.baseMolarity
      : 20;

  const volumeSet = new Set<number>();
  // Coarse sampling across full range
  for (let v = 0; v <= maxV; v += 1.0) {
    volumeSet.add(roundTo(v, 3));
  }
  // Medium sampling within ±4 mL of equivalence
  for (let dv = -4; dv <= 4; dv += 0.25) {
    const v = eqV + dv;
    if (v >= 0 && v <= maxV) volumeSet.add(roundTo(v, 3));
  }
  // Fine sampling within ±0.5 mL of equivalence (captures pH 3.9 -> 7.0 -> 10.1 inflection)
  for (let dv = -0.5; dv <= 0.5; dv += 0.05) {
    const v = eqV + dv;
    if (v >= 0 && v <= maxV) volumeSet.add(roundTo(v, 3));
  }
  // Ultra-fine sampling right around equivalence
  for (const dv of [-0.02, -0.01, -0.002, 0, 0.002, 0.01, 0.02]) {
    const v = eqV + dv;
    if (v >= 0 && v <= maxV) volumeSet.add(roundTo(v, 4));
  }

  const sortedVolumes = Array.from(volumeSet).sort((a, b) => a - b);

  return sortedVolumes.map((v) => {
    const state = calculateTitrationState({
      acidVolumeMl: params.acidVolumeMl,
      acidMolarity: params.acidMolarity,
      baseAddedMl: v,
      baseMolarity: params.baseMolarity,
      extraWaterMl: params.extraWaterMl ?? 0,
      indicatorDrops: 2,
    });
    return {
      volumeMl: v,
      pH: state.pH,
    };
  });
}

/**
 * Analyze recorded trials for concordant readings within a configurable tolerance (mL).
 * Finds the largest cluster of trials whose pairwise spread is <= toleranceMl.
 */
export function analyzeConcordantReadings(
  trials: TitrationTrial[],
  toleranceMl = 0.1
): ConcordanceSummary {
  if (trials.length < 2) {
    return {
      concordantTrialNumbers: [],
      meanVolumeMl: null,
      meanConcentrationM: null,
      toleranceMl,
      hasConcordantPair: false,
    };
  }

  const sorted = [...trials].sort((a, b) => a.volumeConsumedMl - b.volumeConsumedMl);
  let bestCluster: TitrationTrial[] = [];

  for (let i = 0; i < sorted.length; i++) {
    const cluster: TitrationTrial[] = [sorted[i]];
    for (let j = i + 1; j < sorted.length; j++) {
      if (sorted[j].volumeConsumedMl - sorted[i].volumeConsumedMl <= toleranceMl + 1e-6) {
        cluster.push(sorted[j]);
      } else {
        break;
      }
    }
    if (cluster.length > bestCluster.length) {
      bestCluster = cluster;
    } else if (cluster.length === bestCluster.length && cluster.length >= 2) {
      // Tie-breaker: prefer tighter spread
      const currSpread =
        cluster[cluster.length - 1].volumeConsumedMl - cluster[0].volumeConsumedMl;
      const bestSpread =
        bestCluster[bestCluster.length - 1].volumeConsumedMl -
        bestCluster[0].volumeConsumedMl;
      if (currSpread < bestSpread) {
        bestCluster = cluster;
      }
    }
  }

  if (bestCluster.length < 2) {
    return {
      concordantTrialNumbers: [],
      meanVolumeMl: null,
      meanConcentrationM: null,
      toleranceMl,
      hasConcordantPair: false,
    };
  }

  const meanVol =
    bestCluster.reduce((acc, t) => acc + t.volumeConsumedMl, 0) / bestCluster.length;
  const meanAcidVol =
    bestCluster.reduce((acc, t) => acc + t.acidVolumeMl, 0) / bestCluster.length;
  const meanBaseM =
    bestCluster.reduce((acc, t) => acc + t.naohMolarity, 0) / bestCluster.length;

  return {
    concordantTrialNumbers: bestCluster
      .map((t) => t.trialNumber)
      .sort((a, b) => a - b),
    meanVolumeMl: roundTo(meanVol, 2),
    meanConcentrationM: calculateAcidConcentration(meanBaseM, meanVol, meanAcidVol),
    toleranceMl,
    hasConcordantPair: true,
  };
}

/**
 * Conserve liquid volume during a transfer between containers without allowing
 * negative source volume or destination overflow.
 */
export function computeConservedTransfer(
  sourceVolumeMl: number,
  destVolumeMl: number,
  destCapacityMl: number,
  requestedMl: number
): { transferredMl: number; nextSourceMl: number; nextDestMl: number } {
  const safeSource = Math.max(0, sourceVolumeMl);
  const safeDest = Math.max(0, destVolumeMl);
  const availableSpace = Math.max(0, destCapacityMl - safeDest);
  const transferredMl = roundTo(
    Math.min(Math.max(0, requestedMl), safeSource, availableSpace),
    3
  );
  return {
    transferredMl,
    nextSourceMl: roundTo(Math.max(0, safeSource - transferredMl), 3),
    nextDestMl: roundTo(Math.min(destCapacityMl, safeDest + transferredMl), 3),
  };
}

/**
 * Convert flask colour phase & opacity + temporary mixing plume into CSS rgba strings.
 */
export function getFlaskLiquidColors(
  calc: ChemicalCalculationState,
  localPinkPlume: number // 0..1 temporary pink streak intensity before swirling
): {
  bodyFill: string;
  surfaceFill: string;
  plumeFill: string;
  label: string;
} {
  const effectivePink = clamp(calc.pinkOpacity, 0, 0.9);
  const plumeAlpha = clamp(localPinkPlume * 0.55, 0, 0.65);

  if (effectivePink <= 0.01) {
    return {
      bodyFill: "rgba(219, 234, 254, 0.32)",
      surfaceFill: "rgba(239, 246, 255, 0.55)",
      plumeFill: `rgba(236, 72, 153, ${plumeAlpha.toFixed(3)})`,
      label: localPinkPlume > 0.12 ? "Colourless (temporary pink streak — swirl!)" : "Colourless",
    };
  }

  if (calc.colourPhase === "faint-pink") {
    return {
      bodyFill: `rgba(244, 114, 182, ${effectivePink.toFixed(3)})`,
      surfaceFill: `rgba(249, 168, 212, ${clamp(effectivePink + 0.12, 0, 0.65).toFixed(3)})`,
      plumeFill: `rgba(236, 72, 153, ${clamp(plumeAlpha * 0.6, 0, 0.5).toFixed(3)})`,
      label: "Faint persistent pink (Endpoint!)",
    };
  }

  if (calc.colourPhase === "medium-pink") {
    return {
      bodyFill: `rgba(236, 72, 153, ${effectivePink.toFixed(3)})`,
      surfaceFill: `rgba(244, 114, 182, ${clamp(effectivePink + 0.1, 0, 0.78).toFixed(3)})`,
      plumeFill: `rgba(219, 39, 119, ${clamp(plumeAlpha * 0.5, 0, 0.45).toFixed(3)})`,
      label: "Light-medium pink (Slightly past endpoint)",
    };
  }

  return {
    bodyFill: `rgba(219, 39, 119, ${effectivePink.toFixed(3)})`,
    surfaceFill: `rgba(236, 72, 153, ${clamp(effectivePink + 0.08, 0, 0.92).toFixed(3)})`,
    plumeFill: `rgba(190, 24, 93, ${clamp(plumeAlpha * 0.4, 0, 0.4).toFixed(3)})`,
    label: "Deep magenta pink (Excess NaOH — Overshot!)",
  };
}
