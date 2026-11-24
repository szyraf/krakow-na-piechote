import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Trip } from "@contract";
import { PlanTimeline } from "@/components/plan-timeline";
import { buttonVariants } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";

const getSharedTrip = cache(async (shareId: string): Promise<Trip> => {
  try {
    return await api<Trip>(`/trips/shared/${encodeURIComponent(shareId)}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
});

export async function generateMetadata({ params }: PageProps<"/p/[shareId]">): Promise<Metadata> {
  return { title: (await getSharedTrip((await params).shareId)).title };
}

export default async function SharedTripPage({ params }: PageProps<"/p/[shareId]">) {
  const trip = await getSharedTrip((await params).shareId);
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 py-6">
      <header className="space-y-2">
        <h1>{trip.title}</h1>
        <p className="text-muted-foreground">Udostępniony plan zwiedzania Krakowa, tylko do odczytu.</p>
      </header>
      <PlanTimeline plan={trip.plan} archivedStops={trip.archivedStops} readOnly />
      <Link href="/plan" className={buttonVariants({ className: "h-11 px-4" })}>
        Ułóż własny plan
      </Link>
    </div>
  );
}
