import type { Metadata } from "next";
import type { Attraction, Category, Money, Tour } from "@contract";
import { Explore } from "@/components/explore";
import type { ExploreParams } from "@/components/filters";
import { api } from "@/lib/api";

export const metadata: Metadata = { title: "Odkrywaj" };

export default async function ExplorePage({ searchParams }: PageProps<"/">) {
  const raw = await searchParams;
  const one = (key: string) => {
    const value = raw[key];
    return Array.isArray(value) ? value[0] : value;
  };
  // Lengths are cut to what the API accepts, so a hand-edited address cannot turn into an error page.
  const filters = {
    q: one("q")?.trim().slice(0, 80) || undefined,
    category: one("category")?.slice(0, 40) || undefined,
    kids: one("kids") === "true" || undefined,
    wheelchair: one("wheelchair") === "true" || undefined,
    indoor: one("indoor") === "true" || undefined,
    free: one("free") === "true" || undefined,
  };
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, String(value));

  const [categories, places, prices, tours] = await Promise.all([
    api<Category[]>("/categories"),
    api<Attraction[]>(`/attractions?${query}`),
    api<Record<string, Money>>("/tickets/prices"),
    api<Tour[]>("/tours"),
  ]);
  // The list of tours already carries every stop. An unknown `trasa` matches nothing.
  const tour = tours.find((t) => t.slug === one("trasa")) ?? null;
  const params: ExploreParams = { ...filters, trasa: tour?.slug, widok: one("widok") === "lista" ? "lista" : undefined };

  return (
    <Explore
      // Filters do not apply to a tour: it is shown whole, in walking order.
      places={tour ? tour.stops : places}
      prices={prices}
      categories={categories}
      tours={tours.map(({ slug, name }) => ({ slug, name }))}
      tour={tour && { slug: tour.slug, name: tour.name, totalMin: tour.totalMin, walkKm: tour.walkKm }}
      params={params}
    />
  );
}
