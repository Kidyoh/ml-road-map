ALTER TABLE "certificates" DROP CONSTRAINT "certificates_user_id_unique";--> statement-breakpoint
ALTER TABLE "certificates" ADD COLUMN "roadmap" text DEFAULT 'ml' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "certificates_user_roadmap_idx" ON "certificates" USING btree ("user_id","roadmap");