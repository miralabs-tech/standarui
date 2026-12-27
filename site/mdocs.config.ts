import { readdirSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "@standarx/mdocs/config";

const sheets = readdirSync(path.join(import.meta.dirname, "../packages/core/src/site"))
  .filter((file) => file.endsWith(".css"))
  .sort()
  .map((file) => `../packages/core/src/site/${file}`);

export default defineConfig({
  siteName: "standarui",
  base: "/standarui/",
  icon: "./icon.svg",
  contentDir: "content",
  locales: ["en", "fr"],
  demosDir: "demos",
  apiDir: "../packages/react/api",
  categories: [
    {
      slug: "start",
      label: "Getting started",
      labels: { fr: "Prise en main" },
      blurb: "What standarui is and how it reaches your app.",
      blurbs: { fr: "Ce qu'est standarui et comment il arrive dans votre app." },
    },
    {
      slug: "components",
      label: "Components",
      labels: { fr: "Composants" },
      blurb: "Headless parts and their composed forms.",
      blurbs: { fr: "Les parties headless et leurs formes composées." },
    },
    {
      slug: "effects",
      label: "Effects",
      labels: { fr: "Effets" },
      blurb: "Decorative effects given to the ref of any element.",
      blurbs: { fr: "Des effets décoratifs donnés à la ref de n'importe quel élément." },
    },
    {
      slug: "site-effects",
      label: "Site effects",
      labels: { fr: "Effets de site" },
      blurb: "Effects for showcase pages, each with its own stylesheet.",
      blurbs: { fr: "Des effets pour les pages vitrines, chacun avec sa feuille de style." },
    },
  ],
  stylesheets: ["@standarx/mdocs/styles/docs.css", ...sheets, "./demo.css"],
});
