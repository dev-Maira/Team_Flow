import { useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { Mark, WorkspaceArt } from './LoginPage'
import './register.css'

type Field = 'name' | 'email' | 'password' | 'confirm'
type Values = Record<Field, string>
type Errors = Partial<Record<Field, string>>
const emptyValues: Values = { name: '', email: '', password: '', confirm: '' }

function validate(values: Values): Errors {
  const errors: Errors = {}
  if (!values.name.trim()) errors.name = 'Enter your full name.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.'
  }
  if (values.password.length < 8) errors.password = 'Use at least 8 characters.'
  if (!values.confirm) errors.confirm = 'Confirm your password.'
  else if (values.confirm !== values.password) errors.confirm = 'Passwords must match.'
  return errors
}

export function RegisterPage() {
  const [values, setValues] = useState<Values>(emptyValues)
  const [errors, setErrors] = useState<Errors>({})
  const [visible, setVisible] = useState({ password: false, confirm: false })
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState('')

  function update(field: Field, value: string) {
  setValues(previous => ({ ...previous, [field]: value }))
  setErrors(previous => ({ ...previous, [field]: undefined }))
  setServerError('')
}

async function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault()

  const next = validate(values)
  setErrors(next)

  if (Object.keys(next).length > 0) {
    const first = Object.keys(next)[0] as Field
    document.getElementById('register-' + first)?.focus()
    return
  }

  setSubmitting(true)
  setServerError('')

  try {
    const response = await fetch('https://teamflow-production-0c0f1cab.up.railway.app/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.detail || 'Registration failed.')
    }

    window.location.href = '/login'
  } catch (error) {
    setServerError(
      error instanceof Error ? error.message : 'Something went wrong.'
    )
  } finally {
    setSubmitting(false)
  }
}
  function field(name: Field, label: string, placeholder: string, autoComplete: string) {
    const secret = name === 'password' || name === 'confirm'
    const shown = secret && visible[name]
    const id = 'register-' + name
    return <div className="register-field">
      <label htmlFor={id}>{label}</label>
      <div className="register-input-wrap">
        <input
          id={id}
          type={secret ? (shown ? 'text' : 'password') : name === 'email' ? 'email' : 'text'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={values[name]}
          onChange={event => update(name, event.target.value)}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={errors[name] ? id + '-error' : undefined}
          required
        />
        {secret && <button type="button" className="register-toggle"
          aria-label={(shown ? 'Hide ' : 'Show ') + (name === 'confirm' ? 'confirmed password' : 'password')}
          aria-pressed={shown}
          onClick={() => setVisible(previous => ({ ...previous, [name]: !previous[name] }))}>
          {shown ? 'Hide' : 'Show'}
        </button>}
      </div>
      {errors[name] && <small id={id + '-error'} className="register-error">{errors[name]}</small>}
    </div>
  }

  return <div className="login-site register-site">
    <header className="login-header">
      <a className="login-brand" href="/"><Mark/> TeamFlow</a>
      <a className="login-back" href="/login">Back to login</a>
    </header>
    <main className="login-main register-main">
      <motion.section className="login-visual" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .45 }}>
        <div className="login-eyebrow"><span/> TEAM COLLABORATION</div>
        <WorkspaceArt/>
        <h2>Join your team.<br/><em>Get in sync.</em></h2>
        <p>Create a TeamFlow account to collaborate on workspaces and tasks.</p>
      </motion.section>
      <motion.section className="login-card" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .35 }}>
        <div className="login-card-mark"><Mark/></div>
        <div className="login-eyebrow"><span/> TEAMFLOW ACCOUNT</div>
        <h1>Create your account</h1>
        <p>Enter your details to get started with TeamFlow.</p>
        <form className="register-fields" onSubmit={submit} noValidate>
          {field('name', 'Full name', 'Your full name', 'name')}
          {field('email', 'Email address', 'you@example.com', 'email')}
          {field('password', 'Password', 'At least 8 characters', 'new-password')}
          {field('confirm', 'Confirm password', 'Re-enter your password', 'new-password')}

          <button
            className="register-submit"
            type="submit"
            disabled={submitting}
          >
            {submitting ? 'Creating account...' : 'Create account'}
            {!submitting && <span aria-hidden="true">→</span>}
          </button>

          {serverError && (
            <p className="register-error" role="alert">
              {serverError}
            </p>
          )}
          </form>

          <p className="register-login">
            Already have an account? <a href="/login">Sign in</a>
          </p>
          </motion.section>
          </main>
          </div>
}
