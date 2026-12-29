import { BrandMark } from './BrandMark'
import './loader.css'

type TeamFlowLoaderProps = {
  label?: string
  page?: boolean
}

export function TeamFlowLoader({ label = 'Loading...', page = false }: TeamFlowLoaderProps) {
  return <div className={'tf-loader' + (page ? ' tf-loader--page' : '')} role="status" aria-live="polite">
    <span className="tf-loader__mark"><BrandMark /></span>
    <span className="tf-loader__label">{label}</span>
  </div>
}
