-- Chạy toàn bộ file này MỘT LẦN trong Neon Console → SQL Editor.
-- An toàn khi chạy lại (dùng "if not exists").

-- 1) Câu hỏi (công khai sau khi được duyệt)
create table if not exists questions (
  id            bigint generated always as identity primary key,
  created_at    timestamptz not null default now(),
  category      text not null check (category in ('Visa & pobyt','Thuế & EET','Tài chính','Vé máy bay','Khác')),
  title         text not null check (char_length(title) between 5 and 150),
  body          text not null check (char_length(body) between 10 and 3000),
  display_name  text not null default 'Ẩn danh',
  status        text not null default 'pending' check (status in ('pending','approved','answered')),
  consent_at    timestamptz not null default now()   -- thời điểm người dùng đồng ý GDPR
);
create index if not exists questions_feed_idx on questions (status, created_at desc);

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

-- 3b) "Hạn quan trọng" hiển thị ở đầu trang (bạn chỉnh trong trang admin; ban đầu để trống)
create table if not exists deadlines (
  id          bigint generated always as identity primary key,
  title       text not null check (char_length(title) between 3 and 120),
  due_date    date not null,
  note        text check (note is null or char_length(note) <= 300),
  source_url  text,
  created_at  timestamptz not null default now()
);
create index if not exists deadlines_date_idx on deadlines (due_date);

-- 4) Giới hạn tốc độ chống spam (chỉ lưu mã băm của IP, tự xóa sau 2 ngày)
create table if not exists rate_events (
  id          bigint generated always as identity primary key,
  kind        text not null,
  ip_hash     text not null,
  created_at  timestamptz not null default now()
);
create index if not exists rate_events_lookup_idx on rate_events (kind, ip_hash, created_at);

-- 4b) Yêu cầu báo giá vé máy bay: CHỈ admin xem, không bao giờ hiển thị công khai (xoá sau 12 tháng)
create table if not exists flight_quotes (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  origin       text not null check (char_length(origin) between 2 and 60),
  destination  text not null check (char_length(destination) between 2 and 60),
  depart_date  date not null,
  return_date  date,
  adults       int not null check (adults between 1 and 9),
  children     int not null default 0 check (children between 0 and 8),
  zalo         text not null check (char_length(zalo) between 3 and 100),
  status       text not null default 'new' check (status in ('new','done')),
  consent_at   timestamptz not null default now()
);
create index if not exists flight_quotes_created_idx on flight_quotes (created_at desc);

-- 4c) Yêu cầu dịch vụ (visa/mời người thân, mua nhà & tài chính, thuế & VZP): CHỈ admin xem.
--     Chỉ lưu lựa chọn cố định (details) + Zalo/điện thoại. Không tên, không số hộ chiếu. Xoá sau 12 tháng.
create table if not exists service_leads (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  kind        text not null check (kind in ('visa','property','tax')),
  details     jsonb not null,
  contact     text not null check (char_length(contact) between 3 and 100),
  status      text not null default 'new' check (status in ('new','done')),
  consent_at  timestamptz not null default now()
);
create index if not exists service_leads_created_idx on service_leads (created_at desc);

-- 4d) Bảng tin Việc làm (/viec-lam) & Nhà ở (/nha-o). Luôn "pending" cho tới khi admin duyệt.
--     Tin chỉ hiện công khai 30 ngày sau approved_at. Liên hệ của tin được hiển thị công khai CÓ sự đồng ý riêng.
create table if not exists listings (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  approved_at  timestamptz,
  kind         text not null check (kind in ('job','housing')),
  category     text not null,
  city         text not null,
  title        text not null check (char_length(title) between 5 and 100),
  body         text not null check (char_length(body) between 10 and 1500),
  band         text not null,                                   -- khoảng lương / giá thuê
  amount_text  text check (amount_text is null or char_length(amount_text) <= 40),
  has_housing  boolean not null default false,                  -- "Có chỗ ở" (việc làm)
  contact      text not null check (char_length(contact) between 3 and 100),
  tags         text not null default '',                        -- từ khoá ẩn để tìm kiếm không dấu
  status       text not null default 'pending' check (status in ('pending','approved','filled')),
  consent_at   timestamptz not null default now()
);
create index if not exists listings_board_idx on listings (kind, status, approved_at desc);

-- 5) Tìm kiếm không dấu: vn_fold('Thẻ Cư Trú') = 'the cu tru'
create or replace function vn_fold(t text) returns text language sql immutable as $$
  select translate(lower(regexp_replace(normalize(t, NFD), '[\u0300-\u036f]', '', 'g')), 'đ', 'd')
$$;

-- 6) Thống kê: ghi lại thời điểm kiểm chứng và đánh dấu nội dung nhập mẫu (không tính vào thống kê)
alter table answers   add column if not exists verified_at timestamptz;
alter table questions add column if not exists is_imported boolean not null default false;
-- Lượt xem ẩn danh (chỉ một số nguyên, không lưu thông tin cá nhân)
alter table questions add column if not exists views integer not null default 0;
