import Link from "next/link";

import { claimCertificate } from "@/app/actions/exams";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MAX_CERTIFICATE_NAME } from "@/lib/exams";
import type { Roadmap } from "@/lib/roadmaps";

type Status = { eligible: true } | { eligible: false; missing: string[] };

/**
 * One roadmap's certificate: issued, claimable, or what is still to do.
 * A learner can hold one per roadmap, so the profile renders one card each.
 */
export function CertificateCard({
  roadmap,
  certificate,
  status,
  defaultName,
}: {
  roadmap: Roadmap;
  certificate: { id: string; name: string } | null;
  status: Status;
  defaultName: string;
}) {
  return (
    <Card
      id={`certificate-${roadmap.id}`}
      className={certificate ? "border-primary/50" : undefined}
    >
      <CardHeader>
        <CardTitle className="text-sm font-medium tracking-widest uppercase">
          Certificate: {roadmap.name}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm leading-relaxed">
        {certificate ? (
          <>
            <p className="max-w-prose">
              Issued to {certificate.name}. The link is public to anyone you
              give it to, and shows your name, the date and your exam scores.
            </p>
            <Button asChild size="sm" className="w-fit">
              <Link href={`/certificate/${certificate.id}`}>View certificate</Link>
            </Button>
          </>
        ) : status.eligible ? (
          <form action={claimCertificate} className="flex flex-col gap-3">
            <input type="hidden" name="roadmap" value={roadmap.id} />
            <p className="max-w-prose">
              You have passed the final exam and the capstone. Choose the name
              to print &mdash; it cannot be changed afterwards.
            </p>
            <label className="flex max-w-sm flex-col gap-1.5">
              <span className="text-muted-foreground text-xs">
                Name on the certificate
              </span>
              <input
                name="name"
                type="text"
                required
                maxLength={MAX_CERTIFICATE_NAME}
                defaultValue={defaultName}
                autoComplete="name"
                className="border-input focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 h-9 rounded-lg border bg-transparent px-2.5 text-sm outline-none focus-visible:ring-3"
              />
            </label>
            <Button type="submit" size="sm" className="w-fit">
              Issue my certificate
            </Button>
          </form>
        ) : (
          <>
            <p className="text-muted-foreground max-w-prose">
              Issued once the whole roadmap is done. Still to do:
            </p>
            <ul className="text-muted-foreground list-disc pl-5">
              {status.missing.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}
