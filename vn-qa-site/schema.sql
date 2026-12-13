-- Chạy toàn bộ file này MỘT LẦN trong Neon Console → SQL Editor.
-- An toàn khi chạy lại (không làm mất dữ liệu đang có).

-- 1) Câu hỏi (công khai chỉ sau khi quản trị viên duyệt)
create table if not exists questions (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  category      text not null check (char_length(category) between 1 and 60),
  title         text not null check (char_length(title) between 5 and 150),
  body          text not null check (char_length(body) between 10 and 3000),
  display_name  text not null default 'Ẩn danh',
  status        text not null default 'pending' check (status in ('pending','approved','answered')),
  consent_at    timestamptz not null default now()
);
create index if not exists questions_feed_idx on questions (status, created_at desc);

-- Gỡ ràng buộc chủ đề cũ (nếu database được tạo từ bản trước) để danh sách chủ đề quản lý tại 1 nơi duy nhất trong server
alter table questions drop constraint if exists questions_category_check;
alter table questions add constraint questions_category_check check (char_length(category) between 1 and 60);

-- 2) Thông tin liên lạc (phone/Zalo/email) – bảng RIÊNG, không bao giờ hiển thị công khai
create table if not exists question_contacts (
  question_id  bigint primary key references questions(id) on delete cascade,
  contact      text not null check (char_length(contact) <= 200),
  created_at   timestamptz not null default now()
);

-- 3) Câu trả lời
create table if not exists answers (
  id           bigint generated always as identity primary key,
  question_id  bigint not null references questions(id) on delete cascade,
  body         text not null check (char_length(body) between 1 and 5000),
  source_url   text,
  verified     boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists answers_question_idx on answers (question_id);

-- 4) Chống spam (chỉ lưu mã băm một chiều của IP, tự xóa sau 2 ngày)
create table if not exists rate_events (
  id          bigint generated always as identity primary key,
  kind        text not null,
  ip_hash     text not null,
  created_at  timestamptz not null default now()
);
create index if not exists rate_events_lookup_idx on rate_events (kind, ip_hash, created_at);

-- 5) Tìm kiếm không dấu: vn_fold('Thẻ Cư Trú') = 'the cu tru'
create or replace function vn_fold(t text) returns text language sql immutable as $$
  select translate(lower(regexp_replace(normalize(t, NFD), '[\u0300-\u036f]', '', 'g')), 'đ', 'd')
$$;
