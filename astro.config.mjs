import { defineConfig } from "astro/config"
import mdx from "@astrojs/mdx"
import sitemap from "@astrojs/sitemap"
import tailwind from "@astrojs/tailwind"
import solidJs from "@astrojs/solid-js"

// SITE_URL is set by the GitHub Pages workflow; change the fallback once the final URL is known.
export default defineConfig({
  site: process.env.SITE_URL ?? "https://giubrune.github.io",
  i18n: {
    defaultLocale: "en",
    locales: ["en", "it"],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  integrations: [
    mdx(),
    sitemap({
      i18n: { defaultLocale: "en", locales: { en: "en", it: "it" } },
    }),
    solidJs(),
    tailwind({ applyBaseStyles: false }),
  ],
})
