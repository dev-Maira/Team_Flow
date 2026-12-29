export const avatarPresets = [
  { id: 'fox', name: 'Fox', colors: ['#ffb46b', '#df6945', '#553052'] },
  { id: 'cat', name: 'Cat', colors: ['#d0b5ff', '#9469d8', '#40325f'] },
  { id: 'bear', name: 'Bear', colors: ['#e8b587', '#ac744d', '#49364c'] },
  { id: 'bunny', name: 'Bunny', colors: ['#ffc5df', '#d983b7', '#573a71'] },
  { id: 'owl', name: 'Owl', colors: ['#ffd689', '#bc8451', '#39375e'] },
  { id: 'panda', name: 'Panda', colors: ['#e2efff', '#94adc9', '#34466d'] },
  { id: 'dog', name: 'Puppy', colors: ['#f4cd8f', '#c59158', '#56405b'] },
  { id: 'koala', name: 'Koala', colors: ['#b5d9eb', '#759dbb', '#35496b'] },
  { id: 'robot', name: 'Orbit', colors: ['#87f5f1', '#33a9ce', '#25426b'] },
  { id: 'rover', name: 'Rover', colors: ['#b6b4ff', '#7773df', '#353968'] },
  { id: 'bot', name: 'Pixel', colors: ['#a0f0c9', '#4bba9c', '#294b67'] },
  { id: 'alien', name: 'Nova', colors: ['#cbf58d', '#70c68d', '#31586c'] },
] as const

export type AvatarId = typeof avatarPresets[number]['id']
export function isAvatarId(value: unknown): value is AvatarId {
  return avatarPresets.some(preset => preset.id === value)
}
