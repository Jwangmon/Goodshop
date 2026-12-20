CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname TEXT NOT NULL,
  pet_type TEXT NOT NULL DEFAULT '기타',
  category TEXT NOT NULL DEFAULT '잡담·질문',
  content TEXT NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL,
  nickname TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

INSERT INTO posts (nickname, pet_type, category, content, likes)
SELECT '펫밥체커', '강아지', '공지·안내', '반려동물 집사님들의 소통 공간이에요! 🐾 궁금한 점, 우리 아이 자랑, 체커에 추가하고 싶은 음식 제보까지 편하게 남겨주세요~', 1
WHERE NOT EXISTS (SELECT 1 FROM posts LIMIT 1);
