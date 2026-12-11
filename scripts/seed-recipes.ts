// The household's Recipes (docs/adr/0032): this file is their source until they are edited in the
// app. Every deploy upserts them after the migrations (docker-compose.prod.yml); `pnpm db:seed` locally.
// shortcut: a recipe removed here stays in the table, delete its row by hand until the app edits recipes
import { sql } from "drizzle-orm";

import { db } from "@/lib/db/drizzle";
import { recipes } from "@/lib/db/schema";

const RECIPES: (typeof recipes.$inferInsert)[] = [
  {
    slug: "granola",
    pictureAssetId: "14061d53-8941-4b1e-9d50-bbfee8f72e8f",
    de: {
      title: "Granola",
      ingredients: [
        "300 g Haferflocken",
        "50 g Mandeln (ganz oder grob gehackt)",
        "50 g Kokosraspeln",
        "1 EL Chia",
        "1 Prise Salz",
        "125 ml Kokosöl (alternativ Sonnenblumenöl)",
        "125 g Honig (alternativ Agavendicksaft oder Ahornsirup)",
        "1 TL Vanille Aroma",
      ],
      preparation:
        "Haferflocken mit Mandeln, Kokosraspeln, Vanille und Salz mischen. Kokosöl und Honig erwärmen, zum Haferflocken-Mix geben und vermengen. Mischung auf ein Backblech verteilen und bei 140 °C ca. 35-40 Minuten backen, bis goldbraun. Abkühlen lassen und luftdicht verschließen.",
    },
    pt: {
      title: "Granola",
      ingredients: [
        "300 g de aveia em flocos",
        "50 g de amêndoas (inteiras ou picadas grosseiramente)",
        "50 g de coco ralado",
        "1 colher (sopa) de chia",
        "1 pitada de sal",
        "125 ml de óleo de coco (ou óleo de girassol)",
        "125 g de mel (ou xarope de agave ou de bordo)",
        "1 colher (chá) de aroma de baunilha",
      ],
      preparation:
        "Misture a aveia com as amêndoas, o coco ralado, a baunilha e o sal. Aqueça o óleo de coco com o mel, junte à mistura de aveia e mexa bem. Espalhe a mistura numa assadeira e asse a 140 °C por cerca de 35 a 40 minutos, até dourar. Deixe esfriar e guarde em um pote bem fechado.",
    },
  },
];

// No top-level await: tsx runs this file as CommonJS
db.insert(recipes)
  .values(RECIPES)
  .onConflictDoUpdate({
    target: recipes.slug,
    set: {
      de: sql`excluded.de`,
      pt: sql`excluded.pt`,
      pictureAssetId: sql`excluded.picture_asset_id`,
    },
  })
  .then(() => {
    console.log(`Seeded ${String(RECIPES.length)} recipe(s)`);
  })
  // A failed seed fails the migrate container, so the app does not start on a half-done deploy
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => {
    void db.$client.end();
  });
