'use client'

import { Suspense } from 'react'
import { LoadingState } from '@/components/AsyncState'
import CustomerPageInner from './CustomerPageInner'

export default function CustomerPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading investigation…" className="min-h-[60vh]" />}>
      <CustomerPageInner />
    </Suspense>
  )
}
