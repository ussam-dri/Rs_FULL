export function pageHead(title: string, description = "Dar Idtnaine - Café & Restaurant à Bensergao, Agadir. Cuisine marocaine et café.") {
  return { meta: [{ title: `${title} | Dar Idtnaine` }, { name: "description", content: description }, { property: "og:title", content: `${title} | Dar Idtnaine` }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] };
}
