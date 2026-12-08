import type { Metadata } from "next"
import { JetBrains_Mono, Space_Grotesk } from "next/font/google"
import "./globals.css"
import { Providers } from "@/lib/providers"
import { prisma } from "@/lib/prisma"
import { unstable_cache } from "next/cache"

const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains" })
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk" })

const getFaviconUrl = unstable_cache(
  async () => {
    try {
      const cfg = await prisma.siteConfig.findFirst({ select: { faviconUrl: true } })
      return cfg?.faviconUrl || null
    } catch {
      return null
    }
  },
  ["site-favicon"],
  { revalidate: 300, tags: ["site-config"] }
)

export async function generateMetadata(): Promise<Metadata> {
  const favicon = await getFaviconUrl().catch(() => null)
  return {
    title: "E-Learning QU",
    description: "Platform E-Learning modern untuk Guru dan Siswa",
    keywords: ["e-learning", "pendidikan", "sekolah", "belajar", "online"],
    icons: { icon: favicon || "/favicon.svg" },
  }
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className={`${jetbrains.variable} ${spaceGrotesk.variable} antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
