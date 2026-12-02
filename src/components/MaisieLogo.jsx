import { useState } from 'react'

export default function MaisieLogo({ size = 96, variant = 'mark', width, className, style }) {
  const isWordmark = variant === 'wordmark'
  const [failed, setFailed] = useState(false)

  if (failed) {
    return (
      <span
        className={`maisie-logo-fallback${isWordmark ? ' maisie-logo-fallback--wordmark' : ''}${className ? ` ${className}` : ''}`}
        aria-hidden={isWordmark ? undefined : 'true'}
        style={{
          width: isWordmark ? (width || 280) : size,
          height: isWordmark ? 'auto' : size,
          ...style,
        }}
      >
        {isWordmark ? 'Maisie Health' : 'M'}
      </span>
    )
  }

  return (
    <img
      src={isWordmark ? '/brand/maisie-health-logo.png' : '/brand/maisie-flower.png'}
      alt={isWordmark ? 'Maisie Health' : ''}
      aria-hidden={isWordmark ? undefined : 'true'}
      className={className}
      onError={() => setFailed(true)}
      style={{
        display: 'block',
        width: isWordmark ? (width || 280) : size,
        height: isWordmark ? 'auto' : size,
        objectFit: 'contain',
        ...style,
      }}
    />
  )
}
