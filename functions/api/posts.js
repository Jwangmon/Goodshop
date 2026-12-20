const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });

const clean = (str, max) =>
  String(str || "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, max);

const hasSpam = (text) => /(https?:\/\/|bit\.ly|t\.me|카톡방|도박|바카라|성인|토토)/i.test(text);

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "DB_NOT_BOUND" }, 503);
  const url = new URL(request.url);
  const cat = url.searchParams.get("category") || "전체";

  try {
    let postsRes;
    if (cat && cat !== "전체") {
      postsRes = await env.DB.prepare(
        "SELECT id, nickname, pet_type, category, content, likes, created_at FROM posts WHERE category = ? ORDER BY id DESC LIMIT 40"
      ).bind(cat).all();
    } else {
      postsRes = await env.DB.prepare(
        "SELECT id, nickname, pet_type, category, content, likes, created_at FROM posts ORDER BY id DESC LIMIT 40"
      ).all();
    }
    const posts = postsRes.results || [];
    if (posts.length === 0) return json({ ok: true, posts: [] });

    const ids = posts.map((p) => p.id);
    const placeholders = ids.map(() => "?").join(",");
    const commentsRes = await env.DB.prepare(
      `SELECT id, post_id, nickname, content, created_at FROM comments WHERE post_id IN (${placeholders}) ORDER BY id ASC`
    ).bind(...ids).all();

    const byPost = {};
    for (const c of commentsRes.results || []) {
      if (!byPost[c.post_id]) byPost[c.post_id] = [];
      byPost[c.post_id].push(c);
    }
    const merged = posts.map((p) => ({ ...p, comments: byPost[p.id] || [] }));
    return json({ ok: true, posts: merged });
  } catch (e) {
    return json({ ok: false, error: String(e) }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: false, error: "DB_NOT_BOUND" }, 503);
  try {
    const body = await request.json();
    const action = body.action || "post";

    if (action === "like") {
      const postId = Number(body.post_id);
      if (!postId) return json({ ok: false, error: "INVALID_ID" }, 400);
      await env.DB.prepare("UPDATE posts SET likes = likes + 1 WHERE id = ?").bind(postId).run();
      return json({ ok: true });
    }

    if (action === "comment") {
      const postId = Number(body.post_id);
      const nickname = clean(body.nickname || "익명 집사", 14) || "익명 집사";
      const content = clean(body.content, 300);
      if (!postId || content.length < 2) return json({ ok: false, error: "내용을 2자 이상 입력해 주세요." }, 400);
      if (hasSpam(content) || hasSpam(nickname)) return json({ ok: false, error: "홍보·스팸성 링크는 등록할 수 없습니다." }, 400);
      await env.DB.prepare("INSERT INTO comments (post_id, nickname, content) VALUES (?, ?, ?)").bind(postId, nickname, content).run();
      return json({ ok: true });
    }

    const nickname = clean(body.nickname || "익명 집사", 14) || "익명 집사";
    const pet_type = clean(body.pet_type || "강아지", 12) || "강아지";
    const category = clean(body.category || "잡담·질문", 14) || "잡담·질문";
    const content = clean(body.content, 500);
    if (content.length < 2) return json({ ok: false, error: "내용을 2자 이상 입력해 주세요." }, 400);
    if (hasSpam(content) || hasSpam(nickname)) return json({ ok: false, error: "홍보·스팸성 링크는 등록할 수 없습니다." }, 400);

    await env.DB.prepare(
      "INSERT INTO posts (nickname, pet_type, category, content) VALUES (?, ?, ?, ?)"
    ).bind(nickname, pet_type, category, content).run();
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, error: String(e) }, 500);
  }
}
