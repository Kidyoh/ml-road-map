import { MapView } from "./map-view";

export const metadata = {
  title: "Map",
  description:
    "The Machine Learning roadmap: 40 nodes across 8 phases, with an exam at the end of each.",
};

/** The first roadmap keeps the URL it always had. */
export default function MapPage() {
  return <MapView roadmapId="ml" />;
}
