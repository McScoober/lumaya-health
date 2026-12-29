import GuideIllustration from './GuideIllustration.jsx'

export default function PubertyDiagram({ step }) {
  if (step === 1) return <GuideIllustration topic="skin" />
  return (
    <svg viewBox="0 0 300 130" fill="none" aria-hidden="true">
      {step === 0 ? (
        <>
          <path d="M51 111C36 65 87 34 139 17S251 39 246 79Q239 125 201 120H67Z" fill="#c9e2cf" />
          <rect x="99" y="6" width="47" height="118" rx="8" fill="#edb475" />
          <rect x="95" y="6" width="45" height="118" rx="8" fill="#fcd697" />
          {Array.from({ length: 13 }, (_, index) => (
            <path
              key={index}
              d={`M96 ${17 + index * 8}h${index % 3 ? 9 : 19}`}
              stroke="#834933"
              strokeWidth="2"
            />
          ))}
          <path
            d="M154 30h32m-32 67h32M170 43v41m-7-34 7-7 7 7m-14 27 7 7 7-7"
            stroke="#31664d"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="3"
          />
          <g transform="translate(183 29) rotate(-14)">
            <path d="M0 0 18-7H80V7H18Z" fill="#f6c599" />
            <path d="M0 0 7-3V3Z" fill="#482038" />
            <rect x="18" y="-7" width="59" height="14" fill="#bb5269" />
            <path d="M18-4h59" stroke="#e9848b" strokeWidth="5" />
            <rect x="73" y="-7" width="12" height="14" rx="3" fill="#ee9ca9" />
            <path d="M72-7V7" stroke="#ffe7bc" strokeWidth="6" />
          </g>
        </>
      ) : (
        <>
          <ellipse cx="150" cy="73" rx="95" ry="53" fill="#d0e6d7" />
          <path d="M48 81Q89 57 147 78T252 76V93Q252 121 220 121H80Q48 121 48 93Z" fill="#e6a37a" />
          <path d="M48 81Q89 57 147 78T252 76" stroke="#c9805d" strokeWidth="5" />
          <g stroke="#523047" strokeWidth="3.5" strokeLinecap="round">
            <path d="M89 72Q94 43 72 38M127 75C127 46 165 40 146 20Q137 11 131 20M178 87Q168 56 188 49T202 23M216 86Q221 69 236 66" />
          </g>
          <g fill="#aa5845">
            <ellipse cx="89" cy="77" rx="5" ry="2.5" />
            <ellipse cx="127" cy="79" rx="5" ry="2.5" />
            <ellipse cx="178" cy="91" rx="5" ry="2.5" />
            <ellipse cx="216" cy="91" rx="5" ry="2.5" />
          </g>
        </>
      )}
    </svg>
  )
}
