import { useEffect } from "react";

const SITE_URL = import.meta.env.VITE_SITE_URL || (import.meta.env.DEV ? window.location.origin : "https://astem-ssm.com");
type SeoProps = { title: string; description: string; path?: string; index?: boolean; structuredData?: Record<string, unknown> };

export default function Seo({ title, description, path = "/", index = false, structuredData }: SeoProps) {
  useEffect(() => {
    const url = `${SITE_URL}${path}`;
    document.title = title;
    const setMeta = (selector: string, attribute: string, content: string) => {
      let element = document.head.querySelector<HTMLMetaElement>(selector);
      if (!element) { element = document.createElement("meta"); element.setAttribute(attribute, selector.includes("property") ? selector.split('"')[1] : selector.split('"')[1]); document.head.appendChild(element); }
      element.content = content;
    };
    setMeta('meta[name="description"]', "name", description);
    setMeta('meta[name="robots"]', "name", index ? "index, follow, max-image-preview:large" : "noindex, nofollow");
    setMeta('meta[property="og:title"]', "property", title); setMeta('meta[property="og:description"]', "property", description); setMeta('meta[property="og:url"]', "property", url);
    setMeta('meta[name="twitter:title"]', "name", title); setMeta('meta[name="twitter:description"]', "name", description);
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) { canonical = document.createElement("link"); canonical.rel = "canonical"; document.head.appendChild(canonical); } canonical.href = url;
    document.getElementById("astem-seo-schema")?.remove();
    if (structuredData) { const schema = document.createElement("script"); schema.id = "astem-seo-schema"; schema.type = "application/ld+json"; schema.textContent = JSON.stringify(structuredData); document.head.appendChild(schema); }
    return () => { document.getElementById("astem-seo-schema")?.remove(); };
  }, [title, description, path, index, structuredData]);
  return null;
}
