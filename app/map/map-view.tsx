import Link from "next/link";
import { redirect } from "next/navigation";

import { setEntryTrack } from "@/app/actions/progress";
import { SignInButton, SignOutButton } from "@/components/auth-buttons";
import { ExamTile } from "@/components/graph/exam-tile";
import { EntryTrackPicker } from "@/components/graph/entry-track-picker";
import { NodeTile } from "@/components/graph/node-tile";
import { PhaseRing } from "@/components/graph/phase-ring";
import { StartHere } from "@/components/graph/start-here";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { auth } from "@/lib/auth";
import { loadNodeBySlug } from "@/lib/content";
import { isPublished } from "@/lib/content-schema";
import { buildGraph, summarisePhases, type EntryTrack } from "@/lib/progress";
import {
  DEFAULT_ROADMAP_ID,
  getRoadmap,
  ROADMAPS,
  type RoadmapId,
} from "@/lib/roadmaps";
import { cn } from "@/lib/utils";

/**
 * One roadmap's map. /map renders the first roadmap and /map/<slug> any other;
 * both are this component, so the two can never drift apart.
 */
export async function MapView({ roadmapId }: { roadmapId: RoadmapId }) {
  const roadmap = getRoadmap(roadmapId);
  const session = await auth();
  const user = session?.user ?? null;

  // Signed out, the map is still worth seeing - it is the clearest statement of
  // what this thing is. Everything derives as if nothing has been passed.
  const graph = await buildGraph(
    user?.id ?? null,
    user?.entryTrack ?? null,
    new Date(),
    roadmapId,
  );
  const phases = summarisePhases(graph);

  const totalPassed = graph.nodes.filter((n) => n.state === "passed").length;
  const totalPublished = graph.nodes.filter((n) => n.status === "published").length;
  const resume = graph.resumeNodeId ? graph.byId.get(graph.resumeNodeId) : null;
  const nextOpen = graph.nodes.find(
    (n) => n.state === "open" && n.status === "published",
  );

  // Entry tracks are a first-roadmap idea; no other roadmap asks for one.
  const needsTrack =
    roadmapId === DEFAULT_ROADMAP_ID && Boolean(user) && !user?.entryTrack;
  const phaseCount = phases.length;

  // An exam that is ready (or running) is the next thing to do - nothing else
  // in the next phase opens until it is passed. Waived exams are optional.
  const examDue =
    graph.exams.find((e) => e.state === "in_progress") ??
    graph.exams.find((e) => e.state === "open" && !e.waived) ??
    null;
  const finalExam = graph.exams.find((e) => e.kind === "final") ?? null;

  // The card needs the session brief and difficulty, which live in the MDX
  // rather than the database. One filesystem read for one node.
  const next = resume ?? nextOpen ?? null;
  const nextContent = next ? await loadNodeBySlug(next.slug) : null;
  const nextBrief =
    nextContent && isPublished(nextContent.frontmatter)
      ? nextContent.frontmatter.session.brief
      : null;
  const nextDifficulty =
    nextContent && isPublished(nextContent.frontmatter)
      ? nextContent.frontmatter.session.difficulty
      : null;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-12">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-muted-foreground font-mono text-xs tracking-widest uppercase">
            <Link href="/" className="hover:text-foreground transition-colors">
              ML Roadmap
            </Link>
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            {roadmap.name}
          </h1>
          <p className="text-muted-foreground mt-2 max-w-prose text-sm leading-relaxed">
            {roadmap.audience}
          </p>
          <p className="text-muted-foreground mt-2 max-w-prose text-sm leading-relaxed">
            {graph.nodes.length} nodes, {phaseCount} phases.
            {user && totalPublished > 0
              ? ` You have passed ${totalPassed} of ${totalPublished}.`
              : ""}{" "}
            Locked nodes are dimmed rather than hidden &mdash; you should be able
            to see the shape of the road ahead.
            {graph.exams.length > 0
              ? " Each phase ends in an exam, and passing it opens the next."
              : ""}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          {user ? (
            <>
              <Avatar className="size-8">
                <AvatarImage src={user.image ?? undefined} alt={user.name ?? "You"} />
                <AvatarFallback>
                  {(user.name ?? "?").slice(0, 1).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <Button asChild variant="ghost" size="sm">
                <Link href="/profile">Progress</Link>
              </Button>
              <SignOutButton />
            </>
          ) : null}
        </div>
      </header>

      <nav aria-label="Roadmaps" className="flex flex-wrap gap-2">
        {ROADMAPS.map((r) => (
          <Link
            key={r.id}
            href={r.mapPath}
            aria-current={r.id === roadmapId ? "page" : undefined}
            className={cn(
              "rounded-md border px-3 py-2 text-sm transition-colors",
              r.id === roadmapId
                ? "border-foreground/40 bg-accent font-medium"
                : "text-muted-foreground hover:text-foreground hover:border-foreground/30",
            )}
          >
            {r.name}
          </Link>
        ))}
      </nav>

      {totalPublished === 0 ? (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm leading-relaxed">
          This roadmap is an outline. Every node below has a title, a goal and
          its prerequisites, and none has its session, checkpoint or questions
          written yet &mdash; so nothing here can be passed. Open a node to see
          what it will cover.
        </p>
      ) : totalPublished < graph.nodes.length ? (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm leading-relaxed">
          {totalPublished} of {graph.nodes.length} nodes are written. The
          dashed ones are planned.
        </p>
      ) : null}

      {!user ? (
        <Card className="max-w-sm">
          <CardHeader>
            <CardTitle>Sign in to track progress</CardTitle>
            <CardDescription>
              The map is readable signed out. Ticks and unlocks need an account.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <SignInButton provider="github">Continue with GitHub</SignInButton>
          </CardContent>
        </Card>
      ) : null}

      {needsTrack ? (
        <EntryTrackPicker
          onPick={async (track: EntryTrack) => {
            "use server";
            await setEntryTrack(track);
            redirect("/map");
          }}
        />
      ) : null}

      {user && !needsTrack && examDue ? (
        <Card className="border-foreground/30">
          <CardHeader>
            <CardTitle>
              {examDue.state === "in_progress"
                ? `${examDue.title} is running`
                : `${examDue.title} is ready`}
            </CardTitle>
            <CardDescription>
              {examDue.state === "in_progress"
                ? "The clock did not stop when you left. Go back and finish it."
                : examDue.kind === "final"
                  ? `Every phase exam is passed. ${examDue.questionCount} questions, ${examDue.timeLimitMinutes} minutes, and the capstone opens when you pass.`
                  : `Every node in phase ${examDue.phase} is passed. ${examDue.questionCount} questions, ${examDue.timeLimitMinutes} minutes, and phase ${examDue.gatesPhase} opens when you pass.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href={`/exam/${examDue.slug}`}>
                {examDue.state === "in_progress" ? "Resume the exam" : "Go to the exam"}
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {user && !needsTrack && next ? (
        <StartHere
          node={next}
          brief={nextBrief}
          difficulty={nextDifficulty}
          resuming={Boolean(resume)}
        />
      ) : null}

      <div className="flex flex-col gap-10">
        {phases.map((phase) => {
          const phaseNodes = graph.nodes.filter((n) => n.phase === phase.phase);
          const phaseExam = graph.exams.find((e) => e.phase === phase.phase);
          // The final sits at the top of the capstone phase: it is the way in.
          const entryExam =
            phase.phase === 7 && graph.nodes.some((n) => n.phase === 7)
              ? finalExam
              : null;
          return (
            <section key={phase.phase} className="flex flex-col gap-4">
              <div className="flex items-center gap-4 border-t pt-4">
                <PhaseRing passed={phase.passed} total={phase.total} />
                <div className="min-w-0">
                  <h2 className="font-semibold tracking-tight">
                    <span className="text-muted-foreground font-mono text-sm">
                      {String(phase.phase).padStart(2, "0")}
                    </span>{" "}
                    {phase.name}
                  </h2>
                  <p className="text-muted-foreground text-xs">
                    {phase.published} of {phase.total} written
                  </p>
                </div>
              </div>

              {entryExam ? <ExamTile exam={entryExam} /> : null}

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {phaseNodes.map((node) => (
                  <NodeTile key={node.id} node={node} />
                ))}
              </div>

              {phaseExam ? <ExamTile exam={phaseExam} /> : null}
            </section>
          );
        })}
      </div>

      <footer className="text-muted-foreground border-t pt-6 text-xs leading-relaxed">
        <p>
          A node passes when every checklist item is ticked and every question is
          self-rated. Every checkpoint item is something you can be honestly
          wrong about &mdash; that is what makes ticking one mean anything.
        </p>
        {graph.exams.length > 0 ? (
          <p className="mt-2">
            A phase ends with a timed exam, graded automatically: you work out
            a number and type it in. Passing it opens the next phase. Nodes you
            had already opened before an exam applied stay open.
          </p>
        ) : null}
      </footer>
    </main>
  );
}
