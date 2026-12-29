import React from "react";
import { Activity, CloudOff, Lightbulb, Radio, Sliders, Sun, Zap } from "lucide-react";
import type { IoTReadings, TelemetrySample } from "../types";

interface IoTDashboardPanelProps {
  usbPower: boolean;
  simulationRunning: boolean;
  readings: IoTReadings;
  telemetryHistory: TelemetrySample[];
}

export const IoTDashboardPanel: React.FC<IoTDashboardPanelProps> = ({
  usbPower,
  simulationRunning,
  readings,
  telemetryHistory,
}) => {
  const connected = usbPower && simulationRunning;

  // Build SVG live ADC chart
  const chartW = 340;
  const chartH = 128;
  const padL = 36;
  const padR = 10;
  const padT = 12;
  const padB = 22;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const yForAdc = (adc: number) =>
    padT + plotH - (Math.max(0, Math.min(4095, adc)) / 4095) * plotH;

  const points = telemetryHistory.map((sample, idx) => {
    const x =
      telemetryHistory.length <= 1
        ? padL + plotW
        : padL + (idx / (telemetryHistory.length - 1)) * plotW;
    return { x, y: yForAdc(sample.adc), sample };
  });

  const polylineStr = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const thresholdY = yForAdc(readings.threshold);

  return (
    <div className="iot-panel-stack">
      {/* Clear Simulation vs Physical Cloud Telemetry Notice */}
      <div className="iot-telemetry-disclaimer">
        <CloudOff size={14} />
        <span>
          <strong>Simulated IoT Telemetry:</strong> Remote monitoring view generated locally from
          the virtual circuit engine (not linked to external cloud hardware).
        </span>
      </div>

      {/* Simulated Device Connection Header */}
      <div className="iot-device-bar">
        <div className="iot-device-id">
          <Radio size={14} className={connected ? "iot-text-teal" : "iot-text-muted"} />
          <div>
            <div className="iot-device-name">ESP32-STREET-01</div>
            <div className="iot-device-meta">Simulated Telemetry · Node #01 (GPIO34 / GPIO23)</div>
          </div>
        </div>
        <span className={`iot-conn-pill ${connected ? "is-online" : "is-offline"}`}>
          <span className="iot-conn-dot" />
          {connected ? "Simulated Online" : "Offline"}
        </span>
      </div>

      {/* KPI Metrics Grid */}
      <div className="iot-kpi-grid">
        <div className="iot-kpi-card">
          <div className="iot-kpi-label">
            <Sun size={12} /> Light Intensity
          </div>
          <div className="iot-kpi-value">{readings.lightIntensity}%</div>
          <div className="iot-kpi-sub">~{readings.luxEstimate} lux</div>
        </div>

        <div className="iot-kpi-card">
          <div className="iot-kpi-label">
            <Activity size={12} /> 12-Bit ADC
          </div>
          <div className="iot-kpi-value">{readings.adcValue}</div>
          <div className="iot-kpi-sub">of 4095 max</div>
        </div>

        <div className="iot-kpi-card">
          <div className="iot-kpi-label">
            <Zap size={12} /> Sensor Voltage
          </div>
          <div className="iot-kpi-value">{readings.voutVolts.toFixed(2)} V</div>
          <div className="iot-kpi-sub">R_LDR {(readings.ldrResistanceOhm / 1000).toFixed(2)} kΩ</div>
        </div>

        <div className="iot-kpi-card">
          <div className="iot-kpi-label">
            <Sliders size={12} /> Threshold
          </div>
          <div className="iot-kpi-value">{readings.threshold}</div>
          <div className="iot-kpi-sub">Hysteresis ±{Math.floor(readings.hysteresis / 2)}</div>
        </div>
      </div>

      {/* Prominent Street Light Actuator Card */}
      <div className={`iot-lamp-status-card ${readings.ledPhysicallyOn ? "is-lit" : ""}`}>
        <div className="iot-lamp-icon">
          <Lightbulb size={20} />
        </div>
        <div className="iot-lamp-copy">
          <div className="iot-lamp-title">
            Street Light Actuator: <strong>{readings.ledPhysicallyOn ? "ON" : "OFF"}</strong>
          </div>
          <div className="iot-lamp-sub">
            {!connected
              ? "Device offline — power ON and run simulation."
              : !readings.sensorValid || !readings.ledCircuitValid
              ? "Hardware fault detected — check circuit connections."
              : readings.ledPhysicallyOn
              ? `ADC (${readings.adcValue}) < Threshold (${readings.threshold}) → Night Mode Active`
              : `ADC (${readings.adcValue}) ≥ Threshold (${readings.threshold}) → Daylight Saving OFF`}
          </div>
        </div>
        <span className={`iot-lamp-pill ${readings.ledPhysicallyOn ? "is-on" : "is-off"}`}>
          {readings.ledPhysicallyOn ? "ON" : "OFF"}
        </span>
      </div>

      {/* Live ADC Reading Graph */}
      <div className="iot-chart-card">
        <div className="iot-chart-header">
          <span>Live ADC Reading History (0–4095)</span>
          <span className="iot-chart-legend">
            <span className="iot-leg-blue">ADC</span>
            <span className="iot-leg-amber">Threshold</span>
          </span>
        </div>

        <svg viewBox={`0 0 ${chartW} ${chartH}`} className="iot-chart-svg" role="img" aria-label="Live ADC telemetry graph">
          {/* Y-Axis gridlines */}
          {[0, 2048, 4095].map((tick) => {
            const y = yForAdc(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={chartW - padR}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                />
                <text x={padL - 4} y={y + 3} fontSize="8.5" fill="#64748b" textAnchor="end" fontFamily="monospace">
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Threshold reference line */}
          <line
            x1={padL}
            y1={thresholdY}
            x2={chartW - padR}
            y2={thresholdY}
            stroke="#f59e0b"
            strokeWidth="1.4"
            strokeDasharray="4 3"
          />

          {/* Live ADC curve */}
          {points.length > 1 && (
            <polyline
              fill="none"
              stroke="#2563eb"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={polylineStr}
            />
          )}

          {/* Latest sample dot */}
          {points.length > 0 && (() => {
            const last = points[points.length - 1];
            return (
              <circle
                cx={last.x}
                cy={last.y}
                r="3.8"
                fill={last.sample.ledOn ? "#f59e0b" : "#2563eb"}
                stroke="#ffffff"
                strokeWidth="1.4"
              />
            );
          })()}

          {points.length === 0 && (
            <text
              x={chartW / 2}
              y={chartH / 2}
              fontSize="10"
              fill="#64748b"
              textAnchor="middle"
            >
              Streaming simulated telemetry…
            </text>
          )}
        </svg>
      </div>
    </div>
  );
};
