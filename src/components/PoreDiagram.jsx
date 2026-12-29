import { useId } from 'react'

export default function PoreDiagram({ step }) {
  const id = useId()
  const paint = (name) => 'url(#' + id + '-' + name + ')'
  return (
    <svg viewBox="0 0 312 134" aria-hidden="true">
      <defs>
        <linearGradient id={id + '-skin'} x2="0" y2="1">
          <stop stopColor="#edab91" />
          <stop offset="1" stopColor="#f6c7bb" />
        </linearGradient>
        <linearGradient id={id + '-layer'} x2="0" y2="1">
          <stop stopColor="#cc756d" />
          <stop offset="1" stopColor="#ea9789" />
        </linearGradient>
        <radialGradient id={id + '-glow'}>
          <stop stopColor="#bd2d57" stopOpacity=".85" />
          <stop offset="1" stopColor="#d44a62" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + '-plug'} x2=".3" y2="1">
          <stop stopColor="#ffecb3" />
          <stop offset="1" stopColor="#da8e50" />
        </linearGradient>
        <clipPath id={id + '-clip'}>
          <rect x="7" y="6" width="298" height="120" rx="26" />
        </clipPath>
      </defs>
      <g clipPath={paint('clip')}>
        <path
          d="M7 53Q55 46 92 51T135 52C142 71 127 117 155 119S179 77 178 52Q205 48 234 52T305 49V136H7Z"
          fill={paint('skin')}
        />
        <path
          d="M7 81Q44 66 85 83T134 88C133 118 144 125 161 126S182 105 180 86Q202 74 236 84T305 79V139H7Z"
          fill={paint('layer')}
          opacity=".7"
        />
        <path
          d="M7 61Q71 55 94 61L126 61C130 92 117 122 153 127C194 132 184 82 189 60Q206 57 242 61T305 57"
          fill="none"
          stroke="#bd675f"
          strokeWidth="5"
          opacity=".5"
        />
        <path
          d="M7 52Q55 45 92 50T135 51C142 71 127 117 155 119S179 77 178 51Q205 47 234 51T305 48"
          stroke="#e3917b"
          strokeWidth="6"
          fill="none"
        />
        <path
          d="M7 48Q55 41 92 46T138 47M176 47Q205 43 234 47T305 44"
          stroke="#ffc6a6"
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <g fill="none" stroke="#fbd3b9" strokeLinecap="round" strokeWidth="4" opacity=".7">
          <path d="M26 94l13 3m23 8 11-5m9 16 12-6m12-16 8 4m93 7 11-7m19 13 9 4m17-22 14 1m11 13 12-3" />
        </g>
        <g opacity={step === 2 ? 1 : 0}>
          <ellipse cx="156" cy="65" rx="88" ry="68" fill={paint('glow')} />
          <path
            d="M90 48C126 50 122 26 155 25S183 49 219 47L211 60C189 57 182 45 156 46S118 60 105 58Z"
            fill="#dc7d77"
          />
          <ellipse cx="154" cy="29" rx="12" ry="5" fill="#ffd3b1" />
        </g>
        <path d="M155 111Q150 61 167 9Q160 54 165 107Q164 119 155 111" fill="#633b45" />
        <g fill="#e2a54f" stroke="#ffdf9e" strokeWidth="1.7">
          <ellipse cx="125" cy="87" rx="11" ry="9" />
          <ellipse cx="114" cy="78" rx="10" ry="8" />
          <ellipse cx="126" cy="73" rx="9" ry="8" />
          <ellipse cx="135" cy="81" rx="9" ry="8" />
        </g>
        <g opacity={step === 0 ? 1 : 0} fill="#db9741">
          <circle cx="144" cy="74" r="4" />
          <circle cx="149" cy="58" r="3" />
          <circle cx="144" cy="45" r="3" />
          <path d="M143 35q-12 2-18-3l3-4-12 1 6 9 1-4q9 6 20 1" />
        </g>
        <g opacity={step === 0 ? 0 : 1}>
          <path d="M137 49Q141 33 159 37T177 52L172 76Q168 91 155 89T141 69Z" fill={paint('plug')} />
          <g fill="#fff1c2">
            <ellipse cx="148" cy="52" rx="5" ry="3" transform="rotate(25 148 52)" />
            <circle cx="165" cy="61" r="4" />
            <circle cx="150" cy="71" r="3" />
            <circle cx="162" cy="45" r="3" />
          </g>
        </g>
      </g>
    </svg>
  )
}
