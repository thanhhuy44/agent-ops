CREATE TYPE "public"."eval_grader" AS ENUM('exact', 'contains', 'not_contains', 'json_field');--> statement-breakpoint
CREATE TYPE "public"."eval_result_status" AS ENUM('pass', 'fail');--> statement-breakpoint
CREATE TYPE "public"."eval_run_status" AS ENUM('running', 'completed', 'failed');--> statement-breakpoint
CREATE TABLE "eval_cases" (
	"id" uuid PRIMARY KEY NOT NULL,
	"suite_id" uuid NOT NULL,
	"name" text NOT NULL,
	"input" text NOT NULL,
	"expected" text NOT NULL,
	"grader" "eval_grader" NOT NULL,
	"grader_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eval_results" (
	"id" uuid PRIMARY KEY NOT NULL,
	"eval_run_id" uuid NOT NULL,
	"case_id" uuid,
	"case_name" text NOT NULL,
	"input" text NOT NULL,
	"expected" text NOT NULL,
	"grader" "eval_grader" NOT NULL,
	"actual_output" text,
	"status" "eval_result_status" NOT NULL,
	"reason" text,
	"latency_ms" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "eval_runs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"workspace_id" uuid NOT NULL,
	"suite_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"model" text,
	"system_prompt" text NOT NULL,
	"status" "eval_run_status" DEFAULT 'running' NOT NULL,
	"pass_count" integer DEFAULT 0 NOT NULL,
	"fail_count" integer DEFAULT 0 NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"is_baseline" boolean DEFAULT false NOT NULL,
	"error" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "eval_suites" (
	"id" uuid PRIMARY KEY NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"system_prompt" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "eval_cases" ADD CONSTRAINT "eval_cases_suite_id_eval_suites_id_fk" FOREIGN KEY ("suite_id") REFERENCES "public"."eval_suites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eval_results" ADD CONSTRAINT "eval_results_eval_run_id_eval_runs_id_fk" FOREIGN KEY ("eval_run_id") REFERENCES "public"."eval_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eval_results" ADD CONSTRAINT "eval_results_case_id_eval_cases_id_fk" FOREIGN KEY ("case_id") REFERENCES "public"."eval_cases"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eval_runs" ADD CONSTRAINT "eval_runs_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eval_runs" ADD CONSTRAINT "eval_runs_suite_id_eval_suites_id_fk" FOREIGN KEY ("suite_id") REFERENCES "public"."eval_suites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eval_suites" ADD CONSTRAINT "eval_suites_workspace_id_workspaces_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspaces"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "eval_cases_suite_position_unique" ON "eval_cases" USING btree ("suite_id","position");--> statement-breakpoint
CREATE INDEX "eval_results_eval_run_id_idx" ON "eval_results" USING btree ("eval_run_id");--> statement-breakpoint
CREATE UNIQUE INDEX "eval_runs_suite_baseline_unique" ON "eval_runs" USING btree ("suite_id") WHERE "eval_runs"."is_baseline" = true;--> statement-breakpoint
CREATE UNIQUE INDEX "eval_runs_workspace_running_unique" ON "eval_runs" USING btree ("workspace_id") WHERE "eval_runs"."status" = 'running';--> statement-breakpoint
CREATE INDEX "eval_runs_suite_started_idx" ON "eval_runs" USING btree ("suite_id","started_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "eval_runs_workspace_started_idx" ON "eval_runs" USING btree ("workspace_id","started_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "eval_suites_workspace_name_unique" ON "eval_suites" USING btree ("workspace_id","name");--> statement-breakpoint
CREATE INDEX "eval_suites_workspace_id_idx" ON "eval_suites" USING btree ("workspace_id");