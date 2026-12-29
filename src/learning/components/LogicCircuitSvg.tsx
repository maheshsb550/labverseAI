export function LogicCircuitSvg() {
  return (
    <div className="svg-diagram-card">
      <div className="svg-diagram-header">
        <span>Logic Circuit Diagram — Y = AB&apos; + CD&apos;</span>
        <span className="svg-diagram-meta">ICs: 7404 (NOT), 7408 (AND), 7432 (OR)</span>
      </div>
      <svg
        viewBox="0 0 640 270"
        className="logic-svg"
        role="img"
        aria-label="Logic circuit diagram for Y equals A B prime plus C D prime"
      >
        {/* Background grid */}
        <rect x="0" y="0" width="640" height="270" fill="#f8fafc" rx="6" />

        {/* Input Labels */}
        <g fontFamily="JetBrains Mono, monospace" fontSize="13" fontWeight="600" fill="#0f172a">
          <text x="18" y="42">A (IN:1)</text>
          <text x="18" y="92">B (IN:2)</text>
          <text x="18" y="162">C (IN:3)</text>
          <text x="18" y="212">D (IN:4)</text>
        </g>

        {/* Wires from inputs */}
        <g stroke="#334155" strokeWidth="2" fill="none">
          {/* A straight to AND1 top input */}
          <line x1="82" y1="38" x2="290" y2="38" />
          <line x1="290" y1="38" x2="290" y2="54" />
          <line x1="290" y1="54" x2="310" y2="54" />

          {/* B to NOT1 */}
          <line x1="82" y1="88" x2="145" y2="88" />
          {/* NOT1 to AND1 bottom input */}
          <line x1="196" y1="88" x2="310" y2="88" />

          {/* C straight to AND2 top input */}
          <line x1="82" y1="158" x2="290" y2="158" />
          <line x1="290" y1="158" x2="290" y2="174" />
          <line x1="290" y1="174" x2="310" y2="174" />

          {/* D to NOT2 */}
          <line x1="82" y1="208" x2="145" y2="208" />
          {/* NOT2 to AND2 bottom input */}
          <line x1="196" y1="208" x2="310" y2="208" />
        </g>

        {/* NOT Gate 1 (7404 Pin 1->2) */}
        <g>
          <polygon
            points="145,70 145,106 184,88"
            fill="#ffffff"
            stroke="#2563eb"
            strokeWidth="2"
          />
          <circle cx="190" cy="88" r="5" fill="#ffffff" stroke="#2563eb" strokeWidth="2" />
          <text x="148" y="62" fontSize="10" fill="#1e40af" fontFamily="JetBrains Mono, monospace">
            7404 (1→2)
          </text>
          <text x="224" y="81" fontSize="11" fill="#0f172a" fontFamily="JetBrains Mono, monospace">
            B&apos;
          </text>
        </g>

        {/* NOT Gate 2 (7404 Pin 3->4) */}
        <g>
          <polygon
            points="145,190 145,226 184,208"
            fill="#ffffff"
            stroke="#2563eb"
            strokeWidth="2"
          />
          <circle cx="190" cy="208" r="5" fill="#ffffff" stroke="#2563eb" strokeWidth="2" />
          <text x="148" y="182" fontSize="10" fill="#1e40af" fontFamily="JetBrains Mono, monospace">
            7404 (3→4)
          </text>
          <text x="224" y="201" fontSize="11" fill="#0f172a" fontFamily="JetBrains Mono, monospace">
            D&apos;
          </text>
        </g>

        {/* AND Gate 1 (7408 Pin 1,2->3) */}
        <g>
          <path
            d="M 310 42 L 345 42 A 28 29 0 0 1 345 100 L 310 100 Z"
            fill="#ffffff"
            stroke="#0f766e"
            strokeWidth="2"
          />
          <text x="315" y="34" fontSize="10" fill="#0f766e" fontFamily="JetBrains Mono, monospace">
            7408 (1,2→3)
          </text>
          <text x="322" y="75" fontSize="11" fontWeight="600" fill="#0f172a">
            AND1
          </text>
          <text x="385" y="63" fontSize="11" fill="#0f172a" fontFamily="JetBrains Mono, monospace">
            AB&apos;
          </text>
        </g>

        {/* AND Gate 2 (7408 Pin 4,5->6) */}
        <g>
          <path
            d="M 310 162 L 345 162 A 28 29 0 0 1 345 220 L 310 220 Z"
            fill="#ffffff"
            stroke="#0f766e"
            strokeWidth="2"
          />
          <text x="315" y="154" fontSize="10" fill="#0f766e" fontFamily="JetBrains Mono, monospace">
            7408 (4,5→6)
          </text>
          <text x="322" y="195" fontSize="11" fontWeight="600" fill="#0f172a">
            AND2
          </text>
          <text x="385" y="183" fontSize="11" fill="#0f172a" fontFamily="JetBrains Mono, monospace">
            CD&apos;
          </text>
        </g>

        {/* Wires from AND gates to OR gate */}
        <g stroke="#334155" strokeWidth="2" fill="none">
          <polyline points="373,71 430,71 430,115 462,115" />
          <polyline points="373,191 430,191 430,145 462,145" />
        </g>

        {/* OR Gate (7432 Pin 1,2->3) */}
        <g>
          <path
            d="M 455 100 Q 472 130 455 160 Q 498 160 526 130 Q 498 100 455 100 Z"
            fill="#ffffff"
            stroke="#b45309"
            strokeWidth="2"
          />
          <text x="454" y="91" fontSize="10" fill="#b45309" fontFamily="JetBrains Mono, monospace">
            7432 (1,2→3)
          </text>
          <text x="476" y="134" fontSize="11" fontWeight="600" fill="#0f172a">
            OR
          </text>
        </g>

        {/* Output wire & LED label */}
        <line x1="526" y1="130" x2="570" y2="130" stroke="#16a34a" strokeWidth="2.5" />
        <circle cx="578" cy="130" r="8" fill="#dcfce7" stroke="#16a34a" strokeWidth="2" />
        <text
          x="554"
          y="156"
          fontSize="12"
          fontWeight="700"
          fill="#0f172a"
          fontFamily="JetBrains Mono, monospace"
        >
          Y (OUT:1)
        </text>
      </svg>
    </div>
  );
}
