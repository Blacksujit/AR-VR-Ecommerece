'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useAuth } from '@/components/auth/AuthContext'
import { Button } from '@/components/ui/button'
import { api, type ApiResponse } from '@/lib/api'
import { formatPrice } from '@/lib/utils'
import { AlertCircle, ArrowLeft, Loader2, Printer } from 'lucide-react'

interface InvoiceLine {
  product?: { name?: string; slug?: string }
  quantity: number
  price?: number
}

interface InvoiceOrder {
  _id: string
  invoiceNumber?: string
  createdAt: string
  paidAt?: string
  status: string
  paymentMethod: string
  isPaid: boolean
  items: InvoiceLine[]
  itemsPrice: number
  shippingPrice: number
  taxPrice: number
  totalPrice: number
  shippingAddress?: {
    fullName?: string
    phone?: string
    street?: string
    city?: string
    state?: string
    zip?: string
    country?: string
  }
}

const label = 'text-xs font-semibold uppercase tracking-[0.18em] text-[#8a93a1]'
const muted = 'text-[#5b6472]'

export default function InvoicePage() {
  const params = useParams<{ id: string }>()
  const orderId = params?.id
  const { user } = useAuth()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['invoice', orderId],
    queryFn: () => api.get<ApiResponse<InvoiceOrder>>(`/orders/${orderId}`),
    enabled: !!user && !!orderId,
  })

  const order = data?.data

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (isError || !order) {
    return (
      <div className="py-20 text-center">
        <AlertCircle className="mx-auto mb-4 h-12 w-12 text-warning" />
        <h1 className="text-xl font-semibold">Invoice Not Found</h1>
        <p className="mt-2 text-sm text-muted">We could not locate an invoice for this order.</p>
        <Link href="/dashboard/orders" className="mt-6 inline-block">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Back to orders
          </Button>
        </Link>
      </div>
    )
  }

  const address = order.shippingAddress ?? {}
  const cityLine = [address.city, address.state, address.zip].filter(Boolean).join(', ')
  const paidAt = order.paidAt ? new Date(order.paidAt) : null
  const dateFormat: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/dashboard/orders"
          className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-paper"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to orders
        </Link>
        <Button variant="secondary" size="sm" onClick={() => window.print()}>
          <Printer className="h-4 w-4" />
          Print / Save as PDF
        </Button>
      </div>

      <article className="invoice-sheet mx-auto w-full max-w-3xl rounded-surface bg-white p-8 text-[#12141a] shadow-[0_18px_48px_rgba(0,0,0,0.38)] sm:p-10">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-[#e2e4e9] pb-6">
          <div>
            <p className="font-display text-2xl font-semibold tracking-tight">NeoVerse</p>
            <p className={`mt-1 text-sm ${muted}`}>Immersive AR/VR commerce</p>
          </div>
          <div className="text-right">
            <p className={label}>Invoice</p>
            <p className="mt-1 font-mono text-lg font-semibold">
              {order.invoiceNumber || `INV-${order._id.slice(-8).toUpperCase()}`}
            </p>
            <span
              className={`mt-2 inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${
                order.isPaid
                  ? 'border-[#3f7d20]/25 bg-[#3f7d20]/10 text-[#3f7d20]'
                  : 'border-[#b4761a]/25 bg-[#b4761a]/10 text-[#b4761a]'
              }`}
            >
              {order.isPaid ? 'Paid' : 'Unpaid'}
            </span>
          </div>
        </header>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <p className={label}>Billed to</p>
            <div className="mt-2 space-y-0.5 text-sm">
              <p className="font-medium">{user?.name}</p>
              <p className={muted}>{user?.email}</p>
            </div>
          </div>
          <div>
            <p className={label}>Ship to</p>
            <div className={`mt-2 space-y-0.5 text-sm ${muted}`}>
              <p className="font-medium text-[#12141a]">{address.fullName || user?.name}</p>
              {address.street && <p>{address.street}</p>}
              {cityLine && <p>{cityLine}</p>}
              {address.country && <p>{address.country}</p>}
              {address.phone && <p>{address.phone}</p>}
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-6 border-t border-[#e2e4e9] pt-6 sm:grid-cols-3">
          <div>
            <p className={label}>Invoice date</p>
            <p className="mt-1 text-sm">{new Date(order.createdAt).toLocaleDateString('en-US', dateFormat)}</p>
          </div>
          <div>
            <p className={label}>Payment method</p>
            <p className="mt-1 text-sm capitalize">{order.paymentMethod || 'Card'}</p>
          </div>
          <div>
            <p className={label}>Order reference</p>
            <p className="mt-1 font-mono text-sm">#{order._id.slice(-8).toUpperCase()}</p>
          </div>
        </div>

        <table className="mt-8 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-[#e2e4e9] text-left text-xs uppercase tracking-[0.14em] text-[#8a93a1]">
              <th className="pb-3 font-semibold">Item</th>
              <th className="pb-3 text-center font-semibold">Qty</th>
              <th className="pb-3 text-right font-semibold">Unit price</th>
              <th className="pb-3 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((line, i) => (
              <tr key={`${line.product?.slug || 'item'}-${i}`} className="border-b border-[#f0f1f4]">
                <td className="py-3 pr-4 font-medium">{line.product?.name || 'Product'}</td>
                <td className="py-3 text-center tabular-nums">{line.quantity}</td>
                <td className={`py-3 text-right tabular-nums ${muted}`}>{formatPrice(line.price ?? 0)}</td>
                <td className="py-3 text-right font-medium tabular-nums">
                  {formatPrice((line.price ?? 0) * line.quantity)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 flex justify-end">
          <dl className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className={muted}>Subtotal</dt>
              <dd className="tabular-nums">{formatPrice(order.itemsPrice)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className={muted}>Shipping</dt>
              <dd className="tabular-nums">
                {order.shippingPrice === 0 ? 'Free' : formatPrice(order.shippingPrice)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className={muted}>Tax</dt>
              <dd className="tabular-nums">{formatPrice(order.taxPrice)}</dd>
            </div>
            <div className="flex justify-between border-t border-[#e2e4e9] pt-2 text-base font-semibold">
              <dt>Total paid</dt>
              <dd className="tabular-nums">{formatPrice(order.totalPrice)}</dd>
            </div>
          </dl>
        </div>

        <footer className={`mt-8 border-t border-[#e2e4e9] pt-4 text-xs ${muted}`}>
          {paidAt && <p>Paid on {paidAt.toLocaleDateString('en-US', dateFormat)}.</p>}
          <p className="mt-1">
            Questions about this invoice? Reply to your order confirmation email and we will help.
          </p>
        </footer>
      </article>
    </div>
  )
}
