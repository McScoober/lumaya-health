import PubertyDiagram from './PubertyDiagram.jsx'

function Calendars() {
  return [2, 30].map((day, index) => (
    <g key={day} transform={index ? 'translate(89 53) rotate(11)' : 'translate(49 42) rotate(-13)'}>
      <rect x="-25" y="-25" width="50" height="58" rx="7" fill="#ac8eac" opacity=".55" />
      <rect x="-25" y="-28" width="50" height="58" rx="7" fill="#fffdf7" />
      <path d="M-25-10V-21Q-25-28-18-28H18Q25-28 25-21V-10Z" fill={index ? '#845883' : '#a7496c'} />
      <path d="M-14-31v7M14-31v7" stroke="#4e354f" strokeWidth="3" strokeLinecap="round" />
      <text y="-14" textAnchor="middle" fill="#fff8f4" fontSize="10" fontWeight="700">May</text>
      <text y="19" textAnchor="middle" fill="#502244" fontSize="28" fontFamily="var(--font-head)" fontWeight="600">{day}</text>
    </g>
  ))
}

function Cleanser() {
  return (
    <g transform="rotate(-9 70 48)">
      <path d="M61 21V10H50M56 9H85L94 13" fill="none" stroke="#477f76" strokeWidth="6" strokeLinecap="round" />
      <rect x="54" y="16" width="26" height="11" rx="4" fill="#75aa9c" />
      <rect x="43" y="25" width="48" height="62" rx="13" fill="#6ca694" />
      <rect x="43" y="25" width="42" height="62" rx="13" fill="#95cdba" />
      <path fill="#fff7de" d="M43 42H85V73H43z" />
      <path fill="#438475" d="M64 47Q61 52 58 56a7 7 0 1 0 12 0Z" />
      {[[24, 38, 9], [35, 16, 5], [98, 25, 7], [105, 60, 12]].map(([x, y, r]) => (
        <g key={x}>
          <circle cx={x} cy={y} r={r} fill="#b7dfde" stroke="#76b0ad" />
          <circle cx={x - r * .3} cy={y - r * .3} r={r * .25} fill="white" />
        </g>
      ))}
    </g>
  )
}

function AlarmClock() {
  return (
    <g transform="translate(68 50) rotate(10)" strokeLinecap="round">
      <path d="M-24 26l-6 11M24 26l6 11M-20-20L-29-31M20-20L29-31" stroke="#804253" strokeWidth="6" />
      <path d="M-43-22Q-41-45-17-39ZM43-22Q41-45 17-39Z" fill="#bf6473" stroke="#bf6473" strokeWidth="5" strokeLinejoin="round" />
      <circle r="35" fill="#d57d80" />
      <circle r="29" fill="#fff6de" />
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M0-24v3" transform={`rotate(${i * 30})`} stroke="#975260" strokeWidth="2" />
      ))}
      <path d="M-12-7L0 0V-17" stroke="#573255" strokeWidth="3.5" fill="none" />
      <circle r="3.5" fill="#e5a048" />
    </g>
  )
}

export default function PracticeCover({ topic }) {
  if (topic === 'body') return <PubertyDiagram step={0} />
  return (
    <svg viewBox="0 0 136 96" aria-hidden="true">
      <ellipse cx="68" cy="86" rx="39" ry="4.5" fill="#553552" opacity=".09" />
      {topic === 'periods' && <Calendars />}
      {topic === 'skin' && <Cleanser />}
      {topic === 'tiredness' && <AlarmClock />}
    </svg>
  )
}
