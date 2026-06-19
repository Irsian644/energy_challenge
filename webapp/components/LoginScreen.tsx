'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Lock, Mail, Sparkles, Zap } from 'lucide-react'

export function LoginScreen({ onLogin }: { onLogin: (name: string) => void }) {
  const [email, setEmail] = useState('operator@voltguard.al')
  const [password, setPassword] = useState('demo1234')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const name = email.split('@')[0].replace(/[._]/g, ' ')
    onLogin(name.replace(/\b\w/g, (c) => c.toUpperCase()) || 'Operator')
  }

  return (
    <div className="env-bg min-h-screen w-full md:py-6">
      <div className="env-bg-soft relative mx-auto flex min-h-screen w-full max-w-[468px] flex-col overflow-hidden md:min-h-[900px] md:rounded-[44px] md:shadow-float md:ring-1 md:ring-black/5">
        {/* hero */}
        <div className="relative overflow-hidden bg-gradient-to-br from-brand-600 via-brand to-brand-400 px-7 pb-16 pt-16 text-white">
          <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-16 -left-8 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="relative"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-3xl bg-white/20 backdrop-blur-sm">
              <Zap className="h-7 w-7" fill="currentColor" />
            </span>
            <h1 className="mt-6 text-[30px] font-800 leading-[1.1] tracking-tight">
              Welcome to
              <br />
              VoltGuard AI
            </h1>
            <p className="mt-2 max-w-[280px] text-[13.5px] font-500 leading-relaxed text-white/85">
              AI-powered electricity theft & energy-loss intelligence.
            </p>
          </motion.div>
        </div>

        {/* form */}
        <motion.form
          onSubmit={submit}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="-mt-8 flex-1 rounded-t-[36px] bg-surface-2 px-6 pt-7"
        >
          <h2 className="text-[18px] font-800 tracking-tight text-ink">Sign in</h2>
          <p className="mt-1 text-[12.5px] font-500 text-ink-soft">Log in to your operator account.</p>

          <div className="mt-5 space-y-3">
            <Field icon={<Mail className="h-[18px] w-[18px]" />}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                autoCapitalize="none"
                className="w-full bg-transparent text-[14px] font-600 text-ink outline-none placeholder:text-ink-soft/60"
              />
            </Field>
            <Field icon={<Lock className="h-[18px] w-[18px]" />}>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full bg-transparent text-[14px] font-600 text-ink outline-none placeholder:text-ink-soft/60"
              />
            </Field>
          </div>

          <motion.button
            whileTap={{ scale: 0.97 }}
            type="submit"
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-3xl bg-gradient-to-br from-brand-600 to-brand-400 py-4 text-[14px] font-700 text-white shadow-glow"
          >
            Sign in <ArrowRight className="h-4 w-4" />
          </motion.button>

          <div className="mt-4 flex items-center gap-2 rounded-2xl bg-brand/5 px-3 py-2.5">
            <Sparkles className="h-4 w-4 shrink-0 text-brand" />
            <p className="text-[11.5px] font-500 text-ink-soft">
              Demo mode — any credentials work. Tap <b className="text-ink">Sign in</b> to continue.
            </p>
          </div>
        </motion.form>
      </div>
    </div>
  )
}

function Field({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-3xl bg-white px-4 py-3.5 shadow-soft">
      <span className="text-ink-soft">{icon}</span>
      {children}
    </div>
  )
}
