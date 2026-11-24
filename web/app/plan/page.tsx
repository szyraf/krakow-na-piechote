import type { Metadata } from "next";
import type { Category, Tour } from "@contract";
import { PlanEditor } from "@/components/plan-editor";
import { api, ApiError, currentUser } from "@/lib/api";

export const metadata: Metadata = { title: "Plan zwiedzania" };

/** The ready-made route named in the address. An unknown one is ignored: the planner opens as usual. */
async function tourFrom(slug: string | string[] | undefined): Promise<Tour | null> {
  if (typeof slug !== "string") return null;
  try {
    return await api<Tour>(`/tours/${encodeURIComponent(slug)}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

export default async function PlanPage({ searchParams }: PageProps<"/plan">) {
  const { trasa } = await searchParams;
  const [categories, user, tour] = await Promise.all([api<Category[]>("/categories"), currentUser(), tourFrom(trasa)]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 py-6">
      <header className="space-y-2">
        <h1>Plan zwiedzania</h1>
        <p className="max-w-prose text-muted-foreground">
          Plan z godzinami, przejściami i przerwą na obiad powstaje od razu, także bez zmieniania ustawień. Potem możesz go poprawiać.
        </p>
        {tour && (
          <p className="max-w-prose">
            Zaczynasz od trasy „{tour.name}”. Jej przystanki są na liście „Chcę zobaczyć”.
          </p>
        )}
      </header>
      <PlanEditor categories={categories} signedIn={user !== null} initialMustSee={tour?.stops.map((stop) => stop.slug)} />
    </div>
  );
}
