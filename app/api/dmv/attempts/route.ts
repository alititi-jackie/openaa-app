import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const STATE_CODE = "NY";

function toCount(value: unknown, max: number) {
  const num = typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  return Math.min(num, max);
}

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  if (!supabase || !user) {
    return NextResponse.json({ authenticated: false, attempts: [] });
  }

  const { data } = await supabase
    .from("dmv_exam_attempts")
    .select("id,total,correct,sign_correct,sign_total,passed,duration_seconds,created_at")
    .eq("user_id", user.id)
    .eq("state_code", STATE_CODE)
    .order("created_at", { ascending: false })
    .limit(30);

  return NextResponse.json({
    authenticated: true,
    attempts: (data ?? []).map((row) => ({
      id: row.id,
      total: row.total,
      correct: row.correct,
      signCorrect: row.sign_correct,
      signTotal: row.sign_total,
      passed: row.passed,
      durationSeconds: row.duration_seconds,
      createdAt: row.created_at,
    })),
  });
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  if (!supabase || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const record = (body ?? {}) as Record<string, unknown>;
  const total = toCount(record.total, 200);
  if (total === 0) {
    return NextResponse.json({ error: "invalid_total" }, { status: 400 });
  }

  const { error } = await supabase.from("dmv_exam_attempts").insert({
    user_id: user.id,
    state_code: STATE_CODE,
    total,
    correct: toCount(record.correct, 200),
    sign_correct: toCount(record.signCorrect, 200),
    sign_total: toCount(record.signTotal, 200),
    passed: record.passed === true,
    duration_seconds: toCount(record.durationSeconds, 86400),
  });

  if (error) {
    return NextResponse.json({ error: "attempt_insert_failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  if (!supabase || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  await supabase.from("dmv_exam_attempts").delete().eq("user_id", user.id).eq("state_code", STATE_CODE);

  return NextResponse.json({ ok: true });
}
