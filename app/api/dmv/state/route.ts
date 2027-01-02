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

export async function GET(request: Request) {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  if (!supabase || !user) {
    return NextResponse.json({ authenticated: false, states: [], progress: null, lang: null, shareShowName: null, nickname: null });
  }

  if (request.headers.has("x-dmv-owner") && request.headers.get("x-dmv-owner") !== user.id) {
    return NextResponse.json({ error: "session_changed" }, { status: 409 });
  }

  const [statesResult, progressResult, preferenceResult, profileResult] = await Promise.all([
    supabase
      .from("dmv_question_states")
      .select("question_key,is_wrong,is_favorite,correct_streak,times_answered,times_correct,updated_at")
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
      .select("lang,cleared_at,share_show_name")
      .eq("user_id", user.id)
      .eq("state_code", STATE_CODE)
      .maybeSingle(),
    supabase.from("profiles").select("nickname").eq("id", user.id).maybeSingle(),
  ]);

  if ([statesResult, progressResult, preferenceResult, profileResult].some((result) => result.error)) {
    return NextResponse.json({ error: "state_read_failed" }, { status: 500 });
  }

  return NextResponse.json({
    authenticated: true,
    states: (statesResult.data ?? []).map((row) => ({
      questionKey: row.question_key,
      isWrong: row.is_wrong,
      isFavorite: row.is_favorite,
      correctStreak: row.correct_streak,
      timesAnswered: row.times_answered,
      timesCorrect: row.times_correct,
      updatedAt: row.updated_at,
    })),
    progress: progressResult.data?.snapshot ?? null,
    lang: preferenceResult.data?.lang ?? null,
    clearedAt: preferenceResult.data?.cleared_at ?? null,
    shareShowName: preferenceResult.data?.share_show_name ?? null,
    nickname: profileResult.data?.nickname ?? null,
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

  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  const record = body as Record<string, unknown>;
  if (("states" in record || "progress" in record || request.headers.has("x-dmv-owner")) && request.headers.get("x-dmv-owner") !== user.id) {
    return NextResponse.json({ error: "session_changed" }, { status: 409 });
  }
  if ("states" in record && (!Array.isArray(record.states) || record.states.length > MAX_STATE_ROWS)) {
    return NextResponse.json({ error: "invalid_states" }, { status: 400 });
  }
  const rawStates = Array.isArray(record.states) ? record.states : [];
  const states = rawStates.map(parseStateUpsert);
  if (states.some((item) => item === null) || new Set(states.map((item) => item?.questionKey)).size !== states.length) {
    return NextResponse.json({ error: "invalid_states" }, { status: 400 });
  }
  if ("progress" in record && (!record.progress || typeof record.progress !== "object" || Array.isArray(record.progress) || JSON.stringify(record.progress).length > 16384)) {
    return NextResponse.json({ error: "invalid_progress" }, { status: 400 });
  }
  if (record.clearedAt != null && (typeof record.clearedAt !== "string" || !Number.isFinite(Date.parse(record.clearedAt)))) {
    return NextResponse.json({ error: "invalid_cleared_at" }, { status: 400 });
  }
  const { error } = await supabase.rpc("save_dmv_study_state", {
    p_owner: user.id,
    p_states: states,
    p_progress: record.progress ?? null,
    p_lang: record.lang === "zh" || record.lang === "bi" || record.lang === "en" ? record.lang : null,
    p_share_show_name: typeof record.shareShowName === "boolean" ? record.shareShowName : null,
    p_expected_cleared_at: record.clearedAt ?? null,
  });
  if (error) {
    return NextResponse.json({ error: error.code === "40001" ? "state_cleared" : "state_save_failed" }, { status: error.code === "40001" ? 409 : 500 });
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

  const { data, error } = await supabase.rpc("clear_dmv_study_state", { p_owner: user.id });
  if (error) return NextResponse.json({ error: "state_delete_failed" }, { status: 500 });
  return NextResponse.json({ ok: true, clearedAt: data });
}
