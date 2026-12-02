'use client'

import { useState } from 'react'
import { LoginForm } from './login-form'
import { SignupForm } from './signup-form'
import { ResetForm } from './reset-form'
import { Cloud, Zap, ShieldCheck, CheckCircle2 } from 'lucide-react'

type AuthView = 'login' | 'signup' | 'reset'

interface FeatureProps {
  icon: React.ReactNode
  title: string
  description: string
}

function FeatureCard({ icon, title, description }: FeatureProps) {
  return (
    <div className="flex items-start gap-3.5 rounded-xl border border-white/12 bg-white/[0.06] p-4 backdrop-blur-sm transition-colors duration-200 hover:bg-white/[0.09]">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/12 text-blue-100">
        {icon}
      </div>
      <div>
        <p className="text-sm font-semibold text-white">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-blue-100/75">{description}</p>
      </div>
    </div>
  )
}

function DotGrid() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.05]" aria-hidden="true">
      <defs>
        <pattern id="dot-grid" x="0" y="0" width="28" height="28" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" fill="white" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#dot-grid)" />
    </svg>
  )
}

export function AuthPage() {
  const [view, setView] = useState<AuthView>('login')

  const features: FeatureProps[] = [
    {
      icon: <Cloud className="h-5 w-5" />,
      title: 'Private Cloud Vault',
      description: 'Every file lives in an isolated, RLS-protected bucket accessible only to you.',
    },
    {
      icon: <Zap className="h-5 w-5" />,
      title: 'Resumable Transfers',
      description: 'Standard and chunked resumable uploads with instant signed-URL previews.',
    },
    {
      icon: <ShieldCheck className="h-5 w-5" />,
      title: 'Controlled Link Sharing',
      description: 'Generate or revoke public share links in one click with live preview support.',
    },
  ]

  return (
    <main className="flex min-h-dvh w-full flex-col bg-background lg:flex-row">
      {/* Left Hero Panel */}
      <section
        className="relative flex w-full flex-col justify-center overflow-hidden px-6 py-10 sm:px-12 lg:w-[54%] lg:px-16 lg:py-16 xl:px-24"
        style={{
          background:
            'linear-gradient(145deg, #1E3A8A 0%, #1D4ED8 42%, #0F172A 100%)',
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-36 -left-36 h-[420px] w-[420px] rounded-full bg-blue-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-0 h-[340px] w-[340px] rounded-full bg-sky-400/15 blur-3xl"
        />

        <DotGrid />

        <div className="relative z-10 mx-auto w-full max-w-lg lg:mx-0">
          <div className="mb-6 flex items-center gap-3 lg:mb-10">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 shadow-sm">
              <img src="/logo.svg" alt="SkyDrive Logo" className="h-7 w-7 object-contain" />
            </div>
            <span className="text-lg font-bold tracking-tight text-white">SkyDrive</span>
          </div>

          <h1 className="mb-3 text-3xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-4xl lg:mb-5 lg:text-5xl">
            Your files,{' '}
            <span className="text-blue-200">organized and secure.</span>
          </h1>

          <p className="max-w-md text-sm leading-relaxed text-blue-100/80 sm:text-base lg:mb-8">
            Fast cloud storage with instant previews, private vault isolation, and one-click sharing.
          </p>

          <div className="hidden flex-col gap-3 lg:flex lg:mb-8">
            {features.map((f) => (
              <FeatureCard key={f.title} {...f} />
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-blue-100/70 lg:mt-0">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
              5 GB Free Vault
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
              Row-Level Security
            </span>
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
              Signed URL Previews
            </span>
          </div>
        </div>
      </section>

      {/* Right Auth Panel */}
      <section className="relative flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-10 lg:py-0">
        <div className="w-full max-w-md">
          {view === 'login' && (
            <LoginForm
              onSwitchToSignup={() => setView('signup')}
              onSwitchToReset={() => setView('reset')}
            />
          )}
          {view === 'signup' && <SignupForm onSwitchToLogin={() => setView('login')} />}
          {view === 'reset' && <ResetForm onSwitchToLogin={() => setView('login')} />}
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          SkyDrive Cloud Storage &middot; Private &amp; Encrypted
        </p>
      </section>
    </main>
  )
}
