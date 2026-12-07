/**
 * The roadmaps this app serves, as plain data.
 *
 * The app started as one roadmap, and the first one keeps everything it had:
 * its node ids ("2.3"), its content directory (content/phase-N) and its URL
 * (/map). A second roadmap is added beside it rather than by renaming the
 * first, so no existing id, link, tick or exam attempt has to move.
 *
 * What separates two roadmaps is the id prefix. An AI Engineering node is
 * "ai-2.3"; everything keyed on a node id - checklist rows, progress, struggle
 * events - is therefore already distinct without a second column in any of
 * those tables. `nodes.roadmap` exists so the graph can be loaded per roadmap,
 * and is always equal to what the prefix says.
 *
 * No imports, on purpose: the validator, the seed, client components and the
 * request path all read this.
 */
export type RoadmapId = "ml" | "ai";

export type Roadmap = {
  id: RoadmapId;
  /** URL segment under /map. The first roadmap also answers at /map itself. */
  slug: string;
  name: string;
  /** One line, shown on the picker. */
  tagline: string;
  /** Who it is for, in a sentence. */
  audience: string;
  /** Prepended to node ids and exam ids/slugs. Empty for the first roadmap. */
  idPrefix: string;
  /** Directory under /content holding phase-N and exams. "" is /content itself. */
  contentDir: string;
  mapPath: string;
  phaseNames: Record<number, string>;
  /** The node whose pass, with the final exam, earns the certificate. */
  capstoneNodeId: string;
};

export const ROADMAPS: readonly Roadmap[] = [
  {
    id: "ml",
    slug: "ml",
    name: "Machine Learning",
    tagline: "From Python to a trained, deployed model.",
    audience:
      "For people who want to understand and train models: the math, classical ML, deep learning, then shipping.",
    idPrefix: "",
    contentDir: "",
    mapPath: "/map",
    phaseNames: {
      0: "Tooling floor",
      1: "Math on demand",
      2: "Supervised learning",
      3: "Unsupervised and feature work",
      4: "Deep learning",
      5: "Applied LLM",
      6: "Ship it",
      7: "Capstone",
    },
    capstoneNodeId: "7.1",
  },
  {
    id: "ai",
    slug: "ai-engineering",
    name: "AI Engineering",
    tagline: "Build reliable products on top of models you did not train.",
    audience:
      "For software developers with no ML background: prompting as engineering, evals, retrieval, agents, and running it all in production.",
    idPrefix: "ai-",
    contentDir: "ai",
    mapPath: "/map/ai-engineering",
    phaseNames: {
      0: "How models behave",
      1: "Prompting as engineering",
      2: "Evals first",
      3: "Retrieval and RAG",
      4: "Tools and agents",
      5: "Beyond the default model",
      6: "Production",
      7: "Capstone",
    },
    capstoneNodeId: "ai-7.1",
  },
];

export const DEFAULT_ROADMAP_ID: RoadmapId = "ml";

export function getRoadmap(id: RoadmapId): Roadmap {
  const roadmap = ROADMAPS.find((r) => r.id === id);
  if (!roadmap) throw new Error(`Unknown roadmap "${id}"`);
  return roadmap;
}

export function findRoadmapBySlug(slug: string): Roadmap | null {
  return ROADMAPS.find((r) => r.slug === slug) ?? null;
}

/**
 * Which roadmap an id belongs to, from its prefix alone. Works for node ids
 * ("ai-2.3") and exam ids ("ai-exam-2") alike. Prefixed roadmaps are tried
 * first, so the unprefixed one is the fallback rather than a match-everything.
 */
export function roadmapOfId(id: string): Roadmap {
  return (
    ROADMAPS.find((r) => r.idPrefix !== "" && id.startsWith(r.idPrefix)) ??
    getRoadmap(DEFAULT_ROADMAP_ID)
  );
}

/** "ai-2.3" -> "2.3". What a learner sees; the prefix is plumbing. */
export function localNodeId(id: string): string {
  const { idPrefix } = roadmapOfId(id);
  return idPrefix ? id.slice(idPrefix.length) : id;
}
