import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeAdminApi } from "@/lib/auth";
import { CategoryError, createCategory, listAdminCategories } from "@/lib/admin/categories";

const createSchema = z.object({
  name: z.string().trim().min(1, "Give the category a name.").max(60, "Keep the name under 60 characters."),
  emoji: z.string().trim().max(16).optional(),
});

function failure(error: unknown, fallback: string) {
  if (error instanceof CategoryError) return NextResponse.json({ message: error.message }, { status: error.status });
  const message = error instanceof Error ? error.message : fallback;
  return NextResponse.json({ message }, { status: 500 });
}

export async function GET() {
  const authorization = await authorizeAdminApi("catalog:read");
  if (!authorization.authorized) return authorization.response;
  try {
    return NextResponse.json({ categories: await listAdminCategories() });
  } catch (error) {
    return failure(error, "Categories could not be loaded.");
  }
}

export async function POST(request: Request) {
  const authorization = await authorizeAdminApi("catalog:write");
  if (!authorization.authorized) return authorization.response;
  const parse = createSchema.safeParse(await request.json().catch(() => ({})));
  if (!parse.success) {
    return NextResponse.json({ message: parse.error.issues[0]?.message || "Check the category name." }, { status: 400 });
  }
  try {
    return NextResponse.json({ category: await createCategory(parse.data) }, { status: 201 });
  } catch (error) {
    return failure(error, "The category could not be added.");
  }
}
