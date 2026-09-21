'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { motion, useScroll, useTransform } from 'framer-motion'
import { ArrowRight, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { HeroProductStage } from '@/components/landing/HeroProductStage'
import type { ProductItem } from '@/lib/product-types'

const easeOut: [number, number, number, number] = [0.25, 0.1, 0.25, 1]

interface HeroSectionProps {
  heroProduct: ProductItem | null
  productCount: number
}

export function HeroSection({ heroProduct, productCount }: HeroSectionProps) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [0, 120])
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0])

  return (
    <section ref={ref} className="relative overflow-hidden border-b border-line">
      <div className="relative mx-auto grid min-h-[calc(100dvh-4rem)] max-w-7xl items-center gap-12 px-6 py-16 sm:px-8 lg:grid-cols-[1fr_0.9fr] lg:gap-16 lg:px-10 lg:py-20">
        <motion.div style={{ y, opacity }} className="max-w-2xl">
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: easeOut }}
            className="mb-6 flex items-center gap-2 text-sm font-medium text-electric"
          >
            <span className="h-px w-8 bg-electric" aria-hidden="true" />
            Product inspection, before checkout
          </motion.p>
          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.08, ease: easeOut }}
            className="max-w-xl text-balance font-display text-5xl font-semibold leading-[1.02] tracking-[-0.045em] text-paper sm:text-6xl lg:text-6xl xl:text-7xl"
          >
            Make the decision before the delivery.
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.16, ease: easeOut }}
            className="mt-7 max-w-lg text-lg leading-relaxed text-muted"
          >
            Compare useful details, inspect supported products in 3D, and reach checkout with fewer unanswered questions.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.24, ease: easeOut }}
            className="mt-9 flex flex-col gap-3 sm:flex-row"
          >
            <Link href="/products" className="w-full sm:w-auto">
              <Button size="xl">
                Explore products
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/vr-showroom" className="w-full sm:w-auto">
              <Button variant="secondary" size="xl">
                Visit the showroom
              </Button>
            </Link>
          </motion.div>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.65, delay: 0.4, ease: easeOut }}
            className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted"
          >
            <span className="flex items-center gap-2">
              <Check className="h-4 w-4 text-accent" /> Price and stock shown clearly
            </span>
            <span className="flex items-center gap-2">
              <Check className="h-4 w-4 text-electric" /> 3D and AR tools where supported
            </span>
            <span className="flex items-center gap-2">
              <span className="tabular-nums text-white/60">{productCount} products</span>
            </span>
          </motion.div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.12, ease: easeOut }}
          className="relative mx-auto w-full max-w-155"
        >
          <div className="mb-3 flex items-center justify-between px-1 text-xs text-muted">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-accent" />
              Product evidence stage
            </span>
            {heroProduct?.modelUrl ? (
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-electric" />
                Drag to inspect
              </span>
            ) : (
              <span>Image inspection</span>
            )}
          </div>
          <div className="rounded-media border border-line bg-panel p-2 shadow-elevated sm:p-3">
            <HeroProductStage product={heroProduct} />
          </div>
        </motion.div>
      </div>
    </section>
  )
}
