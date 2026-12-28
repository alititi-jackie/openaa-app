import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const STATE_CODE = "NY";

function toCount(value: unknown, max: number) {
  const num = typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  return Math.min(num, max);
}

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  if (!supabase || !user) {
    return NextResponse.json({ authenticated: false, attempts: [] });
  }

  if (request.headers.get("x-dmv-owner") !== user.id) return NextResponse.json({ error: "session_changed" }, { status: 409 });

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

  if (request.headers.get("x-dmv-owner") !== user.id) {
    return NextResponse.json({ error: "session_changed" }, { status: 409 });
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

  // 各项计数互相夹紧，避免出现答对数大于总题数这类不可能的数据；
  // 20 题正式模考的通过与否按纽约规则（总分≥14 且标志题≥2）在服务端复核，
  // 不直接采信客户端传来的 passed。
  const correct = Math.min(toCount(record.correct, 200), total);
  const signTotal = Math.min(toCount(record.signTotal, 200), total);
  const signCorrect = Math.min(toCount(record.signCorrect, 200), signTotal);
  const passed = total === 20 ? correct >= 14 && signCorrect >= 2 : record.passed === true;

  const { error } = await supabase.from("dmv_exam_attempts").insert({
    user_id: user.id,
    state_code: STATE_CODE,
    total,
    correct,
    sign_correct: signCorrect,
    sign_total: signTotal,
    passed,
    duration_seconds: toCount(record.durationSeconds, 86400),
  });

  if (error) {
    return NextResponse.json({ error: "attempt_insert_failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  if (!supabase || !user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (request.headers.get("x-dmv-owner") !== user.id) {
    return NextResponse.json({ error: "session_changed" }, { status: 409 });
  }

  const { error } = await supabase.from("dmv_exam_attempts").delete().eq("user_id", user.id).eq("state_code", STATE_CODE);
  if (error) {
    return NextResponse.json({ error: "attempt_delete_failed" }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
