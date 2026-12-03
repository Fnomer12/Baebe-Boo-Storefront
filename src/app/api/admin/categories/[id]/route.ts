import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi } from "@/lib/auth";
import { CategoryError, deleteCategory, updateCategory } from "@/lib/admin/categories";

const patchSchema = z.object({
  name: z.string().trim().min(1, "Give the category a name.").max(60, "Keep the name under 60 characters.").optional(),
  emoji: z.string().trim().max(16).optional(),
  isActive: z.boolean().optional(),
  move: z.enum(["up", "down"]).optional(),
});

const idSchema = z.string().uuid();

function failure(error: unknown, fallback: string) {
  if (error instanceof CategoryError) return NextResponse.json({ message: error.message }, { status: error.status });
  const message = error instanceof Error ? error.message : fallback;
  return NextResponse.json({ message }, { status: 500 });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authorization = await authorizeAdminApi("catalog:write");
  if (!authorization.authorized) return authorization.response;
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return NextResponse.json({ message: "Unknown category." }, { status: 404 });
  const parse = patchSchema.safeParse(await request.json().catch(() => ({})));
  if (!parse.success) {
    return NextResponse.json({ message: parse.error.issues[0]?.message || "Check the category details." }, { status: 400 });
  }
  try {
    await updateCategory(id, parse.data);
    return NextResponse.json({ success: true });
  } catch (error) {
    return failure(error, "The category could not be saved.");
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const authorization = await authorizeAdminApi("catalog:write");
  if (!authorization.authorized) return authorization.response;
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return NextResponse.json({ message: "Unknown category." }, { status: 404 });
  try {
    await deleteCategory(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return failure(error, "The category could not be deleted.");
  }
}
