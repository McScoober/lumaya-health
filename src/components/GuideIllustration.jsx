const drawings = {
  skin: (
    <>
      <path d="M67 22C56 9 33 14 33 33Q33 38 27 45Q25 48 33 48L35 57Q35 65 44 63Q55 61 60 53M47 63Q46 69 41 73" />
      <path d="M39 35q5 4 11-1M35 55q5 0 8-3" />
      <g fill="currentColor" stroke="none">
        <circle cx="48" cy="45" r="1.35" />
        <circle cx="53" cy="42" r="1.35" />
        <circle cx="55" cy="48" r="1.35" />
      </g>
    </>
  ),
  periods: (
    <path d="M48 15C43 27 28 39 28 50A20 20 0 0 0 68 50C68 39 53 27 48 15ZM36 50q0 9 9 12" />
  ),
  tiredness: (
    <>
      <path d="M50 16A27 27 0 1 0 74 51A23 23 0 0 1 50 16Z" />
      <path d="M64 19Q65 27 72 28Q65 29 64 37Q63 29 56 28Q63 27 64 19Z" fill="currentColor" stroke="none" />
    </>
  ),
  body: (
    <path d="M43 70Q42 50 52 35M45 50Q24 50 22 29Q43 29 45 50ZM51 37Q50 16 74 15Q72 36 51 37Z" />
  ),
}

export default function GuideIllustration({ topic, compact = false }) {
  return (
    <svg
      className="guide-art"
      data-topic={topic}
      viewBox={compact ? '16 11 64 64' : '0 0 96 86'}
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path fill="var(--guide-tint)" fillOpacity=".76" d="M18 48C15 32 29 20 46 18S76 24 78 40S68 68 50 69S21 64 18 48Z" />
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {drawings[topic]}
      </g>
    </svg>
  )
}
