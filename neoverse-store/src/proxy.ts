import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

function isProtectedPath(pathname: string): boolean {
  const protectedPaths = ['/dashboard', '/wishlist', '/checkout', '/orders']
  return protectedPaths.some(path => pathname.startsWith(path))
}

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl

  const isProtected = isProtectedPath(pathname)
  if (isProtected) {
    const authToken = req.cookies.get('__session')?.value
    if (!authToken) {
      const homeUrl = new URL('/', req.url)
      homeUrl.searchParams.set('login', 'true')
      homeUrl.searchParams.set('returnUrl', pathname)
      return NextResponse.redirect(homeUrl)
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!_next|_vercel|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|json)).*)',
  ],
}
