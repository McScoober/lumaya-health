import { memo, useId } from 'react'
import PoreDiagram from './PoreDiagram.jsx'

const colors = {
  rose: ['#e5a291', '#e2b7c5', '#a0accf', '#9f7dba'],
  sage: ['#83aca9', '#7aabc1', '#c2b3dc', '#8c8aba'],
  dusk: ['#957bbd', '#b299d4', '#8094c7', '#7879b6'],
  peach: ['#e5a374', '#e9b699', '#e09e8d', '#c9869c'],
}

const Bloom = memo(function Bloom({ tone = 'rose' }) {
  const id = useId()
  const palette = colors[tone]
  return (
    <svg className="learning-bloom" viewBox="0 0 300 270" aria-hidden="true" focusable="false">
      <defs>
        {palette.map((color, index) => (
          <radialGradient key={color} id={id + index} cx=".35" cy=".17" r=".85">
            <stop stopColor={color} stopOpacity=".65" />
            <stop offset=".54" stopColor={color} stopOpacity=".16" />
            <stop offset="1" stopColor="#fff5e7" stopOpacity=".12" />
          </radialGradient>
        ))}
        <radialGradient id={id + 'glow'}>
          <stop stopColor="#fffaf4" />
          <stop offset=".53" stopColor="#fff6db" stopOpacity=".75" />
          <stop offset="1" stopColor="#fffefc" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform="translate(150 135)">
        {Array.from({ length: 15 }, (_, i) => (
          <g key={i} transform={`rotate(${i * 24})`}>
            <ellipse cy="-45" rx="43" ry="78" fill={`url(#${id}${Math.floor(i / 4)})`}
              stroke={palette[Math.floor(i / 4)]} strokeWidth=".6" strokeOpacity=".42" />
            <ellipse cy="-49" rx="38" ry="67" fill="none" stroke="#fffdf4" strokeOpacity=".57" strokeWidth=".8" />
          </g>
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <ellipse key={i} cy="-26" rx="27" ry="51" transform={`rotate(${40 * i + 14})`}
            fill="#fff9f8" fillOpacity=".14" stroke="#fffcf6" strokeOpacity=".41" />
        ))}
        <circle r="72" fill={`url(#${id}glow)`} />
      </g>
    </svg>
  )
})

function Cycle({ first, value, example }) {
  return (
    <svg viewBox="0 0 160 160">
      {Array.from({ length: value }, (_, index) => (
        <circle key={index} transform={`rotate(${360 * index / value} 80 80)`} cx="80" cy="13"
          r={index ? 2.5 : 5.5} fill={index ? '#ffccd1' : '#fff5dc'} opacity={first && index ? .42 : 1} />
      ))}
      <circle r="56" cx="80" cy="80" fill="#ffccdc" fillOpacity=".07" stroke="#ffdfde" strokeOpacity=".33" />
      <path d="M80 29C77 37 70 41 70 47a10 10 0 1 0 20 0C90 41 83 37 80 29Z" fill="#ffc4cb" />
      <path d="M74 46q0 5 4 6" fill="none" stroke="#fff9ee" strokeWidth="1.6" strokeLinecap="round" />
      <g textAnchor="middle" fill="#fff8ef">
        <text x="80" y="87" fontFamily="var(--font-head)" fontSize={first ? 29 : 25}>{first ? 'Day 1' : example.detail}</text>
        <text x="80" y="109" fontSize="13">{first ? 'May 2' : 'May 2 – ' + example.end}</text>
      </g>
    </svg>
  )
}

function Night({ step, example }) {
  const id = useId()
  return (
    <svg viewBox="0 0 160 160">
      <defs>
        <linearGradient id={id} x2=".15" y2="1">
          <stop stopColor={step === 1 ? '#211f47' : '#433967'} />
          <stop offset=".46" stopColor={step === 1 ? '#514b83' : '#846291'} />
          <stop offset=".76" stopColor={step === 1 ? '#ac829c' : '#e99890'} />
          <stop offset="1" stopColor="#ffe0a8" />
        </linearGradient>
        <linearGradient id={id + 'water'} x2="0" y2="1">
          <stop stopColor="#ffdda9" /><stop offset="1" stopColor="#846498" />
        </linearGradient>
      </defs>
      <rect width="160" height="160" fill={`url(#${id})`} />
      <g fill="#fff1c6">
        {Array.from({ length: step === 1 ? 65 : 33 }, (_, i) => (
          <circle key={i} cx={3 + (i * 57 + i * i * 3) % 154} cy={5 + (i * 29.3) % (step === 2 ? 28 : 86)}
            r={i % 3 === 1 ? 1 : .65} opacity={.42 + i % 4 * .16} />
        ))}
        <path d="M37 33q0 5 4 5-4 0-4 5 0-5-4-5 4 0 4-5M120 26q0 5 4 5-4 0-4 5 0-5-4-5 4 0 4-5" />
        {step < 2 && <>
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d={`M80 6v${i % 3 === 0 ? 7 : 3}`} stroke="#fff6dc" opacity=".76"
              strokeWidth="1.4" strokeLinecap="round" transform={`rotate(${i * 30} 80 80)`} />
          ))}
          <path transform={step ? 'translate(62 42)' : 'translate(91 55)'} fill="#ffebac" d="M-3-16A18.5 18.5 0 1 0 17 7Q-8 8-3-16" />
        </>}
      </g>
      <path d="M-8 98Q17 78 31 86T62 91Q93 70 116 91Q149 75 167 92V165H-8" fill="#79547e" />
      <path d="M-5 104Q25 86 61 104Q92 86 109 98Q139 81 166 95V174H-5" fill="#624972" />
      <path d="M9 103H165V163H3Z" fill={`url(#${id}water)`} />
      <path d="M0 96Q55 104 74 114Q43 123 72 127T85 164H0Z" fill="#473660" />
      <path d="M163 91Q122 93 87 107Q124 103 108 116Q87 126 122 137L165 159Z" fill="#53385f" />
      <path d="M80 107h6m-9 4h5m1 5h9m-7 4h4m-6 5h4" stroke="#ffefd6" opacity=".65" strokeLinecap="round" />
      <path d="M-4 110Q30 115 58 137L106 161H0ZM165 104Q119 123 97 146L79 162H165Z" fill="#342a4d" />
      <path d="M40 113v-12l9-8 9 8v12ZM38 102l11-10 11 10M55 96v-4" fill="#352742" stroke="#302342" strokeWidth="2" />
      <path d="M43 103h4v4h-4Zm8 0h4v4h-4Z" fill="#ffdd91" />
      {step === 2 && <g textAnchor="middle" fill="#fffaf0">
        <text x="80" y="59" fontFamily="var(--font-head)" fontSize={example.detail.length > 4 ? 23 : 31}>{example.detail}</text>
        <text x="80" y="78" fontSize="14" fontWeight="700">in bed</text>
      </g>}
    </svg>
  )
}

function Saplings({ month }) {
  const heights = [[34, 42, 57, 80, 91, 94, 98], [34, 39, 43, 49, 61, 79, 94]]
  return (
    <svg viewBox="0 0 160 160">
      <circle cx="101" cy="45" r="24" fill="#fff2c6" />
      <path d="M0 108Q20 80 59 102T164 93V165H-5" fill="#9cc4a5" />
      <path d="M0 113Q53 132 92 103T165 111V166H-6" fill="#79a689" />
      <path d="M0 116Q21 104 82 120T163 114V164H-4Z" fill="#4b7b66" />
      {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M76 ${26 + i * 8}h${i % 3 === 0 ? 9 : 4}`} stroke="#2a6559" opacity=".57" />)}
      {heights.map((growth, i) => {
        const h = growth[month]
        return (
          <g key={i} transform={`translate(${i ? 111 : 51} 129)`}>
            <ellipse cy="1" rx="17" ry="3.2" fill="#244f45" opacity=".3" />
            <path d={`M0 2Q${i ? -5 : 5} ${-h * .38} 0 ${-h}`} stroke="#284d45" fill="none" strokeWidth="2.7" />
            {Array.from({ length: Math.floor(h / 17) + 1 }, (_, j) => {
              const size = j === 0 ? .7 : .8 + j % 3 * .12
              return (
                <g key={j} transform={`translate(0 ${-h + j * 14 + 5}) scale(${(j + i) % 2 ? -size : size} ${size})`}>
                  <path d="M0 0Q-22 4-26-20Q-4-18 0 0" fill={['#28715b', '#4c8765', '#76a066'][(i + j) % 3]} />
                  <path d="M0 0l-19-15" fill="none" stroke="#faf0b9" opacity=".65" />
                </g>
              )
            })}
          </g>
        )
      })}
    </svg>
  )
}

export default function LessonArt({ topic, step, value, example }) {
  const tone = { periods: 'rose', skin: 'peach', body: 'sage', tiredness: step === 1 ? 'dusk' : 'rose' }[topic]
  return (
    <div className="lesson-art" aria-hidden="true">
      <Bloom tone={tone} />
      <div className="lesson-art__scene" data-topic={topic}>
        {topic === 'periods' && <Cycle first={step === 0} value={value} example={example} />}
        {topic === 'skin' && <PoreDiagram step={step === 2 ? value : step} />}
        {topic === 'tiredness' && <Night step={step} example={example} />}
        {topic === 'body' && <Saplings month={step === 2 ? value : step === 0 ? 1 : 3} />}
      </div>
    </div>
  )
}
