'use client'

import Link from 'next/link'
import { useCategories } from '@/lib/hooks/useProducts'
import { ScrollReveal } from '@/components/ui/scroll-reveal'
import { Card } from '@/components/ui/card'
import { ProductImage } from '@/components/ui/ProductImage'
import type { CategoryItem } from '@/lib/product-types'

interface CategoriesSectionProps {
  initialData?: CategoryItem[]
}

export function CategoriesSection({ initialData }: CategoriesSectionProps) {
  const { data: res, isLoading } = useCategories(initialData)

  const categories = res?.data ?? []

  return (
    <section className="relative border-b border-line py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className="text-center mb-16">
            <p className="mb-3 text-sm font-medium text-electric">Start with what matters</p>
            <h2 className="text-3xl font-display font-semibold tracking-tight text-paper sm:text-4xl lg:text-5xl">
              Find your next object
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-muted">
              Browse by category, then inspect the products in the space where they will live.
            </p>
          </div>
        </ScrollReveal>

        {isLoading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <Card key={i} className="min-h-50 animate-pulse sm:min-h-60" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5">
            {categories.slice(0, 8).map((category, index) => (
              <ScrollReveal key={category._id} delay={index * 0.1} direction="up">
                <Link href={`/products?category=${category.slug}`} className="group block">
                  <Card
                    className="relative flex min-h-50 cursor-pointer flex-col items-center justify-end overflow-hidden rounded-surface border border-line bg-panel p-0 text-center transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-electric/40 hover:shadow-soft sm:min-h-60"
                  >
                    {category.image ? (
                      <ProductImage
                        src={category.image}
                        alt={category.name}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        className="object-cover grayscale-[0.2] transition-[transform] duration-300 group-hover:scale-105 group-hover:grayscale-0"
                      />
                    ) : (
                      <div className="absolute inset-0 bg-panel-soft" />
                    )}

                    <div className="relative z-10 w-full bg-gradient-to-t from-black/60 via-black/30 to-transparent py-6 text-center">
                      <h3 className="text-base font-semibold text-paper sm:text-lg">
                        {category.name}
                      </h3>
                      <p className="mt-1 text-xs text-white/70">
                        {category.productCount.toLocaleString()} Products
                      </p>
                    </div>
                  </Card>
                </Link>
              </ScrollReveal>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
