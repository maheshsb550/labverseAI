import React, { useEffect, useRef } from "react";
import { Play, RotateCcw, Square, Terminal, Trash2, AlertTriangle } from "lucide-react";
import type { IoTReadings, ParsedCodeConfig, SerialLogEntry } from "../types";

interface CodeSerialPanelProps {
  codeText: string;
  codeConfig: ParsedCodeConfig;
  readings: IoTReadings;
  usbPower: boolean;
  simulationRunning: boolean;
  serialLogs: SerialLogEntry[];
  onCodeChange: (text: string) => void;
  onUpdateParam: (
    param: "sensorPin" | "ledPin" | "threshold" | "hysteresis" | "intervalMs",
    value: number
  ) => void;
  onRun: () => void;
  onStop: () => void;
  onResetCode: () => void;
  onClearSerial: () => void;
}

export const CodeSerialPanel: React.FC<CodeSerialPanelProps> = ({
  codeText,
  codeConfig,
  readings,
  usbPower,
  simulationRunning,
  serialLogs,
  onCodeChange,
  onUpdateParam,
  onRun,
  onStop,
  onResetCode,
  onClearSerial,
}) => {
  const serialEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    serialEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [serialLogs.length]);

  return (
    <div className="iot-panel-stack">
      {/* Simulated Execution Notice */}
      <div className="iot-sim-notice">
        <strong>Simulated ESP32 Execution:</strong> Controlled educational interpreter reads{" "}
        <code>LDR_PIN</code>, <code>LED_PIN</code>, <code>LIGHT_THRESHOLD</code>,{" "}
        <code>HYSTERESIS</code>, and <code>SAMPLE_INTERVAL_MS</code> safely without compiling or
        executing arbitrary C++ code.
      </div>

      {/* Run / Stop / Reset Bar */}
      <div className="iot-code-toolbar">
        <button
          type="button"
          className={`iot-btn iot-btn-primary ${simulationRunning ? "is-running" : ""}`}
          data-guide-id="iot-run"
          onClick={onRun}
          disabled={simulationRunning}
        >
          <Play size={13} />
          <span>Run</span>
        </button>
        <button
          type="button"
          className="iot-btn iot-btn-secondary"
          onClick={onStop}
          disabled={!simulationRunning}
        >
          <Square size={12} />
          <span>Stop</span>
        </button>
        <button
          type="button"
          className="iot-btn iot-btn-secondary"
          onClick={onResetCode}
          title="Reset sketch to default ESP32 smart street light code"
        >
          <RotateCcw size={13} />
          <span>Reset Code</span>
        </button>

        <span className={`iot-exec-badge ${usbPower && simulationRunning ? "is-on" : "is-off"}`}>
          {!usbPower ? "USB OFF" : simulationRunning ? "RUNNING" : "PAUSED"}
        </span>
      </div>

      {/* Quick Editable Parameter Controls */}
      <div className="iot-param-grid">
        <label className="iot-param-field">
          <span>Sensor Pin (ADC1)</span>
          <select
            value={codeConfig.sensorPin}
            onChange={(e) => onUpdateParam("sensorPin", Number(e.target.value))}
          >
            <option value={34}>GPIO 34 (D34)</option>
            <option value={35}>GPIO 35 (D35)</option>
            <option value={32}>GPIO 32 (D32)</option>
            <option value={33}>GPIO 33 (D33)</option>
            <option value={36}>GPIO 36 (VP)</option>
            <option value={39}>GPIO 39 (VN)</option>
          </select>
        </label>

        <label className="iot-param-field">
          <span>LED Pin (Output)</span>
          <select
            value={codeConfig.ledPin}
            onChange={(e) => onUpdateParam("ledPin", Number(e.target.value))}
          >
            <option value={23}>GPIO 23 (D23)</option>
            <option value={22}>GPIO 22 (D22)</option>
            <option value={21}>GPIO 21 (D21)</option>
            <option value={19}>GPIO 19 (D19)</option>
            <option value={18}>GPIO 18 (D18)</option>
            <option value={5}>GPIO 5 (D5)</option>
            <option value={4}>GPIO 4 (D4)</option>
            <option value={2}>GPIO 2 (D2)</option>
          </select>
        </label>

        <label className="iot-param-field">
          <span>Threshold ({codeConfig.threshold})</span>
          <input
            type="range"
            min={400}
            max={3600}
            step={50}
            value={codeConfig.threshold}
            onChange={(e) => onUpdateParam("threshold", Number(e.target.value))}
          />
        </label>

        <label className="iot-param-field">
          <span>Hysteresis ({codeConfig.hysteresis})</span>
          <input
            type="range"
            min={0}
            max={400}
            step={20}
            value={codeConfig.hysteresis}
            onChange={(e) => onUpdateParam("hysteresis", Number(e.target.value))}
          />
        </label>

        <label className="iot-param-field iot-param-wide">
          <span>Sampling Interval (ms)</span>
          <input
            type="number"
            min={200}
            max={5000}
            step={100}
            value={codeConfig.intervalMs}
            onChange={(e) =>
              onUpdateParam("intervalMs", Math.max(200, Math.min(5000, Number(e.target.value) || 500)))
            }
          />
        </label>
      </div>

      {codeConfig.parseWarnings.length > 0 && (
        <div className="iot-parse-warn">
          <AlertTriangle size={13} />
          <div>
            {codeConfig.parseWarnings.map((w, i) => (
              <div key={i}>{w}</div>
            ))}
          </div>
        </div>
      )}

      {/* Arduino-Style Code Editor */}
      <div className="iot-editor-wrap">
        <div className="iot-editor-head">
          <span>smart_street_light.ino</span>
          <span>ESP32 DevKit V1</span>
        </div>
        <textarea
          className="iot-code-textarea"
          value={codeText}
          onChange={(e) => onCodeChange(e.target.value)}
          spellCheck={false}
          aria-label="ESP32 Arduino sketch editor"
        />
      </div>

      {/* Live Status Strip + Serial Monitor */}
      <div className="iot-serial-wrap">
        <div className="iot-serial-head">
          <span>
            <Terminal size={13} /> Serial Monitor (115200 baud)
          </span>
          <div className="iot-serial-live">
            <span>ADC: {readings.adcValue}</span>
            <span className={readings.ledPhysicallyOn ? "is-on" : "is-off"}>
              LED: {readings.ledPhysicallyOn ? "ON" : "OFF"}
            </span>
            <button
              type="button"
              className="iot-icon-mini"
              onClick={onClearSerial}
              title="Clear serial monitor"
              aria-label="Clear serial monitor"
            >
              <Trash2 size={12} />
            </button>
          </div>
        </div>
        <div className="iot-serial-body" role="log" aria-live="polite">
          {serialLogs.length === 0 ? (
            <div className="iot-serial-empty">Serial output cleared. Waiting for next sample…</div>
          ) : (
            serialLogs.map((entry) => (
              <div key={entry.id} className={`iot-serial-line is-${entry.level}`}>
                <span className="iot-serial-ts">[{entry.time}]</span>
                <span>{entry.text}</span>
              </div>
            ))
          )}
          <div ref={serialEndRef} />
        </div>
      </div>
    </div>
  );
};
