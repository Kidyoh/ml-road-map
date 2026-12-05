import { notFound, redirect } from "next/navigation";

import { DEFAULT_ROADMAP_ID, findRoadmapBySlug, ROADMAPS } from "@/lib/roadmaps";

import { MapView } from "../map-view";

export function generateStaticParams() {
  return ROADMAPS.filter((r) => r.id !== DEFAULT_ROADMAP_ID).map((r) => ({
    roadmap: r.slug,
  }));
}

export async function generateMetadata({ params }: PageProps<"/map/[roadmap]">) {
  const { roadmap: slug } = await params;
  const roadmap = findRoadmapBySlug(slug);
  return roadmap
    ? { title: `${roadmap.name} map`, description: roadmap.tagline }
    : {};
}

export default async function RoadmapMapPage({
  params,
}: PageProps<"/map/[roadmap]">) {
  const { roadmap: slug } = await params;
  const roadmap = findRoadmapBySlug(slug);
  if (!roadmap) notFound();
  // One URL per roadmap: the first one lives at /map, not /map/ml.
  if (roadmap.id === DEFAULT_ROADMAP_ID) redirect(roadmap.mapPath);

  return <MapView roadmapId={roadmap.id} />;
}
