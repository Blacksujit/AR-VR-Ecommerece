'use client'

import { Package, Grid2x2, Tag, Ruler, Check } from 'lucide-react'
import type { ComponentType } from 'react'
import { ScrollReveal } from '@/components/ui/scroll-reveal'
import { Button } from '@/components/ui/button'
import Link from 'next/link'

interface ProofStripProps {
  stats: {
    products: number
    categories: number
  }
}

interface Stat {
  label: string
  value: string | number
  icon: ComponentType<{ className?: string }>
  tone?: 'electric' | 'accent' | 'muted'
}

const iconColor = {
  electric: 'text-electric',
  accent: 'text-accent',
  muted: 'text-muted',
}

export function ProofStrip({ stats }: ProofStripProps) {
  const statList: Stat[] = [
    { label: 'Objects', value: stats.products, icon: Package, tone: 'muted' },
    { label: 'Categories', value: stats.categories, icon: Grid2x2, tone: 'muted' },
    { label: 'Pricing', value: 'Server-verified', icon: Tag, tone: 'electric' },
    { label: 'Inspection', value: '3D & AR where supported', icon: Ruler, tone: 'electric' },
    { label: 'Checkout', value: 'Stock checked live', icon: Check, tone: 'accent' },
  ]

  return (
    <section className="border-b border-line py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
        <ScrollReveal>
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-paper sm:text-4xl lg:text-5xl">
              Confidence, proved before you buy.
            </h2>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted">
              These are the guarantees the interface keeps, not opinions about it.
            </p>
          </div>
        </ScrollReveal>

        <div className="mt-12 grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-5">
          {statList.map((stat, index) => {
            const Icon = stat.icon
            const tone = iconColor[stat.tone ?? 'muted']
            return (
              <ScrollReveal key={stat.label} delay={index * 0.06} direction="up">
                <div className="bg-ink p-6">
                  <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-faint">
                    <Icon className={`h-3.5 w-3.5 ${tone}`} aria-hidden="true" />
                    {stat.label}
                  </div>
                  <p className={`text-2xl font-medium tabular-nums ${stat.tone === 'electric' ? 'text-electric' : stat.tone === 'accent' ? 'text-accent' : 'text-paper'}`}>
                    {typeof stat.value === 'number' ? `${stat.value}` : stat.value}
                  </p>
                </div>
                </ScrollReveal>
              )
            })}
          </div>

        <ScrollReveal delay={0.4} direction="up">
          <div className="mt-10 flex flex-wrap items-center gap-4 text-sm">
            <Link href="/products">
              <Button variant="secondary" size="sm">
                Browse {stats.products} objects
              </Button>
            </Link>
            <span className="text-xs text-muted">
              Prices, stock, and inspection tools all come from the server at checkout.
            </span>
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}
