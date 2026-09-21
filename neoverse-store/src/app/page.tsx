import { AuthRedirect } from '@/components/auth/AuthRedirect'
import { HeroSection } from '@/components/landing/HeroSection'
import { FeaturedProducts } from '@/components/landing/FeaturedProducts'
import { CategoriesSection } from '@/components/landing/CategoriesSection'
import { CapabilitiesSection } from '@/components/landing/CapabilitiesSection'
import { HowARWorks } from '@/components/landing/HowARWorks'
import { ProofStrip } from '@/components/landing/ProofStrip'
import { NewsletterSection } from '@/components/landing/NewsletterSection'
import { getFeaturedProducts, getCategories } from '@/lib/services/product-service'
import type { ProductItem, CategoryItem } from '@/lib/product-types'

export default async function HomePage() {
  let featuredData: ProductItem[] = []
  let categoriesData: CategoryItem[] = []
  let productCount = 0

  try {
    const [featuredRes, catRes] = await Promise.allSettled([
      getFeaturedProducts(8),
      getCategories(),
    ])
    if (featuredRes.status === 'fulfilled') featuredData = featuredRes.value.data ?? []
    if (catRes.status === 'fulfilled') {
      categoriesData = catRes.value.data ?? []
      productCount = categoriesData.reduce((sum, category) => sum + (category.productCount ?? 0), 0)
    }
  } catch {}

  // Prefer a featured product with a verified 3D asset for the hero stage so the
  // inspection experience is real, not decorative.
  const heroProduct =
    featuredData.find((p) => Boolean(p.modelUrl)) || featuredData[0] || null

  return (
    <main>
      <AuthRedirect />
      <HeroSection heroProduct={heroProduct} productCount={productCount} />
      <CapabilitiesSection />
      <FeaturedProducts initialData={featuredData} />
      <CategoriesSection initialData={categoriesData} />
      <ProofStrip stats={{ products: productCount, categories: categoriesData.length }} />
      <HowARWorks />
      <NewsletterSection />
    </main>
  )
}
