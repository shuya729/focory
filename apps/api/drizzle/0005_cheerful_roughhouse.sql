ALTER TABLE "push_tokens" DROP CONSTRAINT "push_tokens_user_id_users_id_fk";
--> statement-breakpoint
DROP INDEX "push_tokens_user_id_idx";--> statement-breakpoint
ALTER TABLE "push_tokens" DROP COLUMN "user_id";