import { eq } from "drizzle-orm";
import { randomBytes } from "node:crypto";

import { db } from "@/db";
import { workspaceMembers, workspaces } from "@/db/schema";
import { writeAudit } from "@/lib/audit/write";

export const slugify = (value: string): string => {
  const normalized = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return normalized || "workspace";
};

export const randomSlugSuffix = (): string => randomBytes(3).toString("hex");

const isUniqueViolation = (error: unknown): boolean => {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const candidate = error as { code?: string; cause?: { code?: string } };
  return candidate.code === "23505" || candidate.cause?.code === "23505";
};

const slugExists = async (slug: string): Promise<boolean> => {
  const [row] = await db
    .select({ id: workspaces.id })
    .from(workspaces)
    .where(eq(workspaces.slug, slug))
    .limit(1);
  return Boolean(row);
};

export interface CreateWorkspaceInput {
  userId: string;
  name: string;
  slugBase?: string;
}

export interface CreatedWorkspace {
  id: string;
  name: string;
  slug: string;
  role: "owner";
  createdAt: Date;
}

export const createWorkspaceForUser = async (
  input: CreateWorkspaceInput,
): Promise<CreatedWorkspace> => {
  const base = slugify(input.slugBase ?? input.name);
  const created = await (async (): Promise<typeof workspaces.$inferSelect> => {
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const candidate =
        attempt === 0 ? base : `${base.slice(0, 40)}-${randomSlugSuffix()}`;
      if (attempt > 0 && (await slugExists(candidate))) {
        continue;
      }
      try {
        return await db.transaction(async (tx) => {
          const [workspace] = await tx
            .insert(workspaces)
            .values({ name: input.name, slug: candidate })
            .returning();
          if (!workspace) {
            throw new Error("Failed to create workspace");
          }
          await tx.insert(workspaceMembers).values({
            workspaceId: workspace.id,
            userId: input.userId,
            role: "owner",
          });
          await writeAudit(tx, {
            workspaceId: workspace.id,
            actorUserId: input.userId,
            action: "workspace.created",
            targetType: "workspace",
            targetId: workspace.id,
            metadata: { name: workspace.name, slug: workspace.slug },
          });
          return workspace;
        });
      } catch (error) {
        if (isUniqueViolation(error) && attempt < 5) {
          continue;
        }
        throw error;
      }
    }
    throw new Error("Failed to create workspace after retries");
  })();

  return {
    id: created.id,
    name: created.name,
    slug: created.slug,
    role: "owner",
    createdAt: created.createdAt,
  };
};

export const provisionPersonalWorkspace = async (
  userId: string,
  userName: string,
): Promise<void> => {
  const trimmed = userName.trim();
  const label =
    trimmed.length > 0 ? `${trimmed}'s workspace` : "Personal workspace";
  await createWorkspaceForUser({
    userId,
    name: label.slice(0, 120),
    slugBase: trimmed.length > 0 ? trimmed : "personal",
  });
};
