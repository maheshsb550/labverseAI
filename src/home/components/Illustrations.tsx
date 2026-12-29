import type { SubjectId } from "../data/subjects";

export function LabVerseLogo() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="9" fill="#0F172A" />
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
      <circle cx="18" cy="17" r="1.5" fill="#2DD4BF" />
      <path
        d="M7 14H10M7 19H9.5M26 14H29M26.5 19H29"
        stroke="#60A5FA"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HeroLabIllustration() {
  return (
    <svg
      viewBox="0 0 420 180"
      className="lv-hero-svg"
      role="img"
      aria-label="Illustration combining a digital integrated circuit, an ESP32 microcontroller, and a chemistry flask"
    >
      <defs>
        <linearGradient id="lv-hero-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#EFF6FF" />
          <stop offset="55%" stopColor="#F0FDFA" />
          <stop offset="100%" stopColor="#F5F3FF" />
        </linearGradient>
      </defs>

      {/* Soft backdrop plate */}
      <rect x="8" y="10" width="404" height="160" rx="16" fill="url(#lv-hero-bg)" stroke="#E2E8F0" />

      {/* Subtle circuit trace connecting the three labs */}
      <path
        d="M 110 92 H 158 M 252 92 H 302"
        stroke="#CBD5E1"
        strokeWidth="2"
        strokeDasharray="4 4"
      />
      <circle cx="134" cy="92" r="3" fill="#2563EB" />
      <circle cx="277" cy="92" r="3" fill="#0D9488" />

      {/* 1. Digital Integrated Circuit (Left) */}
      <g className="lv-float-slow">
        {/* Pins top & bottom */}
        <g fill="#94A3B8">
          <rect x="44" y="54" width="6" height="10" rx="1.5" />
          <rect x="58" y="54" width="6" height="10" rx="1.5" />
          <rect x="72" y="54" width="6" height="10" rx="1.5" />
          <rect x="86" y="54" width="6" height="10" rx="1.5" />
          <rect x="44" y="116" width="6" height="10" rx="1.5" />
          <rect x="58" y="116" width="6" height="10" rx="1.5" />
          <rect x="72" y="116" width="6" height="10" rx="1.5" />
          <rect x="86" y="116" width="6" height="10" rx="1.5" />
        </g>
        <rect x="34" y="62" width="68" height="56" rx="7" fill="#1E293B" stroke="#0F172A" strokeWidth="1.5" />
        <path d="M34 83 A6 6 0 0 1 34 97" fill="#EFF6FF" />
        <text
          x="68"
          y="88"
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
          fill="#60A5FA"
        >
          74LS08
        </text>
        <text
          x="68"
          y="102"
          textAnchor="middle"
          fontSize="7.5"
          fontFamily="JetBrains Mono, monospace"
          fill="#94A3B8"
        >
          LOGIC IC
        </text>
      </g>

      {/* 2. ESP32 Microcontroller (Center) */}
      <g className="lv-float-med">
        <rect x="162" y="42" width="88" height="98" rx="8" fill="#0F766E" stroke="#115E59" strokeWidth="1.5" />
        {/* PCB Antenna */}
        <rect x="180" y="34" width="52" height="14" rx="3" fill="#0F172A" />
        <path d="M188 43 V38 H196 V43 H204 V38 H212 V43 H220 V38" stroke="#34D399" strokeWidth="1.3" fill="none" />
        {/* RF Shield */}
        <rect x="178" y="54" width="56" height="44" rx="4" fill="#E2E8F0" stroke="#94A3B8" />
        <text
          x="206"
          y="78"
          textAnchor="middle"
          fontSize="10"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
          fill="#0F172A"
        >
          ESP32
        </text>
        <text
          x="206"
          y="90"
          textAnchor="middle"
          fontSize="7"
          fontFamily="JetBrains Mono, monospace"
          fill="#475569"
        >
          Wi-Fi / ADC
        </text>
        {/* USB Port */}
        <rect x="195" y="128" width="22" height="14" rx="2" fill="#CBD5E1" stroke="#64748B" />
        {/* GPIO Header Dots */}
        <g fill="#FDE68A">
          <circle cx="169" cy="60" r="2" />
          <circle cx="169" cy="70" r="2" />
          <circle cx="169" cy="80" r="2" />
          <circle cx="169" cy="90" r="2" />
          <circle cx="169" cy="100" r="2" />
          <circle cx="243" cy="60" r="2" />
          <circle cx="243" cy="70" r="2" />
          <circle cx="243" cy="80" r="2" />
          <circle cx="243" cy="90" r="2" />
          <circle cx="243" cy="100" r="2" />
        </g>
      </g>

      {/* 3. Chemistry Conical Flask (Right) */}
      <g className="lv-float-slow">
        <path
          d="M336 44 H360 M341 44 V72 L316 122 C313 128 317 135 324 135 H372 C379 135 383 128 380 122 L355 72 V44"
          fill="#FFFFFF"
          stroke="#6D28D9"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Liquid */}
        <path
          d="M325 106 L318 121 C316 126 319 132 325 132 H371 C377 132 380 126 378 121 L371 106 Z"
          fill="#DDD6FE"
        />
        <ellipse cx="348" cy="106" rx="23" ry="3.5" fill="#C4B5FD" />
        <circle cx="338" cy="118" r="2.5" fill="#8B5CF6" opacity="0.7" />
        <circle cx="356" cy="123" r="3" fill="#F59E0B" opacity="0.75" />
        <circle cx="348" cy="113" r="2" fill="#FFFFFF" opacity="0.85" />
      </g>
    </svg>
  );
}

export function DdcoIllustration() {
  return (
    <svg
      viewBox="0 0 320 148"
      className="lv-card-svg"
      role="img"
      aria-label="Digital IC trainer kit with logic gates, ICs, and connecting wires"
    >
      <rect width="320" height="148" rx="10" fill="#EFF6FF" />
      {/* Trainer kit chassis */}
      <rect x="18" y="16" width="284" height="116" rx="8" fill="#FFFFFF" stroke="#BFDBFE" strokeWidth="1.5" />
      {/* Power header */}
      <rect x="28" y="24" width="264" height="20" rx="4" fill="#0F172A" />
      <circle cx="42" cy="34" r="4" fill="#22C55E" />
      <text x="52" y="37" fontSize="8.5" fontFamily="JetBrains Mono, monospace" fill="#E2E8F0">
        +5V DIGITAL TRAINER
      </text>
      {/* IC 7404 & 7408 */}
      <rect x="38" y="56" width="54" height="30" rx="4" fill="#1E293B" />
      <text x="65" y="74" textAnchor="middle" fontSize="9" fontFamily="JetBrains Mono, monospace" fill="#93C5FD">
        IC 7404
      </text>
      <rect x="122" y="56" width="54" height="30" rx="4" fill="#1E293B" />
      <text x="149" y="74" textAnchor="middle" fontSize="9" fontFamily="JetBrains Mono, monospace" fill="#93C5FD">
        IC 7408
      </text>
      {/* Logic Gate Symbol */}
      <path
        d="M214 54 H234 A16 16 0 0 1 234 86 H214 Z"
        fill="#DBEAFE"
        stroke="#2563EB"
        strokeWidth="1.8"
      />
      <text x="228" y="73" textAnchor="middle" fontSize="8" fontWeight="700" fill="#1E40AF">
        AND
      </text>
      {/* Connecting wires */}
      <path
        d="M92 66 C106 66, 108 66, 122 66"
        stroke="#2563EB"
        strokeWidth="2"
        fill="none"
      />
      <path
        d="M176 70 C194 70, 196 64, 214 64"
        stroke="#0D9488"
        strokeWidth="2"
        fill="none"
      />
      <path
        d="M250 70 H272"
        stroke="#16A34A"
        strokeWidth="2"
        fill="none"
      />
      <circle cx="277" cy="70" r="5" fill="#22C55E" />
      {/* Bottom switches */}
      <g fill="#E2E8F0" stroke="#94A3B8">
        <rect x="38" y="100" width="22" height="20" rx="3" />
        <rect x="68" y="100" width="22" height="20" rx="3" />
        <rect x="98" y="100" width="22" height="20" rx="3" />
        <rect x="128" y="100" width="22" height="20" rx="3" />
      </g>
      <rect x="42" y="104" width="14" height="8" rx="1.5" fill="#2563EB" />
      <rect x="102" y="104" width="14" height="8" rx="1.5" fill="#2563EB" />
      <text x="166" y="113" fontSize="8.5" fontFamily="JetBrains Mono, monospace" fill="#475569">
        Y = AB&apos; + CD&apos;
      </text>
    </svg>
  );
}

export function IotIllustration() {
  return (
    <svg
      viewBox="0 0 320 148"
      className="lv-card-svg"
      role="img"
      aria-label="ESP32 development board, LDR sensor, breadboard, and illuminated street lamp"
    >
      <rect width="320" height="148" rx="10" fill="#F0FDFA" />
      {/* Breadboard */}
      <rect x="18" y="88" width="196" height="44" rx="6" fill="#FFFFFF" stroke="#99F6E4" strokeWidth="1.5" />
      <line x1="28" y1="98" x2="204" y2="98" stroke="#FCA5A5" strokeWidth="1.5" />
      <line x1="28" y1="122" x2="204" y2="122" stroke="#93C5FD" strokeWidth="1.5" />

      {/* ESP32 Board */}
      <rect x="28" y="24" width="76" height="58" rx="6" fill="#0F766E" stroke="#115E59" strokeWidth="1.5" />
      <rect x="40" y="34" width="52" height="30" rx="3" fill="#E2E8F0" />
      <text x="66" y="52" textAnchor="middle" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace" fill="#0F172A">
        ESP32
      </text>

      {/* LDR Sensor */}
      <circle cx="152" cy="56" r="14" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.8" />
      <path d="M143 52 Q152 47 161 52 Q143 57 161 61" stroke="#B45309" strokeWidth="1.5" fill="none" />
      <text x="152" y="80" textAnchor="middle" fontSize="8" fontFamily="JetBrains Mono, monospace" fill="#0F766E">
        LDR
      </text>

      {/* Wires */}
      <path d="M104 56 H138" stroke="#0D9488" strokeWidth="2" />
      <path d="M152 70 V108 H248" stroke="#F59E0B" strokeWidth="2" fill="none" />

      {/* Miniature Street Lamp */}
      <path d="M254 130 V42 Q254 28 240 28 H226" stroke="#334155" strokeWidth="4" strokeLinecap="round" fill="none" />
      <rect x="242" y="124" width="24" height="8" rx="2" fill="#475569" />
      {/* Lamp Glow */}
      <circle cx="226" cy="40" r="16" fill="#FDE68A" opacity="0.55" />
      <ellipse cx="226" cy="34" rx="10" ry="5" fill="#F59E0B" />
      <circle cx="226" cy="38" r="5" fill="#FEF08A" />
    </svg>
  );
}

export function ChemistryIllustration() {
  return (
    <svg
      viewBox="0 0 320 148"
      className="lv-card-svg"
      role="img"
      aria-label="Glass burette, conical flask, liquid drops, and reagent bottles"
    >
      <rect width="320" height="148" rx="10" fill="#F5F3FF" />
      {/* Retort Stand Base & Rod */}
      <rect x="34" y="126" width="120" height="8" rx="3" fill="#475569" />
      <rect x="52" y="16" width="5" height="112" rx="2" fill="#64748B" />
      <rect x="55" y="34" width="48" height="4" rx="1.5" fill="#64748B" />

      {/* Glass Burette */}
      <rect x="98" y="14" width="10" height="62" rx="2" fill="#FFFFFF" stroke="#7C3AED" strokeWidth="1.5" />
      <rect x="100" y="30" width="6" height="44" fill="#DDD6FE" />
      {/* Stopcock */}
      <rect x="94" y="72" width="18" height="5" rx="2" fill="#6D28D9" />
      {/* Falling Drop */}
      <path d="M103 82 C100 86 100 90 103 90 C106 90 106 86 103 82 Z" fill="#8B5CF6" />

      {/* Conical Flask */}
      <path
        d="M95 92 V102 L80 124 C78 127 80 131 84 131 H122 C126 131 128 127 126 124 L111 102 V92"
        fill="#FFFFFF"
        stroke="#6D28D9"
        strokeWidth="1.8"
      />
      <path
        d="M86 115 L81 123 C80 126 82 129 85 129 H121 C124 129 126 126 125 123 L120 115 Z"
        fill="#F5D0FE"
      />

      {/* Reagent Bottle 1 (NaOH) */}
      <rect x="192" y="72" width="42" height="58" rx="6" fill="#FFFFFF" stroke="#D97706" strokeWidth="1.6" />
      <rect x="204" y="62" width="18" height="10" rx="2" fill="#F59E0B" />
      <rect x="198" y="88" width="30" height="22" rx="3" fill="#FEF3C7" />
      <text x="213" y="102" textAnchor="middle" fontSize="8" fontWeight="700" fontFamily="JetBrains Mono, monospace" fill="#92400E">
        NaOH
      </text>

      {/* Reagent Bottle 2 (HCl) */}
      <rect x="248" y="80" width="38" height="50" rx="6" fill="#FFFFFF" stroke="#7C3AED" strokeWidth="1.6" />
      <rect x="259" y="71" width="16" height="9" rx="2" fill="#7C3AED" />
      <rect x="253" y="95" width="28" height="18" rx="3" fill="#EDE9FE" />
      <text x="267" y="107" textAnchor="middle" fontSize="8" fontWeight="700" fontFamily="JetBrains Mono, monospace" fill="#5B21B6">
        HCl
      </text>
    </svg>
  );
}

export function SubjectIllustration({ subject }: { subject: SubjectId }) {
  if (subject === "ddco") return <DdcoIllustration />;
  if (subject === "iot") return <IotIllustration />;
  return <ChemistryIllustration />;
}
