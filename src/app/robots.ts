import type { MetadataRoute } from "next";

// App pessoal: nada para buscadores indexarem (a área logada já exige login; as telas de acesso
// não têm conteúdo público útil).
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
