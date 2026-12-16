export type Locale = "en" | "it"

/** Routes that have dedicated Italian counterparts under /it/... (normalized without trailing slash). */
const TRANSLATED_ROUTES = new Set<string>([
  "/",
  "/research",
  "/cv",
  "/crati-twin",
  "/crati-twin/technical-report",
])

export function getLocale(url: URL): Locale {
  return url.pathname === "/it" || url.pathname.startsWith("/it/") ? "it" : "en"
}

/** Strip leading /it prefix and trailing slash (preserving "/"). */
export function stripLocalePath(pathname: string): string {
  let p = pathname.replace(/\/+$/, "") || "/"
  if (p === "/it") return "/"
  if (p.startsWith("/it/")) {
    p = p.slice(3) || "/"
  }
  return p
}

/** Compute the clean URL when switching to the target locale (with fallback to /it/ or /). */
export function switchLocaleHref(pathname: string, target: Locale): string {
  const base = stripLocalePath(pathname)
  if (target === "en") {
    if (base === "/") return "/"
    return base.startsWith("/crati-twin") ? `${base}/` : base
  }
  if (TRANSLATED_ROUTES.has(base)) {
    return base === "/" ? "/it/" : `/it${base}/`
  }
  return "/it/"
}

export interface NavItem {
  text: string
  href: string
  matchKey: string
}

export function getNavLinks(locale: Locale): NavItem[] {
  if (locale === "it") {
    return [
      { text: "Ricerca", href: "/it/research/", matchKey: "/research" },
      { text: "Pubblicazioni", href: "/publications", matchKey: "/publications" },
      { text: "Software", href: "/software", matchKey: "/software" },
      { text: "Didattica", href: "/teaching", matchKey: "/teaching" },
      { text: "Esperienza", href: "/experience", matchKey: "/experience" },
      { text: "Notizie", href: "/news", matchKey: "/news" },
      { text: "CV", href: "/it/cv/", matchKey: "/cv" },
    ]
  }
  return [
    { text: "Research", href: "/research", matchKey: "/research" },
    { text: "Publications", href: "/publications", matchKey: "/publications" },
    { text: "Software", href: "/software", matchKey: "/software" },
    { text: "Teaching", href: "/teaching", matchKey: "/teaching" },
    { text: "Experience", href: "/experience", matchKey: "/experience" },
    { text: "News", href: "/news", matchKey: "/news" },
    { text: "CV", href: "/cv", matchKey: "/cv" },
  ]
}

export const CHROME_TEXT = {
  en: {
    skip: "Skip to content",
    home: "Home",
    search: "Search",
    theme: "Theme",
    toggleTheme: "Toggle light and dark theme",
    openMenu: "Open menu",
    langLabel: "Language",
    affiliation: "Department of Civil Engineering, University of Calabria",
    place: "Rende, Italy",
    privacy: "Privacy",
    builtWith: "Built with Astro",
  },
  it: {
    skip: "Vai al contenuto",
    home: "Home",
    search: "Cerca",
    theme: "Tema",
    toggleTheme: "Cambia tema chiaro/scuro",
    openMenu: "Apri menu",
    langLabel: "Lingua",
    affiliation: "Dipartimento di Ingegneria Civile, Università della Calabria",
    place: "Rende (CS), Italia",
    privacy: "Privacy",
    builtWith: "Realizzato con Astro",
  },
} as const
