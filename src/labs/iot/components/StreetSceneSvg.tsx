import React from "react";
import { Moon, Sun, Sunrise, Sunset } from "lucide-react";
import type { IoTReadings, TimePreset } from "../types";
import { TIME_PRESET_VALUES } from "../data/experimentData";

interface StreetSceneSvgProps {
  lightIntensity: number;
  timePreset: TimePreset;
  readings: IoTReadings;
  onChangeLight: (value: number) => void;
  onSelectPreset: (preset: Exclude<TimePreset, "custom">) => void;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const pa = parseInt(hexA.slice(1), 16);
  const pb = parseInt(hexB.slice(1), 16);
  const r = Math.round(lerp((pa >> 16) & 255, (pb >> 16) & 255, c));
  const g = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, c));
  const b = Math.round(lerp(pa & 255, pb & 255, c));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

function getSkyPalette(intensity: number): {
  top: string;
  mid: string;
  horizon: string;
  groundTint: string;
  buildingFill: string;
  buildingSide: string;
  foliage: string;
  foliageDark: string;
} {
  const p = Math.max(0, Math.min(100, intensity));
  if (p <= 30) {
    // Night (0) -> Golden Evening Dusk (30)
    const t = p / 30;
    return {
      top: lerpHex("#050a18", "#231e47", t),
      mid: lerpHex("#0e1a36", "#6b335c", t),
      horizon: lerpHex("#192a4c", "#e97438", t),
      groundTint: lerpHex("#111827", "#1f2937", t),
      buildingFill: lerpHex("#0f172a", "#1e2438", t),
      buildingSide: lerpHex("#182235", "#2c334c", t),
      foliage: lerpHex("#0c2b22", "#174734", t),
      foliageDark: lerpHex("#071c16", "#0e3123", t),
    };
  }
  if (p <= 65) {
    // Dusk/Dawn (30) -> Morning (65)
    const t = (p - 30) / 35;
    return {
      top: lerpHex("#231e47", "#2563eb", t),
      mid: lerpHex("#6b335c", "#60a5fa", t),
      horizon: lerpHex("#e97438", "#fde68a", t),
      groundTint: lerpHex("#1f2937", "#334155", t),
      buildingFill: lerpHex("#1e2438", "#475569", t),
      buildingSide: lerpHex("#2c334c", "#64748b", t),
      foliage: lerpHex("#174734", "#15803d", t),
      foliageDark: lerpHex("#0e3123", "#166534", t),
    };
  }
  // Morning (65) -> Bright Afternoon (100)
  const t = (p - 65) / 35;
  return {
    top: lerpHex("#2563eb", "#0284c7", t),
    mid: lerpHex("#60a5fa", "#38bdf8", t),
    horizon: lerpHex("#fde68a", "#e0f2fe", t),
    groundTint: lerpHex("#334155", "#475569", t),
    buildingFill: lerpHex("#475569", "#64748b", t),
    buildingSide: lerpHex("#64748b", "#94a3b8", t),
    foliage: lerpHex("#15803d", "#22c55e", t),
    foliageDark: lerpHex("#166534", "#15803d", t),
  };
}

const STAR_COORDS: ReadonlyArray<[number, number, number]> = [
  [36, 22, 1.4],
  [84, 16, 1.1],
  [132, 34, 1.5],
  [184, 18, 1.2],
  [242, 28, 1.6],
  [298, 14, 1.1],
  [356, 30, 1.4],
  [412, 20, 1.3],
  [468, 36, 1.2],
  [66, 48, 1.0],
  [212, 46, 1.2],
  [386, 48, 1.0],
];

export const StreetSceneSvg: React.FC<StreetSceneSvgProps> = ({
  lightIntensity,
  timePreset,
  readings,
  onChangeLight,
  onSelectPreset,
}) => {
  const sky = getSkyPalette(lightIntensity);
  const lampOn = readings.ledPhysicallyOn;

  // Sun rises from horizon around 20% and peaks near 100%
  const sunProgress = Math.max(0, Math.min(1, (lightIntensity - 15) / 85));
  const sunX = 72 + sunProgress * 220;
  const sunY = 128 - Math.sin(sunProgress * Math.PI * 0.72) * 96;
  const sunOpacity = Math.max(0, Math.min(1, (lightIntensity - 16) / 22));

  // Moon rises cleanly when lightIntensity < 44%
  const moonProgress = Math.max(0, Math.min(1, (44 - lightIntensity) / 44));
  const moonX = 438 - moonProgress * 64;
  const moonY = 114 - moonProgress * 76;
  const moonOpacity = Math.max(0, Math.min(1, (42 - lightIntensity) / 22));
  const starsOpacity = Math.max(0, Math.min(0.95, (38 - lightIntensity) / 26));
  const windowGlowOpacity = Math.max(0, Math.min(0.92, (48 - lightIntensity) / 30));

  return (
    <div className="iot-street-card">
      <div className="iot-street-svg-wrap">
        <svg
          viewBox="0 0 520 190"
          className="iot-street-svg"
          role="img"
          aria-label={`Live miniature street environment at ${lightIntensity}% ambient light. Street lamp is ${lampOn ? "ON" : "OFF"}.`}
        >
          <defs>
            <linearGradient id="iot-sky-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={sky.top} />
              <stop offset="56%" stopColor={sky.mid} />
              <stop offset="100%" stopColor={sky.horizon} />
            </linearGradient>

            <radialGradient id="iot-sun-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.95" />
              <stop offset="45%" stopColor="#fbbf24" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </radialGradient>

            <linearGradient id="iot-lamp-cone" x1="50%" y1="0%" x2="50%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.62" />
              <stop offset="55%" stopColor="#fbbf24" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
            </linearGradient>

            <radialGradient id="iot-lamp-pool" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fef08a" stopOpacity="0.55" />
              <stop offset="70%" stopColor="#f59e0b" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Dynamic Sky Backdrop */}
          <rect x="0" y="0" width="520" height="145" fill="url(#iot-sky-grad)" />

          {/* Night Stars */}
          {starsOpacity > 0.02 && (
            <g opacity={starsOpacity}>
              {STAR_COORDS.map(([sx, sy, sr], idx) => (
                <circle key={idx} cx={sx} cy={sy} r={sr} fill="#f8fafc" />
              ))}
            </g>
          )}

          {/* Setting / Rising Sun */}
          {sunOpacity > 0.02 && (
            <g opacity={sunOpacity}>
              <circle cx={sunX} cy={sunY} r="36" fill="url(#iot-sun-halo)" />
              <circle cx={sunX} cy={sunY} r="15" fill="#fef08a" />
            </g>
          )}

          {/* Rising Crescent Moon */}
          {moonOpacity > 0.02 && (
            <g opacity={moonOpacity} transform={`translate(${moonX}, ${moonY})`}>
              <circle cx="0" cy="0" r="14" fill="#f8fafc" />
              <circle cx="6" cy="-4" r="12" fill={sky.top} />
            </g>
          )}

          {/* Distant Horizon Hills */}
          <path
            d="M 0 132 Q 110 108 240 128 T 520 122 L 520 146 L 0 146 Z"
            fill={sky.buildingFill}
            opacity="0.45"
          />

          {/* City Buildings Silhouette */}
          <g>
            {/* Left Building */}
            <rect x="18" y="68" width="66" height="72" rx="2" fill={sky.buildingFill} />
            <rect x="74" y="68" width="10" height="72" fill={sky.buildingSide} opacity="0.5" />
            {/* Mid-Left Apartment */}
            <rect x="92" y="84" width="54" height="56" rx="2" fill={sky.buildingSide} />
            {/* Right Tall Building */}
            <rect x="352" y="54" width="76" height="86" rx="2" fill={sky.buildingFill} />
            <rect x="434" y="76" width="66" height="64" rx="2" fill={sky.buildingSide} />

            {/* Illuminated Building Windows at Dusk/Night */}
            {[
              [28, 78], [44, 78], [60, 78],
              [28, 96], [44, 96], [60, 96],
              [28, 114], [60, 114],
              [102, 94], [122, 94], [102, 112], [122, 112],
              [364, 66], [384, 66], [404, 66],
              [364, 84], [384, 84], [404, 84],
              [364, 102], [404, 102],
              [446, 88], [468, 88], [446, 106], [468, 106],
            ].map(([wx, wy], i) => (
              <rect
                key={i}
                x={wx}
                y={wy}
                width="10"
                height="11"
                rx="1"
                fill={windowGlowOpacity > 0.12 ? "#fde68a" : "#94a3b8"}
                fillOpacity={windowGlowOpacity > 0.12 ? windowGlowOpacity : 0.35}
              />
            ))}
          </g>

          {/* Stylized Trees */}
          {[
            { x: 168, scale: 1 },
            { x: 204, scale: 0.82 },
            { x: 326, scale: 0.94 },
          ].map((tree, idx) => (
            <g key={idx} transform={`translate(${tree.x}, 140) scale(${tree.scale})`}>
              <rect x="-3.5" y="-22" width="7" height="22" fill="#451a03" />
              <circle cx="0" cy="-34" r="18" fill={sky.foliageDark} />
              <circle cx="-8" cy="-28" r="13" fill={sky.foliage} />
              <circle cx="8" cy="-27" r="12" fill={sky.foliage} />
            </g>
          ))}

          {/* Sidewalk & Asphalt Street */}
          <rect x="0" y="138" width="520" height="10" fill="#64748b" />
          <rect x="0" y="148" width="520" height="42" fill={sky.groundTint} />
          {/* Dashed Road Markings */}
          <line
            x1="14"
            y1="169"
            x2="506"
            y2="169"
            stroke="#e2e8f0"
            strokeOpacity="0.65"
            strokeWidth="2.5"
            strokeDasharray="18 14"
          />

          {/* Smart Street Lamp Volumetric Illumination (Driven STRICTLY by Real Circuit!) */}
          {lampOn && (
            <g>
              <polygon points="274,62 198,176 350,176" fill="url(#iot-lamp-cone)" />
              <ellipse cx="274" cy="166" rx="76" ry="15" fill="url(#iot-lamp-pool)" />
            </g>
          )}

          {/* Smart Street Lamp Post */}
          <g>
            {/* Base pedestal */}
            <rect x="242" y="132" width="12" height="10" rx="2" fill="#334155" />
            {/* Vertical pole */}
            <rect x="245.5" y="54" width="5" height="80" fill="#475569" />
            {/* Curved overhang arm */}
            <path
              d="M 248 56 Q 252 46 274 52"
              fill="none"
              stroke="#64748b"
              strokeWidth="4"
              strokeLinecap="round"
            />
            {/* Luminaire Fixture Housing */}
            <path d="M 262 52 L 286 52 L 283 59 L 265 59 Z" fill="#1e293b" />
            {/* LED Lamp Emitter */}
            <ellipse
              cx="274"
              cy="60"
              rx="8.5"
              ry="3.6"
              fill={lampOn ? "#fef08a" : "#475569"}
            />
            {lampOn && (
              <circle cx="274" cy="60" r="14" fill="#fde047" opacity="0.45" />
            )}
          </g>

          {/* Compact Live Telemetry Pill Inside Scene */}
          <g transform="translate(10, 8)">
            <rect x="0" y="0" width="170" height="24" rx="12" fill="#0f172a" fillOpacity="0.78" />
            <circle cx="13" cy="12" r="4.5" fill={lampOn ? "#facc15" : "#64748b"} />
            <text x="24" y="15.5" fontSize="10" fontWeight="700" fill="#f8fafc" fontFamily="monospace">
              LAMP {lampOn ? "ON" : "OFF"} · ADC {readings.adcValue}
            </text>
          </g>
        </svg>
      </div>

      {/* Interactive Day-to-Night Light Slider & Presets */}
      <div className="iot-light-controls" data-guide-id="iot-light-slider">
        <div className="iot-light-slider-row">
          <span className="iot-light-label">
            <Moon size={13} /> Ambient Light
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={lightIntensity}
            onChange={(e) => onChangeLight(Number(e.target.value))}
            className="iot-range-slider"
            aria-label="Ambient sunlight intensity"
          />
          <span className="iot-light-value">
            <Sun size={13} /> {lightIntensity}% ({readings.luxEstimate} lx)
          </span>
        </div>

        <div className="iot-time-presets" role="group" aria-label="Time of day presets">
          {(["morning", "afternoon", "evening", "night"] as const).map((preset) => {
            const Icon =
              preset === "morning"
                ? Sunrise
                : preset === "afternoon"
                ? Sun
                : preset === "evening"
                ? Sunset
                : Moon;
            return (
              <button
                key={preset}
                type="button"
                className={`iot-preset-btn ${timePreset === preset ? "is-active" : ""}`}
                onClick={() => onSelectPreset(preset)}
              >
                <Icon size={12} />
                <span>{TIME_PRESET_VALUES[preset].label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
