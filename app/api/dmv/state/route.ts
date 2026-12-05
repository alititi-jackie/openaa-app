import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const STATE_CODE = "NY";
const MAX_STATE_ROWS = 300;

type StateUpsert = {
  questionKey: string;
  isWrong: boolean;
  isFavorite: boolean;
  correctStreak: number;
  timesAnswered: number;
  timesCorrect: number;
};

function parseStateUpsert(value: unknown): StateUpsert | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const questionKey = typeof record.questionKey === "string" ? record.questionKey.slice(0, 64) : "";
  if (!questionKey) return null;
  const toCount = (input: unknown) => {
    const num = typeof input === "number" && Number.isFinite(input) ? Math.max(0, Math.floor(input)) : 0;
    return Math.min(num, 100000);
  };
  return {
    questionKey,
    isWrong: record.isWrong === true,
    isFavorite: record.isFavorite === true,
    correctStreak: toCount(record.correctStreak),
    timesAnswered: toCount(record.timesAnswered),
    timesCorrect: toCount(record.timesCorrect),
  };
}

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  if (!supabase || !user) {
    return NextResponse.json({ authenticated: false, states: [], progress: null, lang: null });
  }

  const [statesResult, progressResult, preferenceResult] = await Promise.all([
    supabase
      .from("dmv_question_states")
      .select("question_key,is_wrong,is_favorite,correct_streak,times_answered,times_correct")
      .eq("user_id", user.id)
      .eq("state_code", STATE_CODE),
    supabase
      .from("dmv_practice_progress")
      .select("snapshot")
      .eq("user_id", user.id)
      .eq("state_code", STATE_CODE)
      .maybeSingle(),
    supabase
      .from("dmv_user_preferences")
      .select("lang")
      .eq("user_id", user.id)
      .eq("state_code", STATE_CODE)
      .maybeSingle(),
  ]);

  return NextResponse.json({
    authenticated: true,
    states: (statesResult.data ?? []).map((row) => ({
      questionKey: row.question_key,
      isWrong: row.is_wrong,
      isFavorite: row.is_favorite,
      correctStreak: row.correct_streak,
      timesAnswered: row.times_answered,
      timesCorrect: row.times_correct,
    })),
    progress: progressResult.data?.snapshot ?? null,
    lang: preferenceResult.data?.lang ?? null,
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
  const rawStates = Array.isArray(record.states) ? record.states.slice(0, MAX_STATE_ROWS) : [];
  const states = rawStates.map(parseStateUpsert).filter((item): item is StateUpsert => item !== null);

  if (states.length > 0) {
    const { error } = await supabase.from("dmv_question_states").upsert(
      states.map((state) => ({
        user_id: user.id,
        state_code: STATE_CODE,
        question_key: state.questionKey,
        is_wrong: state.isWrong,
        is_favorite: state.isFavorite,
        correct_streak: state.correctStreak,
        times_answered: state.timesAnswered,
        times_correct: state.timesCorrect,
        updated_at: new Date().toISOString(),
      })),
      { onConflict: "user_id,state_code,question_key" },
    );
    if (error) {
      return NextResponse.json({ error: "state_upsert_failed" }, { status: 500 });
    }
  }

  if (record.progress && typeof record.progress === "object" && !Array.isArray(record.progress)) {
    const { error } = await supabase.from("dmv_practice_progress").upsert(
      {
        user_id: user.id,
        state_code: STATE_CODE,
        snapshot: record.progress as Record<string, unknown>,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,state_code" },
    );
    if (error) {
      return NextResponse.json({ error: "progress_upsert_failed" }, { status: 500 });
    }
  }

  if (record.lang === "zh" || record.lang === "bi" || record.lang === "en") {
    const { error } = await supabase.from("dmv_user_preferences").upsert(
      {
        user_id: user.id,
        state_code: STATE_CODE,
        lang: record.lang,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,state_code" },
    );
    if (error) {
      return NextResponse.json({ error: "preference_upsert_failed" }, { status: 500 });
    }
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

  await supabase.from("dmv_question_states").delete().eq("user_id", user.id).eq("state_code", STATE_CODE);
  await supabase.from("dmv_practice_progress").delete().eq("user_id", user.id).eq("state_code", STATE_CODE);

  return NextResponse.json({ ok: true });
}
