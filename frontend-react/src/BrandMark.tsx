import { useId } from 'react'

export function BrandMark() {
  const gradient = useId()
  return <svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true">
    <defs><linearGradient id={gradient} x2="1" y2="1"><stop stopColor="#62f3ed"/><stop offset=".52" stopColor="#48a5ff"/><stop offset="1" stopColor="#a56aff"/></linearGradient></defs>
    <path d="M18 2 34 11 18 20 2 11Z M2 15l16 9 16-9v5l-16 9L2 20Z" fill={`url(#${gradient})`}/>
    <path d="m2 24 16 9 16-9" fill="none" stroke={`url(#${gradient})`} strokeWidth="3" strokeLinejoin="round"/>
  </svg>
}
