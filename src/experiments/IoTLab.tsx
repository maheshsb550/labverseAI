import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Wifi,
  Thermometer,
  Sun,
  Droplet,
  Power,
  Terminal,
  RotateCcw,
  Radio,
} from "lucide-react";

interface IoTLabProps {
  onBackHome: () => void;
}

interface TelemetryPacket {
  id: number;
  time: string;
  temp: number;
  lux: number;
  moisture: number;
  fanOn: boolean;
  lampOn: boolean;
  pumpOn: boolean;
}

export function IoTLab({ onBackHome }: IoTLabProps) {
  const [temperature, setTemperature] = useState(29);
  const [ambientLux, setAmbientLux] = useState(420);
  const [soilMoisture, setSoilMoisture] = useState(55);

  const [tempThreshold, setTempThreshold] = useState(30);
  const [luxThreshold, setLuxThreshold] = useState(300);
  const [moistureThreshold, setMoistureThreshold] = useState(40);

  const [autoMode, setAutoMode] = useState(true);
  const [manualFan, setManualFan] = useState(false);
  const [manualLamp, setManualLamp] = useState(false);
  const [manualPump, setManualPump] = useState(false);

  const [packets, setPackets] = useState<TelemetryPacket[]>([]);

  const fanOn = autoMode ? temperature >= tempThreshold : manualFan;
  const lampOn = autoMode ? ambientLux <= luxThreshold : manualLamp;
  const pumpOn = autoMode ? soilMoisture <= moistureThreshold : manualPump;

  useEffect(() => {
    const pushPacket = () => {
      const now = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setPackets((prev) => [
        {
          id: Date.now() + Math.random(),
          time: now,
          temp: temperature,
          lux: ambientLux,
          moisture: soilMoisture,
          fanOn,
          lampOn,
          pumpOn,
        },
        ...prev.slice(0, 7),
      ]);
    };
    pushPacket();
    const timer = window.setInterval(pushPacket, 2500);
    return () => window.clearInterval(timer);
  }, [temperature, ambientLux, soilMoisture, fanOn, lampOn, pumpOn]);

  const resetLab = () => {
    setTemperature(29);
    setAmbientLux(420);
    setSoilMoisture(55);
    setTempThreshold(30);
    setLuxThreshold(300);
    setMoistureThreshold(40);
    setAutoMode(true);
  };

  return (
    <div className="mini-lab-shell theme-iot">
      <header className="mini-lab-topbar">
        <div className="mini-lab-top-left">
          <button type="button" className="home-back-btn" onClick={onBackHome}>
            <ArrowLeft size={16} />
            <span>All Subjects</span>
          </button>
          <div className="mini-lab-divider" />
          <div className="mini-lab-brand">
            <div className="mini-lab-icon">
              <Wifi size={17} />
            </div>
            <div>
              <div className="mini-lab-title">IoT — Smart Sensor &amp; Actuator Node</div>
              <div className="mini-lab-sub">IOT-204 • Virtual ESP32 • MQTT Telemetry &amp; Relay Control</div>
            </div>
          </div>
        </div>

        <div className="mini-lab-top-right">
          <div className="mini-status-pill is-success">
            <Radio size={14} /> MQTT Connected • 2.5s Telemetry
          </div>
          <button type="button" className="mini-btn-ghost" onClick={resetLab}>
            <RotateCcw size={15} />
            <span>Reset</span>
          </button>
        </div>
      </header>

      <main className="mini-lab-grid">
        {/* Virtual ESP32 Node & Actuator Dashboard */}
        <section className="mini-lab-stage">
          <div className="iot-board-grid">
            <div className="iot-node-card">
              <div className="iot-node-header">
                <span className="iot-chip-badge">ESP32-WROOM-32</span>
                <span className="iot-live-dot">ONLINE</span>
              </div>

              <div className="iot-sensors-row">
                <div className="iot-sensor-tile">
                  <div className="iot-tile-top">
                    <Thermometer size={16} />
                    <span>DHT22 Temp</span>
                  </div>
                  <div className="iot-tile-val">{temperature}°C</div>
                  <div className="iot-tile-pin">GPIO 4 • Trigger ≥ {tempThreshold}°C</div>
                </div>

                <div className="iot-sensor-tile">
                  <div className="iot-tile-top">
                    <Sun size={16} />
                    <span>LDR Light</span>
                  </div>
                  <div className="iot-tile-val">{ambientLux} lx</div>
                  <div className="iot-tile-pin">ADC 34 • Trigger ≤ {luxThreshold} lx</div>
                </div>

                <div className="iot-sensor-tile">
                  <div className="iot-tile-top">
                    <Droplet size={16} />
                    <span>Soil Moisture</span>
                  </div>
                  <div className="iot-tile-val">{soilMoisture}%</div>
                  <div className="iot-tile-pin">ADC 35 • Trigger ≤ {moistureThreshold}%</div>
                </div>
              </div>

              <div className="iot-actuators-row">
                <button
                  type="button"
                  className={`iot-actuator-card ${fanOn ? "is-active" : ""}`}
                  onClick={() => {
                    setAutoMode(false);
                    setManualFan(!fanOn);
                  }}
                >
                  <Power size={18} />
                  <strong>Cooling Fan Relay</strong>
                  <span>{fanOn ? "RELAY ON (GPIO 18)" : "IDLE (LOW)"}</span>
                </button>

                <button
                  type="button"
                  className={`iot-actuator-card ${lampOn ? "is-active" : ""}`}
                  onClick={() => {
                    setAutoMode(false);
                    setManualLamp(!lampOn);
                  }}
                >
                  <Power size={18} />
                  <strong>Smart Grow LED</strong>
                  <span>{lampOn ? "RELAY ON (GPIO 19)" : "IDLE (LOW)"}</span>
                </button>

                <button
                  type="button"
                  className={`iot-actuator-card ${pumpOn ? "is-active" : ""}`}
                  onClick={() => {
                    setAutoMode(false);
                    setManualPump(!pumpOn);
                  }}
                >
                  <Power size={18} />
                  <strong>Water Pump Valve</strong>
                  <span>{pumpOn ? "RELAY ON (GPIO 21)" : "IDLE (LOW)"}</span>
                </button>
              </div>
            </div>

            {/* Live Serial / MQTT Monitor */}
            <div className="iot-serial-card">
              <div className="mini-card-label">
                <Terminal size={14} /> Live MQTT JSON Telemetry Stream (`labverse/esp32/node01`)
              </div>
              <div className="iot-console">
                {packets.map((pkt) => (
                  <div key={pkt.id} className="iot-console-line">
                    <span className="iot-ts">[{pkt.time}]</span>{" "}
                    <code>
                      {`{"temp":${pkt.temp},"lux":${pkt.lux},"soil":${pkt.moisture},"relays":{"fan":${pkt.fanOn ? 1 : 0},"led":${pkt.lampOn ? 1 : 0},"pump":${pkt.pumpOn ? 1 : 0}}}`}
                    </code>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Environment Simulation Controls */}
        <aside className="mini-lab-sidebar">
          <div className="mini-panel-box">
            <div className="iot-mode-row">
              <h3>Control Mode</h3>
              <button
                type="button"
                className={autoMode ? "mini-btn-primary" : "mini-btn-secondary"}
                onClick={() => setAutoMode((v) => !v)}
              >
                {autoMode ? "Auto Rules Active" : "Manual Override"}
              </button>
            </div>
            <p className="mini-helper-text">
              Simulate real-world environmental inputs below and watch the ESP32 trigger relays
              automatically based on your edge thresholds.
            </p>
          </div>

          <div className="mini-panel-box">
            <h3>Environment Stimuli</h3>
            <label className="mini-slider-label">
              <span>Ambient Temperature</span>
              <strong>{temperature} °C</strong>
            </label>
            <input
              type="range"
              min={15}
              max={48}
              value={temperature}
              onChange={(e) => setTemperature(Number(e.target.value))}
              className="mini-range"
            />

            <label className="mini-slider-label">
              <span>Ambient Light (LDR)</span>
              <strong>{ambientLux} lux</strong>
            </label>
            <input
              type="range"
              min={20}
              max={900}
              step={10}
              value={ambientLux}
              onChange={(e) => setAmbientLux(Number(e.target.value))}
              className="mini-range"
            />

            <label className="mini-slider-label">
              <span>Soil Moisture</span>
              <strong>{soilMoisture} %</strong>
            </label>
            <input
              type="range"
              min={5}
              max={95}
              value={soilMoisture}
              onChange={(e) => setSoilMoisture(Number(e.target.value))}
              className="mini-range"
            />
          </div>

          <div className="mini-panel-box">
            <h3>Edge Rule Thresholds</h3>
            <label className="mini-slider-label">
              <span>Fan ON Threshold</span>
              <strong>≥ {tempThreshold} °C</strong>
            </label>
            <input
              type="range"
              min={20}
              max={42}
              value={tempThreshold}
              onChange={(e) => setTempThreshold(Number(e.target.value))}
              className="mini-range"
            />

            <label className="mini-slider-label">
              <span>LED ON Threshold</span>
              <strong>≤ {luxThreshold} lux</strong>
            </label>
            <input
              type="range"
              min={50}
              max={700}
              step={10}
              value={luxThreshold}
              onChange={(e) => setLuxThreshold(Number(e.target.value))}
              className="mini-range"
            />

            <label className="mini-slider-label">
              <span>Pump ON Threshold</span>
              <strong>≤ {moistureThreshold} %</strong>
            </label>
            <input
              type="range"
              min={15}
              max={80}
              value={moistureThreshold}
              onChange={(e) => setMoistureThreshold(Number(e.target.value))}
              className="mini-range"
            />
          </div>
        </aside>
      </main>
    </div>
  );
}
