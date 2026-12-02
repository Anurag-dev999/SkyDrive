'use client'

import { useState } from 'react'
import { useApp } from '@/context/app-context'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react'

interface ResetFormProps {
  onSwitchToLogin: () => void
}

export function ResetForm({ onSwitchToLogin }: ResetFormProps) {
  const { resetPassword } = useApp()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const trimmedEmail = email.trim()
    if (!trimmedEmail) {
      setError('Please enter your email address.')
      return
    }
    setLoading(true)
    try {
      const result = await resetPassword(trimmedEmail)
      if (result.success) {
        setSent(true)
      } else {
        setError(result.error || 'Failed to send reset link')
      }
    } catch {
      setError('Failed to send reset link. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <Card className="w-full max-w-md border-border shadow-sm">
        <CardHeader className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight text-foreground">Check your email</CardTitle>
          <CardDescription className="text-muted-foreground">
            We sent a password reset link to <span className="font-medium text-foreground">{email.trim()}</span>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={onSwitchToLogin} variant="outline" className="h-10 w-full">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to sign in
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full max-w-md border-border shadow-sm">
      <CardHeader className="space-y-1.5 text-center">
        <div className="mx-auto mb-1 flex h-11 w-11 items-center justify-center">
          <img src="/logo.svg" alt="SkyDrive Logo" className="h-full w-full object-contain" />
        </div>
        <CardTitle className="text-2xl font-bold tracking-tight text-foreground">Reset password</CardTitle>
        <CardDescription className="text-muted-foreground">
          {"Enter your email and we'll send you a reset link"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="reset-email" className="text-foreground">Email</Label>
            <Input
              id="reset-email"
              type="email"
              inputMode="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (error) setError('')
              }}
              autoComplete="email"
              aria-invalid={Boolean(error)}
              className="h-10 bg-background"
            />
          </div>
          <Button type="submit" disabled={loading} className="h-10 w-full">
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Send reset link
          </Button>
          <Button type="button" onClick={onSwitchToLogin} variant="ghost" className="h-10 w-full">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to sign in
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
