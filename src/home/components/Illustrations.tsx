import type { SubjectId } from "../data/subjects";

export function LabVerseLogo() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lv-logo-bg" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#1E3A8A" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="10" fill="url(#lv-logo-bg)" />
      <path
        d="M14.5 8.5H21.5M16 8.5V13.5L11.2 22.8C10.5 24.1 11.4 25.7 12.9 25.7H23.1C24.6 25.7 25.5 24.1 24.8 22.8L20 13.5V8.5"
        stroke="#38BDF8"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13 20.5H23"
        stroke="#2DD4BF"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="18" cy="17" r="1.5" fill="#7DD3FC" />
      <path
        d="M7 14H10M7 19H9.5M26 14H29M26.5 19H29"
        stroke="#60A5FA"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DdcoIllustration() {
  return (
    <svg
      viewBox="0 0 320 116"
      className="lv-card-svg"
      role="img"
      aria-label="Digital IC trainer kit with logic ICs, gates, and toggle switches"
    >
      <defs>
        <linearGradient id="ddco-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#EFF6FF" />
          <stop offset="100%" stopColor="#DBEAFE" />
        </linearGradient>
        <linearGradient id="ddco-chip" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>

      <rect width="320" height="116" rx="10" fill="url(#ddco-bg)" />

      {/* Subtle PCB Grid Dots */}
      <g fill="#93C5FD" opacity="0.45">
        <circle cx="24" cy="20" r="1.3" />
        <circle cx="44" cy="20" r="1.3" />
        <circle cx="276" cy="20" r="1.3" />
        <circle cx="296" cy="20" r="1.3" />
        <circle cx="24" cy="98" r="1.3" />
        <circle cx="296" cy="98" r="1.3" />
      </g>

      {/* Digital IC Trainer Board Chassis */}
      <rect
        x="18"
        y="12"
        width="284"
        height="92"
        rx="10"
        fill="#FFFFFF"
        stroke="#BFDBFE"
        strokeWidth="1.5"
      />

      {/* Top Power Rail Bar */}
      <rect x="28" y="20" width="264" height="17" rx="5" fill="#0F172A" />
      <circle cx="40" cy="28.5" r="3.2" fill="#38BDF8" />
      <circle cx="50" cy="28.5" r="3.2" fill="#22C55E" />
      <text
        x="61"
        y="31.5"
        fontSize="7.8"
        fontWeight="600"
        fontFamily="JetBrains Mono, monospace"
        fill="#E2E8F0"
      >
        +5V DIGITAL IC TRAINER
      </text>
      <text
        x="282"
        y="31.5"
        textAnchor="end"
        fontSize="7.5"
        fontFamily="JetBrains Mono, monospace"
        fill="#60A5FA"
      >
        Y = AB&apos; + CD&apos;
      </text>

      {/* IC 7404 */}
      <g>
        <g fill="#94A3B8">
          <rect x="44" y="42" width="4" height="5" rx="1" />
          <rect x="55" y="42" width="4" height="5" rx="1" />
          <rect x="66" y="42" width="4" height="5" rx="1" />
          <rect x="77" y="42" width="4" height="5" rx="1" />
          <rect x="44" y="70" width="4" height="5" rx="1" />
          <rect x="55" y="70" width="4" height="5" rx="1" />
          <rect x="66" y="70" width="4" height="5" rx="1" />
          <rect x="77" y="70" width="4" height="5" rx="1" />
        </g>
        <rect x="37" y="46" width="51" height="25" rx="4" fill="url(#ddco-chip)" />
        <text
          x="62.5"
          y="61.5"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
          fill="#93C5FD"
        >
          74LS04
        </text>
      </g>

      {/* IC 7408 */}
      <g>
        <g fill="#94A3B8">
          <rect x="122" y="42" width="4" height="5" rx="1" />
          <rect x="133" y="42" width="4" height="5" rx="1" />
          <rect x="144" y="42" width="4" height="5" rx="1" />
          <rect x="155" y="42" width="4" height="5" rx="1" />
          <rect x="122" y="70" width="4" height="5" rx="1" />
          <rect x="133" y="70" width="4" height="5" rx="1" />
          <rect x="144" y="70" width="4" height="5" rx="1" />
          <rect x="155" y="70" width="4" height="5" rx="1" />
        </g>
        <rect x="115" y="46" width="51" height="25" rx="4" fill="url(#ddco-chip)" />
        <text
          x="140.5"
          y="61.5"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
          fill="#60A5FA"
        >
          74LS08
        </text>
      </g>

      {/* Logic Gate */}
      <path
        d="M206 46 H224 A12.5 12.5 0 0 1 224 71 H206 Z"
        fill="#DBEAFE"
        stroke="#2563EB"
        strokeWidth="1.8"
      />
      <text
        x="219"
        y="61.5"
        textAnchor="middle"
        fontSize="7.5"
        fontWeight="700"
        fill="#1D4ED8"
      >
        AND
      </text>

      {/* Connecting Traces */}
      <path d="M88 58 H115" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" />
      <path d="M166 58 H206" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" />
      <path d="M237 58 H266" stroke="#0EA5E9" strokeWidth="2" strokeLinecap="round" />

      {/* Output LED */}
      <circle cx="274" cy="58" r="8" fill="#38BDF8" opacity="0.22" />
      <circle cx="274" cy="58" r="4.5" fill="#2563EB" />
      <circle cx="272.5" cy="56.5" r="1.4" fill="#E0F2FE" />

      {/* Bottom Logic Switches */}
      <g>
        {[38, 66, 94, 122].map((x, idx) => (
          <g key={x}>
            <rect
              x={x}
              y="81"
              width="20"
              height="15"
              rx="3.5"
              fill="#F1F5F9"
              stroke="#CBD5E1"
            />
            <rect
              x={x + 3.5}
              y={idx % 2 === 0 ? 83.5 : 88.5}
              width="13"
              height="5"
              rx="1.5"
              fill={idx % 2 === 0 ? "#2563EB" : "#94A3B8"}
            />
          </g>
        ))}
        <text
          x="156"
          y="91.5"
          fontSize="8"
          fontFamily="JetBrains Mono, monospace"
          fill="#64748B"
        >
          INPUTS A B C D
        </text>
      </g>
    </svg>
  );
}

export function IotIllustration() {
  return (
    <svg
      viewBox="0 0 320 116"
      className="lv-card-svg"
      role="img"
      aria-label="ESP32 microcontroller board with Wi-Fi antenna, LDR sensor, and smart lamp"
    >
      <defs>
        <linearGradient id="iot-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F0FDFA" />
          <stop offset="100%" stopColor="#CCFBF1" />
        </linearGradient>
        <linearGradient id="esp-pcb" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0F766E" />
          <stop offset="100%" stopColor="#115E59" />
        </linearGradient>
      </defs>

      <rect width="320" height="116" rx="10" fill="url(#iot-bg)" />

      {/* Mini Breadboard */}
      <rect
        x="22"
        y="78"
        width="192"
        height="26"
        rx="6"
        fill="#FFFFFF"
        stroke="#99F6E4"
        strokeWidth="1.4"
      />
      <line x1="32" y1="86" x2="204" y2="86" stroke="#FCA5A5" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="32" y1="96" x2="204" y2="96" stroke="#5EEAD4" strokeWidth="1.4" strokeLinecap="round" />

      {/* ESP32 Board */}
      <g>
        <rect x="26" y="16" width="84" height="54" rx="7" fill="url(#esp-pcb)" stroke="#0D9488" strokeWidth="1.4" />
        {/* PCB Antenna Strip */}
        <rect x="28" y="22" width="14" height="42" rx="3" fill="#0F172A" />
        <path
          d="M32 28 H38 V34 H32 V40 H38 V46 H32 V52 H38"
          stroke="#2DD4BF"
          strokeWidth="1.3"
          fill="none"
          strokeLinecap="round"
        />
        {/* Metallic RF Shield */}
        <rect x="48" y="24" width="52" height="38" rx="4" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1" />
        <text
          x="74"
          y="42"
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
          fill="#0F172A"
        >
          ESP32
        </text>
        <text
          x="74"
          y="53"
          textAnchor="middle"
          fontSize="6.5"
          fontFamily="JetBrains Mono, monospace"
          fill="#475569"
        >
          Wi-Fi · ADC
        </text>
        {/* Gold GPIO Pins */}
        <g fill="#FDE68A">
          <circle cx="42" cy="19" r="1.6" />
          <circle cx="52" cy="19" r="1.6" />
          <circle cx="62" cy="19" r="1.6" />
          <circle cx="72" cy="19" r="1.6" />
          <circle cx="82" cy="19" r="1.6" />
          <circle cx="92" cy="19" r="1.6" />
          <circle cx="42" cy="67" r="1.6" />
          <circle cx="52" cy="67" r="1.6" />
          <circle cx="62" cy="67" r="1.6" />
          <circle cx="72" cy="67" r="1.6" />
          <circle cx="82" cy="67" r="1.6" />
          <circle cx="92" cy="67" r="1.6" />
        </g>
      </g>

      {/* Signal Waves */}
      <g fill="none" stroke="#14B8A6" strokeWidth="1.4" strokeLinecap="round" opacity="0.7">
        <path d="M122 33 Q129 43 122 53" />
        <path d="M128 28 Q138 43 128 58" />
      </g>

      {/* LDR Sensor Module */}
      <g>
        <circle cx="164" cy="43" r="14" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
        <path
          d="M155 39 Q164 34 173 39 Q155 44 173 48"
          stroke="#B45309"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
        />
        <text
          x="164"
          y="67"
          textAnchor="middle"
          fontSize="7.5"
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
          fill="#0F766E"
        >
          LDR SENSOR
        </text>
      </g>

      {/* Jumper Wires */}
      <path d="M110 43 H150" stroke="#0D9488" strokeWidth="2" strokeLinecap="round" />
      <path d="M164 57 V91 H256" stroke="#F59E0B" strokeWidth="2" fill="none" strokeLinejoin="round" />

      {/* Smart Street Lamp */}
      <g>
        <path
          d="M266 102 V30 Q266 20 255 20 H238"
          stroke="#334155"
          strokeWidth="3.6"
          strokeLinecap="round"
          fill="none"
        />
        <rect x="255" y="96" width="22" height="7" rx="2.5" fill="#475569" />
        <circle cx="238" cy="34" r="16" fill="#FDE68A" opacity="0.5" />
        <ellipse cx="238" cy="25" rx="10" ry="4.5" fill="#F59E0B" />
        <circle cx="238" cy="29" r="4.5" fill="#FEF08A" />
      </g>
    </svg>
  );
}

export function ChemistryIllustration() {
  return (
    <svg
      viewBox="0 0 320 116"
      className="lv-card-svg"
      role="img"
      aria-label="Chemistry titration glassware with burette, conical flask, and reagent bottles"
    >
      <defs>
        <linearGradient id="chem-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F5F3FF" />
          <stop offset="100%" stopColor="#EDE9FE" />
        </linearGradient>
        <linearGradient id="chem-liquid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C4B5FD" />
          <stop offset="100%" stopColor="#A78BFA" />
        </linearGradient>
      </defs>

      <rect width="320" height="116" rx="10" fill="url(#chem-bg)" />

      {/* Retort Stand */}
      <rect x="34" y="98" width="122" height="7" rx="3" fill="#475569" />
      <rect x="52" y="12" width="4.5" height="88" rx="2" fill="#64748B" />
      <rect x="54" y="27" width="46" height="3.5" rx="1.5" fill="#64748B" />

      {/* Glass Burette */}
      <rect x="97" y="10" width="10" height="46" rx="2.5" fill="#FFFFFF" stroke="#7C3AED" strokeWidth="1.5" />
      <rect x="99" y="22" width="6" height="32" fill="#DDD6FE" />
      {/* Graduations */}
      <g stroke="#7C3AED" strokeWidth="0.9" opacity="0.6">
        <line x1="99" y1="18" x2="103" y2="18" />
        <line x1="99" y1="26" x2="103" y2="26" />
        <line x1="99" y1="34" x2="103" y2="34" />
        <line x1="99" y1="42" x2="103" y2="42" />
      </g>
      {/* Stopcock */}
      <rect x="93" y="53" width="18" height="4.5" rx="2" fill="#6D28D9" />
      {/* Falling Drop */}
      <path d="M102 61 C99.5 64.5 99.5 67.5 102 67.5 C104.5 67.5 104.5 64.5 102 61 Z" fill="#8B5CF6" />

      {/* Conical Flask */}
      <path
        d="M95 70 V78 L81 96 C79.5 98.5 81 101 84.5 101 H119.5 C123 101 124.5 98.5 123 96 L109 78 V70"
        fill="#FFFFFF"
        stroke="#7C3AED"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M87 88 L82.5 95 C81.5 97 83 99 85.5 99 H118.5 C121 99 122.5 97 121.5 95 L117 88 Z"
        fill="url(#chem-liquid)"
        opacity="0.75"
      />
      <circle cx="96" cy="93" r="1.8" fill="#FFFFFF" opacity="0.8" />
      <circle cx="107" cy="95" r="1.4" fill="#FFFFFF" opacity="0.8" />

      {/* Beaker */}
      <g>
        <path
          d="M178 46 V96 C178 99 180 101 183 101 H215 C218 101 220 99 220 96 V46"
          fill="#FFFFFF"
          stroke="#8B5CF6"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path d="M175 46 H222" stroke="#8B5CF6" strokeWidth="1.6" strokeLinecap="round" />
        <rect x="180" y="72" width="38" height="27" rx="3" fill="#DDD6FE" />
        <ellipse cx="199" cy="72" rx="19" ry="3" fill="#C4B5FD" />
        <text
          x="199"
          y="89"
          textAnchor="middle"
          fontSize="7.5"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
          fill="#5B21B6"
        >
          HCl
        </text>
      </g>

      {/* Reagent Bottle (NaOH) */}
      <g>
        <rect x="238" y="52" width="44" height="49" rx="7" fill="#FFFFFF" stroke="#7C3AED" strokeWidth="1.6" />
        <rect x="251" y="42" width="18" height="10" rx="2.5" fill="#8B5CF6" />
        <rect x="244" y="66" width="32" height="20" rx="4" fill="#F3E8FF" />
        <text
          x="260"
          y="79"
          textAnchor="middle"
          fontSize="8"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
          fill="#6D28D9"
        >
          NaOH
        </text>
      </g>
    </svg>
  );
}

export function SubjectIllustration({ subject }: { subject: SubjectId }) {
  if (subject === "ddco") return <DdcoIllustration />;
  if (subject === "iot") return <IotIllustration />;
  return <ChemistryIllustration />;
}
