import { cache } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import type { Category, Trip } from "@contract";
import { PlanEditor } from "@/components/plan-editor";
import { api, ApiError, currentUser, publicUrl } from "@/lib/api";
import { dateTime } from "@/lib/format";

// Somebody else's trip answers 404 as well, so it looks the same as one that does not exist.
const getTrip = cache(async (id: string): Promise<Trip> => {
  try {
    return await api<Trip>(`/trips/${encodeURIComponent(id)}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
});

export async function generateMetadata({ params }: PageProps<"/plan/[id]">): Promise<Metadata> {
  const { id } = await params;
  // Without a session the page redirects to sign-in, so there is no trip to name.
  return { title: (await currentUser()) ? (await getTrip(id)).title : "Zapisany plan" };
}

export default async function TripPage({ params }: PageProps<"/plan/[id]">) {
  const { id } = await params;
  if (!(await currentUser())) redirect(`/konto?next=${encodeURIComponent(`/plan/${id}`)}`);
  const [trip, categories] = await Promise.all([getTrip(id), api<Category[]>("/categories")]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 py-6">
      <header className="space-y-2">
        <h1>{trip.title}</h1>
        <p className="text-sm text-muted-foreground">Zapisany plan, ostatnia zmiana: {dateTime(trip.updatedAt)}.</p>
        {trip.archivedStops.length > 0 && (
          <p role="note" className="max-w-prose">
            Części miejsc z tego planu nie ma już w ofercie. Są oznaczone na liście i znikną z planu przy pierwszej zmianie.
          </p>
        )}
      </header>
      <PlanEditor categories={categories} signedIn trip={{ ...trip, shareUrl: `${publicUrl()}/p/${trip.shareId}` }} />
    </div>
  );
}
