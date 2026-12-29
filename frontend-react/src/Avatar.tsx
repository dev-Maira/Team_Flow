import { useId, useSyncExternalStore } from 'react'
import { getAvatar } from './preferences'
import { avatarPresets, type AvatarId } from './avatarPresets'


function subscribeToAvatars(listener: () => void) {
  window.addEventListener('storage', listener)
  window.addEventListener('teamflow-avatar-change', listener)
  return () => {
    window.removeEventListener('storage', listener)
    window.removeEventListener('teamflow-avatar-change', listener)
  }
}

export function UserAvatar({ userId, name, className }: { userId: number; name?: string; className?: string }) {
  const id = useSyncExternalStore(subscribeToAvatars, () => getAvatar(userId), () => null)
  return <Avatar id={id} name={name} className={className}/>
}
export function Avatar({ id, name, className = '' }: { id: AvatarId | null; name?: string; className?: string }) {
  const gradient = useId()
  const preset = avatarPresets.find(item => item.id === id)
  const initials = name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'TF'
  if (!preset) return <span className={'tf-avatar tf-avatar--initials ' + className} aria-hidden="true">{initials}</span>
  const robot = id === 'robot' || id === 'rover' || id === 'bot'
  const ear = preset.colors[1]
  return <span className={'tf-avatar ' + className} aria-hidden="true">
    <svg viewBox="0 0 100 100">
      <defs><linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
        <stop stopColor={preset.colors[0]}/><stop offset="1" stopColor={preset.colors[2]}/>
      </linearGradient></defs>
      <rect width="100" height="100" rx="22" fill={`url(#${gradient})`}/>
      <circle cx="79" cy="19" r="15" fill="#fff" opacity=".1"/>
      <path d="M15 100c2-19 15-28 35-28s33 9 35 28" fill={preset.colors[2]}/>
      {robot ? <>
        <path d="M50 28V16" stroke="#243b5c" strokeWidth="5" strokeLinecap="round"/>
        <circle cx="50" cy="14" r="5" fill={preset.colors[0]}/>
        <rect x="15" y="43" width="12" height="20" rx="5" fill={preset.colors[2]}/>
        <rect x="73" y="43" width="12" height="20" rx="5" fill={preset.colors[2]}/>
        <rect x="22" y="27" width="56" height="48" rx={id === 'rover' ? 18 : 12} fill={preset.colors[0]} stroke={ear} strokeWidth="3"/>
        <rect x="28" y="36" width="44" height="27" rx="10" fill="#20314d"/>
        <circle cx="39" cy="49" r="4" fill={preset.colors[0]}/><circle cx="61" cy="49" r="4" fill={preset.colors[0]}/>
        <path d="M43 67q7 5 14 0" fill="none" stroke="#344968" strokeWidth="2.5" strokeLinecap="round"/>
      </> : <>
        {(id === 'fox' || id === 'cat' || id === 'owl') && <g fill={ear} stroke={preset.colors[2]} strokeWidth="2">
          <path d="M23 40 20 15 42 31Z"/><path d="m77 40 3-25-22 16Z"/>
        </g>}
        {(['bear', 'panda', 'koala'].includes(id ?? '')) && <g fill={ear}>
          <circle cx="26" cy="33" r={id === 'koala' ? 14 : 11}/><circle cx="74" cy="33" r={id === 'koala' ? 14 : 11}/>
          <circle cx="26" cy="33" r="6" fill={preset.colors[0]}/><circle cx="74" cy="33" r="6" fill={preset.colors[0]}/>
        </g>}
        {id === 'bunny' && <g fill={ear}><ellipse cx="36" cy="25" rx="8" ry="19" transform="rotate(-12 36 25)"/>
          <ellipse cx="64" cy="25" rx="8" ry="19" transform="rotate(12 64 25)"/></g>}
        {id === 'dog' && <g fill={preset.colors[2]}><ellipse cx="23" cy="48" rx="10" ry="19" transform="rotate(13 23 48)"/>
          <ellipse cx="77" cy="48" rx="10" ry="19" transform="rotate(-13 77 48)"/></g>}
        {id === 'alien' && <g stroke={ear} strokeWidth="3" fill={preset.colors[0]}>
          <path d="m34 30-6-11m38 11 6-11"/><circle cx="27" cy="17" r="4"/><circle cx="73" cy="17" r="4"/></g>}
        <ellipse cx="50" cy="51" rx="29" ry="25" fill={preset.colors[0]} stroke={ear} strokeWidth="2"/>
        {(id === 'panda' || id === 'owl') && <g fill={preset.colors[2]} opacity=".8">
          <ellipse cx="37" cy="47" rx="10" ry="11"/><ellipse cx="63" cy="47" rx="10" ry="11"/></g>}
        {id === 'fox' && <path d="M23 50q9 24 27 24t27-24L50 64Z" fill="#ffe0ac" opacity=".85"/>}
        <g fill={id === 'panda' || id === 'owl' ? '#fff' : '#27334b'}>
          <ellipse cx="38" cy="47" rx="3.5" ry="4.5"/><ellipse cx="62" cy="47" rx="3.5" ry="4.5"/>
        </g>
        {id === 'koala' ? <ellipse cx="50" cy="55" rx="6" ry="8" fill="#405a76"/>
          : <path d="m46 55 4 3 4-3" fill="#49364c" stroke="#49364c" strokeWidth="2" strokeLinejoin="round"/>}
        <path d="M44 62q6 6 12 0" fill="none" stroke="#49364c" strokeWidth="2.3" strokeLinecap="round"/>
        <g fill="#f28e9d" opacity=".75"><ellipse cx="30" cy="57" rx="5" ry="3"/><ellipse cx="70" cy="57" rx="5" ry="3"/></g>
      </>}
    </svg>
  </span>
}
