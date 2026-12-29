import { q } from "./db";
import type { Service } from "./types";

export type Site = {
  content: Record<string, string>;
  services: Service[];
  promotions: { id: string; title: string; description: string; image_url: string }[];
  gallery: { id: string; title: string; before_url: string; after_url: string }[];
  reviews: { id: string; author: string; car: string; text: string }[];
};

export async function getSite(): Promise<Site> {
  const [content, services, promotions, gallery, reviews] = await Promise.all([
    q("SELECT key, value FROM site_content"),
    ...["services", "promotions", "gallery", "reviews"].map((t) => q(`SELECT * FROM ${t} WHERE is_active ORDER BY sort_order, id`)),
  ]);
  return { content: Object.fromEntries(content.map((r) => [r.key, r.value])), services, promotions, gallery, reviews } as Site;
}
