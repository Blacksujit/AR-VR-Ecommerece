'use client'

import ProductViewer from '@/components/product/ProductViewer'
import { ProductImage } from '@/components/ui/ProductImage'
import { Badge } from '@/components/ui/badge'
import { formatPrice, calculateDiscountedPrice } from '@/lib/utils'
import { Star, Ruler } from 'lucide-react'
import type { ProductItem } from '@/lib/product-types'

const stockStatus = (product: ProductItem) => {
  if (product.stock <= 0) return { label: 'Out of stock', tone: 'error', icon: true }
  if (product.stock <= 8) return { label: `Only ${product.stock} left`, tone: 'warning', icon: true }
  return { label: 'In stock', tone: 'success', icon: false }
}

export function HeroProductStage({ product }: { product: ProductItem | null }) {
  if (!product) {
    return (
      <div className="relative aspect-[4/3] overflow-hidden rounded-media border border-line bg-ink">
        <div className="flex h-full w-full items-center justify-center text-center text-faint">
          <Ruler className="h-6 w-6" />
          <span className="ml-2 text-xs uppercase tracking-[0.18em]">No featured product</span>
        </div>
      </div>
    )
  }

  const hasModel = Boolean(product.modelUrl)
  const status = stockStatus(product)
  const price = calculateDiscountedPrice(product.price, product.discount)

  return (
    <div className="w-full">
      <div className="relative aspect-[4/3] overflow-hidden rounded-media border border-line bg-ink">
        {hasModel ? (
          <ProductViewer
            modelUrl={product.modelUrl}
            imageUrl={product.images?.[0]}
            productName={product.name}
            specifications={product.specifications}
            isARSupported={product.isARSupported}
            isVRSupported={product.isVRSupported}
          />
        ) : (
          <>
            <ProductImage
              src={product.images?.[0]}
              alt={product.name}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
            />
            <Badge
              variant={status.tone as 'success' | 'warning' | 'error'}
              className="absolute left-3 top-3"
            >
              {status.label}
            </Badge>
          </>
        )}
      </div>

      <div className="mt-5 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-faint">{product.brand}</p>
          <p className="font-display text-xl font-medium leading-tight text-paper">{product.name}</p>
        </div>
        <div className="text-right">
          <p className="tabular-nums text-2xl font-medium text-paper">
            {formatPrice(price)}
            {product.discount > 0 && (
              <span className="ml-2 text-sm font-normal text-muted line-through">
                {formatPrice(product.price)}
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-4 text-xs text-muted">
        <div className="flex items-center gap-1.5">
          <Star className="h-3 w-3 fill-warning text-warning" />
          <span className="tabular-nums text-white/60">{product.rating.toFixed(1)} · {product.numReviews} reviews</span>
        </div>
        <div className="flex items-center gap-2">
          {hasModel && product.isARSupported && (
            <span className="text-electric">AR available</span>
          )}
          {hasModel && product.isVRSupported && (
            <span className="text-electric">VR compatible</span>
          )}
          {!hasModel && (
            <span className="text-faint">Image inspection</span>
          )}
        </div>
      </div>
    </div>
  )
}
