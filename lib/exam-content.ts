/**
 * The single exam loader - the exam-side twin of lib/content.ts.
 *
 * Exams never enter the database as content. Nodes need content rows because
 * runtime state carries foreign keys into them; an exam attempt instead stores
 * a snapshot of the exact paper it was given, so nothing has to point back at a
 * content row and a content edit can never rewrite a past attempt.
 *
 * Nothing in this file touches the DB, and it has no server-only import, so the
 * validator and the check scripts can use it directly.
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import matter from "gray-matter";

import { roadmapContentDir, type ContentIssue } from "./content";
import {
  examFrontmatterSchema,
  FINAL_EXAM_ID,
  phaseExamId,
  type ExamFrontmatter,
  type FinalExam,
  type PhaseExam,
} from "./exam-schema";
import { ROADMAPS, type Roadmap, type RoadmapId } from "./roadmaps";

export type LoadedExam = {
  roadmap: RoadmapId;
  /**
   * "exam-0" ... "exam-6", or "exam-final", with the roadmap's prefix in front
   * for any roadmap but the first ("ai-exam-0"). Derived from the frontmatter.
   */
  id: string;
  /**
   * URL segment: "phase-0" ... "phase-6", or "final", prefixed the same way
   * ("ai-phase-0"). Without the prefix it equals the filename.
   */
  slug: string;
  frontmatter: ExamFrontmatter;
  /** MDX body: what the exam covers and how to prepare. Shown before starting. */
  body: string;
  filePath: string;
};

export type LoadedPhaseExam = LoadedExam & { frontmatter: PhaseExam };
export type LoadedFinalExam = LoadedExam & { frontmatter: FinalExam };

export const isPhaseExam = (exam: LoadedExam): exam is LoadedPhaseExam =>
  exam.frontmatter.kind === "phase";

export const isFinalExam = (exam: LoadedExam): exam is LoadedFinalExam =>
  exam.frontmatter.kind === "final";

export class ExamContentError extends Error {
  constructor(readonly issues: ContentIssue[]) {
    super("Exam content failed validation");
    this.name = "ExamContentError";
  }
}

async function parseExamFile(
  absolutePath: string,
  roadmap: Roadmap,
): Promise<{ exam: LoadedExam } | { issues: ContentIssue[] }> {
  const filePath = absolutePath
    .slice(process.cwd().length + 1)
    .replaceAll("\\", "/");
  const raw = (await readFile(absolutePath, "utf8")).replaceAll("\r\n", "\n");
  const { data, content } = matter(raw);

  const parsed = examFrontmatterSchema.safeParse(data);
  if (!parsed.success) {
    return {
      issues: parsed.error.issues.map((issue) => ({
        filePath,
        message: `${issue.path.join(".") || "(root)"}: ${issue.message}`,
      })),
    };
  }

  const body = content.trim();
  if (body.length === 0) {
    return { issues: [{ filePath, message: "MDX body is empty" }] };
  }

  const fm = parsed.data;
  const slug = fm.kind === "phase" ? `phase-${fm.phase}` : "final";
  const fileName = filePath.split("/").pop()!;
  if (fileName !== `${slug}.mdx`) {
    return {
      issues: [
        { filePath, message: `filename should be "${slug}.mdx" to match its kind and phase` },
      ],
    };
  }

  return {
    exam: {
      roadmap: roadmap.id,
      id:
        roadmap.idPrefix +
        (fm.kind === "phase" ? phaseExamId(fm.phase) : FINAL_EXAM_ID),
      slug: roadmap.idPrefix + slug,
      frontmatter: fm,
      body,
      filePath,
    },
  };
}

/**
 * Load every exam of every roadmap: roadmap by roadmap, phase exams first in
 * phase order, the final last. Throws ExamContentError listing every per-file
 * problem at once. A roadmap with no exams directory is not an error - it has
 * no exams, and then gates nothing.
 */
export async function loadAllExams(): Promise<LoadedExam[]> {
  const exams: LoadedExam[] = [];
  const issues: ContentIssue[] = [];

  for (const roadmap of ROADMAPS) {
    const dir = join(roadmapContentDir(roadmap), "exams");
    let files: string[];
    try {
      files = (await readdir(dir)).filter((f) => f.endsWith(".mdx")).sort();
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") continue;
      throw err;
    }

    const mine: LoadedExam[] = [];
    for (const file of files) {
      const result = await parseExamFile(join(dir, file), roadmap);
      if ("exam" in result) mine.push(result.exam);
      else issues.push(...result.issues);
    }

    const rank = (exam: LoadedExam) =>
      exam.frontmatter.kind === "phase" ? exam.frontmatter.phase : 99;
    exams.push(...mine.sort((a, b) => rank(a) - rank(b)));
  }

  if (issues.length > 0) throw new ExamContentError(issues);
  return exams;
}

/** One roadmap's exams. Exam rules never mix roadmaps, so callers filter first. */
export const examsOf = (exams: LoadedExam[], roadmap: RoadmapId) =>
  exams.filter((e) => e.roadmap === roadmap);

export async function loadExamBySlug(slug: string): Promise<LoadedExam | null> {
  const exams = await loadAllExams();
  return exams.find((e) => e.slug === slug) ?? null;
}

/**
 * For request paths. Exam files only change with a deploy, so in production
 * they are read once per server instance; in development every call re-reads,
 * so editing a question shows up on the next refresh.
 */
let cached: Promise<LoadedExam[]> | null = null;

export function loadAllExamsCached(): Promise<LoadedExam[]> {
  if (process.env.NODE_ENV !== "production") return loadAllExams();
  cached ??= loadAllExams().catch((err) => {
    cached = null;
    throw err;
  });
  return cached;
}
