import { EXPERIMENT_1A } from "../data/experiment1a";

export function IcPinoutSvg() {
  return (
    <div className="ic-pinouts-grid">
      {EXPERIMENT_1A.icPinouts.map((ic) => {
        const bottomPins = ic.pins.slice(0, 7); // Pins 1..7 left to right
        const topPins = [...ic.pins.slice(7, 14)].reverse(); // Pins 14..8 left to right

        return (
          <div key={ic.type} className="ic-pinout-card">
            <div className="ic-pinout-title">
              <span>{ic.name}</span>
              <span className="ic-pinout-meta">14-Pin DIP</span>
            </div>
            <svg
              viewBox="0 0 360 116"
              className="ic-pinout-svg"
              role="img"
              aria-label={`Pin diagram for ${ic.name}`}
            >
              {/* Top pins 14 down to 8 */}
              {topPins.map((p, idx) => {
                const x = 36 + idx * 48;
                const isPower = p.pin === 14;
                return (
                  <g key={p.pin}>
                    <rect
                      x={x - 7}
                      y={18}
                      width="14"
                      height="14"
                      rx="2"
                      fill={isPower ? "#fee2e2" : "#e2e8f0"}
                      stroke={isPower ? "#dc2626" : "#64748b"}
                    />
                    <text
                      x={x}
                      y={12}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                      fill={isPower ? "#b91c1c" : "#334155"}
                    >
                      {p.label.split(" ")[0]}
                    </text>
                    <text
                      x={x}
                      y={28}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                      fill="#0f172a"
                    >
                      {p.pin}
                    </text>
                  </g>
                );
              })}

              {/* IC Package Body */}
              <rect
                x="18"
                y="32"
                width="324"
                height="50"
                rx="4"
                fill="#1e293b"
                stroke="#0f172a"
              />
              {/* Notch on left */}
              <path
                d="M 18 48 A 9 9 0 0 1 18 66"
                fill="#f8fafc"
                stroke="#94a3b8"
              />
              <text
                x="180"
                y="61"
                textAnchor="middle"
                fontSize="13"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                fill="#f8fafc"
              >
                IC {ic.type}
              </text>

              {/* Bottom pins 1 to 7 */}
              {bottomPins.map((p, idx) => {
                const x = 36 + idx * 48;
                const isGnd = p.pin === 7;
                return (
                  <g key={p.pin}>
                    <rect
                      x={x - 7}
                      y={82}
                      width="14"
                      height="14"
                      rx="2"
                      fill={isGnd ? "#e2e8f0" : "#e2e8f0"}
                      stroke={isGnd ? "#0f172a" : "#64748b"}
                    />
                    <text
                      x={x}
                      y={92}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="600"
                      fontFamily="JetBrains Mono, monospace"
                      fill="#0f172a"
                    >
                      {p.pin}
                    </text>
                    <text
                      x={x}
                      y={110}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                      fill={isGnd ? "#0f172a" : "#334155"}
                    >
                      {p.label.split(" ")[0]}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        );
      })}
    </div>
  );
}
