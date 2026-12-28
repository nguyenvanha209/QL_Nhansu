-- ============================================================
--  MẬT KHẨU 14 KÝ TỰ, XÁC THỰC HAI LỚP, NHẬT KÝ TẠI MÁY CHỦ, CHẶN GHI DANH MỤC
--  CHỈ CHẠY SAU KHI: đã chạy 08, 09, 11, 12, 13, 14 VÀ bản phần mềm mới đã lên mạng (bản cũ sẽ báo lỗi ghi nhật ký).
--  Chạy trong: Supabase → SQL Editor → New query → dán toàn bộ → Run. An toàn để chạy lại.
--  Có điểm nào không khớp thì cả tệp tự hủy, máy chủ giữ nguyên như trước khi chạy.
--
--  Sau khi chạy:
--   - Mật khẩu đặt mới phải từ 14 ký tự, đủ chữ thường, chữ hoa, số, ký tự đặc biệt. Mật khẩu đang dùng vẫn đăng nhập được.
--   - Tài khoản được quản trị viên cấp, đặt lại mật khẩu: phải đổi ở lần đăng nhập đầu, chưa đổi thì máy chủ không cho xem dữ liệu.
--   - Các tài khoản đang có CHỈ bị bắt đổi khi quản trị viên đặt "Ngày bắt buộc" ở trang Tài khoản. Từ ngày đó, tài khoản
--     quản trị cũng phải đổi mật khẩu 60 ngày một lần.
--   - Ai đã bật xác thực hai lớp thì chưa nhập mã là chưa xem được dữ liệu.
--   - Sai mật khẩu 5 lần liên tiếp khóa 15 phút (trước đây 10 lần).
--   - Nhật ký ghi tại máy chủ kèm giờ máy chủ, địa chỉ mạng; chỉ quản trị viên xem; không ai sửa, xóa được qua phần mềm.
--   - Tài khoản đơn vị chỉ sửa được trong danh mục: địa chỉ, điện thoại, email và quy mô lớp của đơn vị mình.
--   - Thông báo kết quả nâng lương nhà giáo: chỉ trường học, cấp phường phụ trách trường học đọc; tài khoản đơn vị không sửa được.
--   - Quản trị viên bị khóa hoặc bị đổi vai trò là mất quyền quản trị ngay.
-- ============================================================

begin;

-- 0. Kiểm tra trước
do $$
declare v_qt int;
begin
  if to_regprocedure('public.la_tai_khoan_hop_le()') is null or to_regprocedure('public.duoc_xem_minh_chung(text)') is null
     or to_regprocedure('public.la_phien_cua(text)') is null then
    raise exception 'Chưa chạy đủ các tệp 06, 14 - dừng, chưa thay đổi gì';
  end if;
  if to_regclass('auth.mfa_factors') is null
     or not has_table_privilege(current_user, 'auth.mfa_factors', 'select, delete') then
    raise exception 'Không đọc được bảng xác thực hai lớp (auth.mfa_factors) - dừng, chưa thay đổi gì';
  end if;
  select count(*) into v_qt
    from public.app_state a
   cross join jsonb_array_elements(a.value -> 'state' -> 'users') u
    join public.mat_khau m on public.email_dang_nhap(m.username) = public.email_dang_nhap(u ->> 'username')
   where a.key = 'ql-users' and u ->> 'role' = 'ADMIN' and m.la_admin
     and coalesce((u ->> 'active')::boolean, true);
  if v_qt = 0 then
    raise exception 'Không thấy quản trị viên đang hoạt động trong danh sách tài khoản - dừng, chưa thay đổi gì';
  end if;
end $$;

-- ------------------------------------------------------------
-- 1. Bảng và cột mới
-- ------------------------------------------------------------
alter table public.mat_khau add column if not exists phai_doi  boolean not null default false;  -- được cấp / đặt lại, chưa tự đổi
alter table public.mat_khau add column if not exists dat_chuan boolean not null default false;  -- đặt theo quy tắc 14 ký tự

create table if not exists public.cau_hinh_bao_mat (
  id           int primary key default 1 check (id = 1),
  han_mat_khau date                         -- từ ngày này mọi tài khoản phải có mật khẩu đạt chuẩn; trống = chưa bắt buộc
);
insert into public.cau_hinh_bao_mat (id) values (1) on conflict (id) do nothing;
alter table public.cau_hinh_bao_mat enable row level security;
revoke all on table public.cau_hinh_bao_mat from public, anon, authenticated;

create table if not exists public.nhat_ky_he_thong (
  id         text primary key,
  luc        timestamptz not null default clock_timestamp(),
  tai_khoan  text,
  user_id    text,
  ho_ten     text,
  hanh_dong  text not null,
  doi_tuong  text not null default '',
  ban_ghi    text,
  mo_ta      text not null default '',
  don_vi     text,
  chi_tiet   jsonb,
  thiet_bi   text,
  dia_chi    text,
  nguon      text not null default 'PHAN_MEM'   -- PHAN_MEM: phần mềm gửi; MAY_CHU: máy chủ tự ghi; CU: chuyển từ nhật ký cũ
);
create index if not exists nhat_ky_he_thong_luc on public.nhat_ky_he_thong (luc desc);
alter table public.nhat_ky_he_thong enable row level security;   -- không có quy tắc nào: chỉ đọc, ghi qua hàm bên dưới
revoke all on table public.nhat_ky_he_thong from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant select on table public.nhat_ky_he_thong to service_role;   -- công cụ sao lưu
  end if;
end $$;

-- ------------------------------------------------------------
-- 2. Điều kiện của phiên: đã qua lớp hai (nếu có bật) và không nợ đổi mật khẩu
-- ------------------------------------------------------------
create or replace function public.da_qua_hai_lop()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
$$;

-- Lý do phải đổi mật khẩu của một tài khoản (null = không phải đổi)
create or replace function public.ly_do_doi_mat_khau(p_username text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
           when m.phai_doi then 'DUOC_CAP'
           when c.han_mat_khau is null or (now() at time zone 'Asia/Ho_Chi_Minh')::date < c.han_mat_khau then null
           when not m.dat_chuan then 'CHUA_DAT_CHUAN'
           when m.la_admin and m.updated_at < now() - interval '60 days' then 'QUA_60_NGAY'
         end
    from mat_khau m cross join cau_hinh_bao_mat c
   where m.username = p_username
$$;

create or replace function public.phien_du_dieu_kien()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.da_qua_hai_lop() and not exists (
    select 1 from mat_khau m
     where public.email_dang_nhap(m.username) = coalesce(auth.jwt() ->> 'email', '')
       and public.ly_do_doi_mat_khau(m.username) is not null)
$$;

revoke all on function public.da_qua_hai_lop() from public, anon;
revoke all on function public.ly_do_doi_mat_khau(text) from public, anon, authenticated;
revoke all on function public.phien_du_dieu_kien() from public, anon;
grant execute on function public.da_qua_hai_lop() to authenticated;
grant execute on function public.phien_du_dieu_kien() to authenticated;

-- Hai hàm gốc mà mọi quy tắc khác dựa vào: thêm điều kiện của phiên
create or replace function public.la_quan_tri()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.phien_du_dieu_kien() and exists (
    select 1
      from mat_khau m, app_state a, jsonb_array_elements(a.value -> 'state' -> 'users') u
     where m.la_admin
       and public.email_dang_nhap(m.username) = coalesce(auth.jwt() ->> 'email', '')
       and a.key = 'ql-users'
       and public.email_dang_nhap(u ->> 'username') = coalesce(auth.jwt() ->> 'email', '')
       and coalesce((u ->> 'active')::boolean, true)
       and (u ->> 'role' = 'ADMIN' or coalesce(u -> 'quyenRieng' -> 'them', '[]'::jsonb) ? 'admin:admin')
       and not coalesce(u -> 'quyenRieng' -> 'bot', '[]'::jsonb) ? 'admin:admin'
  )
$$;

create or replace function public.vai_tro_phien(out vai_tro text, out don_vi_id text)
language sql
stable
security definer
set search_path = public
as $$
  select u ->> 'role', u ->> 'donViId'
    from app_state a, jsonb_array_elements(a.value -> 'state' -> 'users') u
   where a.key = 'ql-users'
     and coalesce((u ->> 'active')::boolean, true)
     and public.email_dang_nhap(u ->> 'username') = coalesce(auth.jwt() ->> 'email', '')
     and public.phien_du_dieu_kien()
   limit 1
$$;

-- ------------------------------------------------------------
-- 3. Nhật ký tại máy chủ
-- ------------------------------------------------------------
create or replace function public.dia_chi_goi()
returns text
language plpgsql
stable
set search_path = public
as $$
declare h jsonb;
begin
  h := nullif(current_setting('request.headers', true), '')::jsonb;
  return left(coalesce(h ->> 'cf-connecting-ip', trim(split_part(h ->> 'x-forwarded-for', ',', 1))), 64);
exception when others then
  return null;
end;
$$;

-- Máy chủ tự ghi (đăng nhập hỏng, tự đổi mật khẩu, gỡ hai lớp, đổi ngày bắt buộc)
create or replace function public.ghi_nhat_ky_may_chu(p_username text, p_hanh_dong text, p_mo_ta text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_u jsonb;
begin
  select u into v_u from app_state a, jsonb_array_elements(a.value -> 'state' -> 'users') u
   where a.key = 'ql-users' and u ->> 'username' = p_username limit 1;
  insert into nhat_ky_he_thong (id, tai_khoan, user_id, ho_ten, hanh_dong, doi_tuong, ban_ghi, mo_ta, don_vi, dia_chi, nguon)
  values (gen_random_uuid()::text, p_username, v_u ->> 'id', coalesce(v_u ->> 'fullName', p_username), p_hanh_dong, 'User',
          v_u ->> 'id', p_mo_ta, v_u ->> 'donViId', public.dia_chi_goi(), 'MAY_CHU');
end;
$$;

-- Phần mềm gửi nhật ký: người thực hiện, giờ, địa chỉ do máy chủ xác định, không lấy theo trình duyệt gửi lên
create or replace function public.ghi_nhat_ky(p_dong jsonb)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare v_u jsonb; v_so int;
begin
  if jsonb_typeof(p_dong) is distinct from 'array' or jsonb_array_length(p_dong) > 500 then
    raise exception 'Dữ liệu nhật ký không hợp lệ';
  end if;
  select u into v_u from app_state a, jsonb_array_elements(a.value -> 'state' -> 'users') u
   where a.key = 'ql-users' and public.email_dang_nhap(u ->> 'username') = coalesce(auth.jwt() ->> 'email', '') limit 1;
  if v_u is null then
    raise exception 'Tài khoản không có trong danh sách';
  end if;
  insert into nhat_ky_he_thong (id, tai_khoan, user_id, ho_ten, hanh_dong, doi_tuong, ban_ghi, mo_ta, don_vi, chi_tiet, thiet_bi, dia_chi)
  select left(d ->> 'id', 64), v_u ->> 'username', v_u ->> 'id', v_u ->> 'fullName',
         left(coalesce(d ->> 'action', '?'), 30), left(coalesce(d ->> 'entity', ''), 60), left(d ->> 'entityId', 200),
         left(coalesce(d ->> 'moTa', ''), 4000), left(d ->> 'donViId', 64),
         case when length((d -> 'chiTiet')::text) <= 60000 then d -> 'chiTiet' end,
         left(d ->> 'thietBi', 100), public.dia_chi_goi()
    from jsonb_array_elements(p_dong) d
   where coalesce(d ->> 'id', '') <> ''
  on conflict (id) do nothing;
  get diagnostics v_so = row_count;
  return v_so;
end;
$$;

-- Quản trị viên đọc nhật ký theo khoảng ngày (mới nhất trước, tối đa p_toi_da dòng)
create or replace function public.doc_nhat_ky(p_tu timestamptz, p_den timestamptz, p_toi_da int default 5000)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.la_quan_tri() then
    raise exception 'Chỉ quản trị viên được xem nhật ký';
  end if;
  return coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', n.id, 'thoiGian', to_char(n.luc at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'userId', coalesce(n.user_id, ''), 'userFullName', coalesce(n.ho_ten, n.tai_khoan, ''),
      'action', n.hanh_dong, 'entity', n.doi_tuong, 'entityId', n.ban_ghi, 'moTa', n.mo_ta, 'donViId', n.don_vi,
      'chiTiet', n.chi_tiet, 'thietBi', n.thiet_bi, 'diaChi', n.dia_chi)) order by n.luc desc)
    from (select * from nhat_ky_he_thong where luc >= p_tu and luc < p_den
           order by luc desc limit least(greatest(p_toi_da, 1), 20000)) n), '[]'::jsonb);
end;
$$;

revoke all on function public.dia_chi_goi() from public, anon, authenticated;
revoke all on function public.ghi_nhat_ky_may_chu(text, text, text) from public, anon, authenticated;
revoke all on function public.ghi_nhat_ky(jsonb) from public, anon;
revoke all on function public.doc_nhat_ky(timestamptz, timestamptz, int) from public, anon;
grant execute on function public.ghi_nhat_ky(jsonb) to authenticated;
grant execute on function public.doc_nhat_ky(timestamptz, timestamptz, int) to authenticated;

-- Chuyển nhật ký cũ sang bảng mới (kho cũ vẫn giữ nguyên, chỉ quản trị viên đọc được)
insert into public.nhat_ky_he_thong (id, luc, user_id, ho_ten, hanh_dong, doi_tuong, ban_ghi, mo_ta, don_vi, chi_tiet, thiet_bi, nguon)
select n ->> 'id', (n ->> 'thoiGian')::timestamptz, n ->> 'userId', n ->> 'userFullName', coalesce(n ->> 'action', '?'), coalesce(n ->> 'entity', ''),
       n ->> 'entityId', coalesce(n ->> 'moTa', ''), n ->> 'donViId', n -> 'chiTiet', n ->> 'thietBi', 'CU'
  from public.app_state a, jsonb_array_elements(coalesce(a.value -> 'state' -> 'nhatKys', '[]'::jsonb)) n
 where a.key = 'ql-nhat-ky' and coalesce(n ->> 'id', '') <> '' and n ->> 'thoiGian' ~ '^\d{4}-\d\d-\d\dT'
on conflict (id) do nothing;

-- ------------------------------------------------------------
-- 4. Đăng nhập, mật khẩu
-- ------------------------------------------------------------
create or replace function public.ghi_nhan_sai_mat_khau(p_username text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare v_rec mat_khau%rowtype;
begin
  update mat_khau
     set so_lan_sai = case when khoa_den is not null and khoa_den <= now() then 1 else so_lan_sai + 1 end,
         khoa_den   = case when (case when khoa_den is not null and khoa_den <= now() then 1 else so_lan_sai + 1 end) >= 5
                           then now() + interval '15 minutes' end
   where username = p_username
   returning * into v_rec;
  if found then
    perform public.ghi_nhat_ky_may_chu(p_username, 'LOGIN_FAIL', case when v_rec.khoa_den is null
      then 'Sai mật khẩu: ' || p_username || ' (còn ' || (5 - v_rec.so_lan_sai) || ' lần thử)'
      else 'Sai mật khẩu 5 lần: ' || p_username || ' - khóa 15 phút' end);
  end if;
end;
$$;

create or replace function public.dang_nhap(p_username text, p_password text)
returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare v_rec mat_khau%rowtype;
begin
  select * into v_rec from mat_khau where username = p_username;
  if not found then
    perform pg_sleep(0.1);
    return json_build_object('ok', false, 'ly_do', 'SAI', 'con_lai', 4, 'may_chu_ghi', true);
  end if;
  if v_rec.khoa_den is not null and v_rec.khoa_den > now() then
    return json_build_object('ok', false, 'ly_do', 'KHOA', 'khoa_den', v_rec.khoa_den, 'may_chu_ghi', true);
  end if;
  if crypt(p_password, v_rec.pass_hash) = v_rec.pass_hash then
    update mat_khau set so_lan_sai = 0, khoa_den = null where username = p_username;
    return json_build_object('ok', true);
  end if;
  perform public.ghi_nhan_sai_mat_khau(p_username);
  select * into v_rec from mat_khau where username = p_username;
  if v_rec.khoa_den is not null then
    return json_build_object('ok', false, 'ly_do', 'KHOA', 'khoa_den', v_rec.khoa_den, 'may_chu_ghi', true);
  end if;
  return json_build_object('ok', false, 'ly_do', 'SAI', 'con_lai', 5 - v_rec.so_lan_sai, 'may_chu_ghi', true);
end;
$$;

-- Quy tắc mật khẩu (phần mềm kiểm cùng quy tắc: src/utils/matKhau.ts)
create or replace function public.kiem_chuan_mat_khau(p_moi text, p_username text)
returns void
language plpgsql
immutable
as $$
begin
  if length(coalesce(p_moi, '')) < 14 then
    raise exception 'Mật khẩu phải từ 14 ký tự trở lên';
  end if;
  if octet_length(p_moi) > 72 then
    raise exception 'Mật khẩu quá dài, tối đa 72 ký tự không dấu';
  end if;
  if p_moi !~ '[a-z]' or p_moi !~ '[A-Z]' or p_moi !~ '[0-9]' or p_moi !~ '[^A-Za-z0-9[:space:]]' then
    raise exception 'Mật khẩu phải có đủ chữ thường, chữ hoa, chữ số và ký tự đặc biệt';
  end if;
  if length(p_username) >= 4 and position(lower(p_username) in lower(p_moi)) > 0 then
    raise exception 'Mật khẩu không được chứa tên đăng nhập, chọn ký tự khác';
  end if;
end;
$$;

create or replace function public.doi_mat_khau(p_username text, p_cu text, p_moi text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare v_rec mat_khau%rowtype;
begin
  if not public.la_phien_cua(p_username) then
    return false;
  end if;
  if not public.da_qua_hai_lop() then
    raise exception 'Chưa nhập mã xác thực hai lớp, đăng nhập lại để nhập mã 6 ký tự';
  end if;
  perform public.kiem_chuan_mat_khau(p_moi, p_username);
  select * into v_rec from mat_khau where username = p_username;
  if not found then
    return false;
  end if;
  if v_rec.khoa_den is not null and v_rec.khoa_den > now() then
    raise exception 'Tài khoản đang bị tạm khoá do nhập sai nhiều lần, thử lại sau 15 phút';
  end if;
  if crypt(p_cu, v_rec.pass_hash) <> v_rec.pass_hash then
    perform public.ghi_nhan_sai_mat_khau(p_username);
    return false;
  end if;
  if p_cu = p_moi then
    raise exception 'Mật khẩu mới phải khác mật khẩu đang dùng, đổi ít nhất vài ký tự';
  end if;
  update mat_khau
     set pass_hash = crypt(p_moi, gen_salt('bf')), so_lan_sai = 0, khoa_den = null, updated_at = now(),
         phai_doi = false, dat_chuan = true
   where username = p_username;
  perform public.ghi_nhat_ky_may_chu(p_username, 'PASSWORD', 'Tự đổi mật khẩu: ' || p_username);
  return true;
end;
$$;

-- Xác nhận người gọi là quản trị viên bằng chính mật khẩu của họ (dùng chung cho mọi thao tác đặc quyền)
create or replace function public.xac_nhan_quan_tri(p_admin text, p_admin_pass text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare v_rec mat_khau%rowtype;
begin
  if not public.la_phien_cua(p_admin) or not public.la_quan_tri() then
    return false;
  end if;
  select * into v_rec from mat_khau where username = p_admin;
  if v_rec.khoa_den is not null and v_rec.khoa_den > now() then
    raise exception 'Tài khoản quản trị đang bị tạm khoá do nhập sai nhiều lần, thử lại sau 15 phút';
  end if;
  if crypt(p_admin_pass, v_rec.pass_hash) <> v_rec.pass_hash then
    perform public.ghi_nhan_sai_mat_khau(p_admin);
    return false;
  end if;
  update mat_khau set so_lan_sai = 0, khoa_den = null where username = p_admin;
  return true;
end;
$$;

create or replace function public.admin_dat_mat_khau(
  p_admin text, p_admin_pass text, p_username text, p_moi text, p_la_admin boolean default false
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform public.kiem_chuan_mat_khau(p_moi, p_username);
  if not public.xac_nhan_quan_tri(p_admin, p_admin_pass) then
    return false;
  end if;
  insert into mat_khau (username, pass_hash, la_admin, phai_doi, dat_chuan)
       values (p_username, crypt(p_moi, gen_salt('bf')), p_la_admin, p_username <> p_admin, true)
  on conflict (username) do update
      set pass_hash = excluded.pass_hash, la_admin = excluded.la_admin, phai_doi = excluded.phai_doi, dat_chuan = true,
          so_lan_sai = 0, khoa_den = null, updated_at = now();
  return true;
end;
$$;

create or replace function public.admin_xoa_mat_khau(p_admin text, p_admin_pass text, p_username text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.xac_nhan_quan_tri(p_admin, p_admin_pass) then
    return false;
  end if;
  delete from mat_khau where username = p_username;
  return true;
end;
$$;

-- Gỡ xác thực hai lớp cho người mất điện thoại
create or replace function public.admin_go_hai_lop(p_admin text, p_admin_pass text, p_username text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.xac_nhan_quan_tri(p_admin, p_admin_pass) then
    return false;
  end if;
  delete from auth.mfa_factors f using auth.users x
   where f.user_id = x.id and x.email = public.email_dang_nhap(p_username);
  perform public.ghi_nhat_ky_may_chu(p_admin, 'PASSWORD', 'Gỡ xác thực hai lớp của tài khoản ' || p_username);
  return true;
end;
$$;

-- Đặt ngày bắt buộc mật khẩu đạt chuẩn (null = chưa bắt buộc)
create or replace function public.admin_dat_han_mat_khau(p_admin text, p_admin_pass text, p_han date)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.xac_nhan_quan_tri(p_admin, p_admin_pass) then
    return false;
  end if;
  update cau_hinh_bao_mat set han_mat_khau = p_han where id = 1;
  perform public.ghi_nhat_ky_may_chu(p_admin, 'UPDATE',
    case when p_han is null then 'Bỏ ngày bắt buộc đổi mật khẩu 14 ký tự'
         else 'Đặt ngày bắt buộc mật khẩu 14 ký tự: ' || to_char(p_han, 'DD/MM/YYYY') end);
  return true;
end;
$$;

-- Trạng thái phiên hiện tại: có phải nhập mã, có phải đổi mật khẩu không
create or replace function public.trang_thai_phien()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'can_ma', not public.da_qua_hai_lop(),
    'hai_lop', exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified'),
    'ly_do_doi', public.ly_do_doi_mat_khau(m.username),
    'dat_chuan', coalesce(m.dat_chuan, false),
    'la_admin', coalesce(m.la_admin, false),
    'doi_luc', m.updated_at,
    'han', c.han_mat_khau)
  from cau_hinh_bao_mat c
  left join mat_khau m on public.email_dang_nhap(m.username) = coalesce(auth.jwt() ->> 'email', '')
$$;

-- Bảng rà soát tài khoản cho quản trị viên
create or replace function public.an_toan_tai_khoan()
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.la_quan_tri() then
    raise exception 'Chỉ quản trị viên được xem';
  end if;
  return json_build_object(
    'han', (select han_mat_khau from cau_hinh_bao_mat),
    'ra_soat_cuoi', (select max(luc) from nhat_ky_he_thong where doi_tuong = 'RaSoatQuyen'),
    'ds', coalesce((select json_agg(json_build_object(
        'username', m.username, 'dang_nhap_cuoi', x.last_sign_in_at, 'doi_luc', m.updated_at, 'phai_doi', m.phai_doi,
        'dat_chuan', m.dat_chuan, 'khoa_den', case when m.khoa_den > now() then m.khoa_den end,
        'hai_lop', exists (select 1 from auth.mfa_factors f where f.user_id = x.id and f.status = 'verified')))
      from mat_khau m left join auth.users x on x.email = public.email_dang_nhap(m.username)), '[]'::json));
end;
$$;

revoke all on function public.kiem_chuan_mat_khau(text, text) from public, anon, authenticated;
revoke all on function public.xac_nhan_quan_tri(text, text) from public, anon, authenticated;
revoke all on function public.admin_go_hai_lop(text, text, text) from public, anon;
revoke all on function public.admin_dat_han_mat_khau(text, text, date) from public, anon;
revoke all on function public.trang_thai_phien() from public, anon;
revoke all on function public.an_toan_tai_khoan() from public, anon;
grant execute on function public.admin_go_hai_lop(text, text, text) to authenticated;
grant execute on function public.admin_dat_han_mat_khau(text, text, date) to authenticated;
grant execute on function public.trang_thai_phien() to authenticated;
grant execute on function public.an_toan_tai_khoan() to authenticated;

-- ------------------------------------------------------------
-- 5. Quyền đọc / ghi ô dữ liệu: như 14, thêm quy tắc cho nhật ký cũ và thông báo kết quả
-- ------------------------------------------------------------
create or replace function public.duoc_truy_cap_kho(p_key text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_vi   int := position('::' in p_key);
  v_ten  text := case when v_vi = 0 then p_key else left(p_key, v_vi - 1) end;
  v_manh text := case when v_vi = 0 then null else substr(p_key, v_vi + 2) end;
  v_role text;
  v_dv   text;
  v_khoi text[];
begin
  if public.la_quan_tri() then
    return true;
  end if;
  select vai_tro, don_vi_id into v_role, v_dv from public.vai_tro_phien();
  if v_role is null or v_ten = 'ql-nhat-ky' then
    return false;                      -- nhật ký: chỉ quản trị viên
  end if;
  if v_ten = 'ql-thong-bao' then       -- thông báo kết quả nâng lương, phụ cấp thâm niên nhà giáo
    if v_role in ('HIEU_TRUONG', 'CB_TRUONG') then
      return coalesce(public.khoi_cua_don_vi(v_dv) = 'TRUONG_HOC', false);
    end if;
    v_khoi := public.khoi_phu_trach_phien();
    return v_khoi is null or cardinality(v_khoi) = 0 or 'TRUONG_HOC' = any (v_khoi);
  end if;
  if v_ten not in ('ql-vien-chuc', 'ql-luong', 'ql-de-xuat', 'ql-truy-linh', 'ql-dang-ky-ldtl') then
    return true;                       -- kho dùng chung: mọi tài khoản hợp lệ
  end if;
  if v_role not in ('HIEU_TRUONG', 'CB_TRUONG') then
    v_khoi := public.khoi_phu_trach_phien();
    if v_khoi is null or cardinality(v_khoi) = 0 then
      return true;                     -- cấp phường không giới hạn khối: toàn phường
    end if;
    if v_manh is null then
      return false;                    -- ô cũ chưa chia chứa dữ liệu mọi khối
    end if;
    return v_manh = '_goc' or public.khoi_cua_don_vi(v_manh) = any (v_khoi);
  end if;
  if v_manh is null then
    return false;                      -- ô cũ chưa chia chứa dữ liệu mọi đơn vị
  end if;
  return v_manh = '_goc' or (v_dv is not null and v_manh = v_dv)
      or v_manh = any (public.don_vi_them_phien());   -- đơn vị được giao theo dõi thêm
end;
$$;

-- ------------------------------------------------------------
-- 6. Kiểm tra mỗi lần ghi: như 08, thêm danh mục, thông báo kết quả và chặn xóa kho dùng chung
-- ------------------------------------------------------------
-- Danh mục do tài khoản đơn vị ghi: chỉ nhận phần của đơn vị mình, phần khác giữ như trên máy chủ (không báo lỗi,
-- vì phần mềm ở máy đơn vị có thể tự bổ sung danh mục khi nâng cấp)
create or replace function public.gop_danh_muc_don_vi(p_cu jsonb, p_moi jsonb, p_don_vi text[])
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  v_kq  jsonb := p_cu;
  v_ten text;
begin
  v_kq := jsonb_set(v_kq, '{state,donVis}', (
    select coalesce(jsonb_agg(case when c.d ->> 'id' = any (p_don_vi) and n.d is not null
             then (c.d - '{diaChi,soDienThoai,email}'::text[]) || coalesce((
                    select jsonb_object_agg(e.k, e.v) from jsonb_each(n.d) as e(k, v) where e.k in ('diaChi', 'soDienThoai', 'email')), '{}'::jsonb)
             else c.d end order by c.o), '[]'::jsonb)
      from jsonb_array_elements(coalesce(p_cu #> '{state,donVis}', '[]'::jsonb)) with ordinality c(d, o)
      left join lateral (
        select x as d from jsonb_array_elements(case when jsonb_typeof(p_moi #> '{state,donVis}') = 'array' then p_moi #> '{state,donVis}' else '[]'::jsonb end) x
         where x ->> 'id' = c.d ->> 'id' limit 1) n on true));
  foreach v_ten in array array['quyMoTruongs', 'quyMoLichSu'] loop
    if jsonb_typeof(p_moi #> array['state', v_ten]) = 'array' then
      v_kq := jsonb_set(v_kq, array['state', v_ten], (
        select coalesce(jsonb_agg(z.d order by z.nhom, z.o), '[]'::jsonb) from (
          select d, 0 as nhom, o from jsonb_array_elements(coalesce(p_cu #> array['state', v_ten], '[]'::jsonb)) with ordinality t(d, o)
           where not coalesce(d ->> 'donViId' = any (p_don_vi), false)
          union all
          select d, 1, o from jsonb_array_elements(p_moi #> array['state', v_ten]) with ordinality t(d, o)
           where d ->> 'donViId' = any (p_don_vi)
        ) z));
    end if;
  end loop;
  return v_kq;
end;
$$;
revoke all on function public.gop_danh_muc_don_vi(jsonb, jsonb, text[]) from public, anon, authenticated;

create or replace function public.bao_ve_app_state()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role  text;
  v_dv    text;
  v_rieng jsonb;
begin
  -- Công cụ quản trị (service_role, SQL Editor) và quản trị viên: không chặn
  if coalesce(auth.role(), '') <> 'authenticated' or public.la_quan_tri() then
    return coalesce(new, old);
  end if;

  if tg_op = 'DELETE' then
    -- Phần mềm chỉ xóa ô cũ chưa chia của các kho chia theo đơn vị
    if old.key not in ('ql-vien-chuc', 'ql-luong', 'ql-de-xuat', 'ql-truy-linh', 'ql-dang-ky-ldtl') then
      raise exception 'Chỉ quản trị viên được xoá kho dữ liệu %', old.key;
    end if;
    return old;
  end if;

  if new.key = 'ql-users' then
    if tg_op = 'INSERT' then
      raise exception 'Chỉ quản trị viên được tạo danh sách tài khoản';
    end if;
    if public.phan_quyen_tai_khoan(old.value) is distinct from public.phan_quyen_tai_khoan(new.value) then
      raise exception 'Chỉ quản trị viên được thêm, xoá tài khoản hoặc đổi vai trò, trường phụ trách, trạng thái';
    end if;
    return new;
  end if;

  if new.key in ('ql-danh-muc', 'ql-thong-bao') then
    select vai_tro, don_vi_id into v_role, v_dv from public.vai_tro_phien();
    if v_role in ('HIEU_TRUONG', 'CB_TRUONG') then
      select u -> 'quyenRieng' -> 'them' into v_rieng
        from app_state a, jsonb_array_elements(a.value -> 'state' -> 'users') u
       where a.key = 'ql-users' and public.email_dang_nhap(u ->> 'username') = coalesce(auth.jwt() ->> 'email', '') limit 1;
      v_rieng := coalesce(v_rieng, '[]'::jsonb);
      if new.key = 'ql-thong-bao' and not (v_rieng ? 'thongBao:write' or v_rieng ? 'thongBao:approve') then
        raise exception 'Tài khoản đơn vị không được sửa thông báo kết quả';
      end if;
      if new.key = 'ql-danh-muc' and not (v_rieng ? 'quyDinh:write') then
        if tg_op = 'INSERT' then
          raise exception 'Tài khoản đơn vị không được tạo danh mục';
        end if;
        new.value := public.gop_danh_muc_don_vi(old.value, new.value,
                       array_remove(array[v_dv] || public.don_vi_them_phien(), null));
      end if;
    end if;
  end if;

  return new;
end;
$$;

commit;

-- 7. Kiểm tra (một bảng duy nhất, cột ket_qua phải là DAT ở mọi dòng)
select 'Nhật ký cũ đã chuyển đủ sang bảng mới' as noi_dung,
       case when c.so <= m.so then 'DAT' else 'XEM LAI' end as ket_qua, c.so || ' dòng cũ, ' || m.so || ' dòng đã chuyển' as chi_tiet
  from (select count(*) so from public.app_state a, jsonb_array_elements(coalesce(a.value -> 'state' -> 'nhatKys', '[]'::jsonb)) n where a.key = 'ql-nhat-ky') c,
       (select count(*) so from public.nhat_ky_he_thong where nguon = 'CU') m
union all
select 'Người dùng không đọc, sửa thẳng được bảng nhật ký, mật khẩu, cấu hình',
       case when has_table_privilege('authenticated', 'public.nhat_ky_he_thong', 'select, insert, update, delete')
              or has_table_privilege('authenticated', 'public.mat_khau', 'select, insert, update, delete')
              or has_table_privilege('authenticated', 'public.cau_hinh_bao_mat', 'select, insert, update, delete') then 'XEM LAI' else 'DAT' end, null
union all
select 'Người chưa đăng nhập chỉ gọi được hàm đăng nhập',
       case when exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace
              and p.proname in ('ghi_nhat_ky', 'doc_nhat_ky', 'doi_mat_khau', 'admin_dat_mat_khau', 'admin_xoa_mat_khau', 'admin_go_hai_lop',
                                'admin_dat_han_mat_khau', 'trang_thai_phien', 'an_toan_tai_khoan', 'xac_nhan_quan_tri', 'ghi_nhat_ky_may_chu')
              and has_function_privilege('anon', p.oid, 'execute')) then 'XEM LAI' else 'DAT' end, null
union all
select 'Chưa bắt ai đổi mật khẩu ngay khi chạy tệp này',
       case when exists (select 1 from public.mat_khau where public.ly_do_doi_mat_khau(username) is not null) then 'XEM LAI' else 'DAT' end,
       (select string_agg(username, '; ') from public.mat_khau where public.ly_do_doi_mat_khau(username) is not null);

-- ------------------------------------------------------------
-- QUẢN TRỊ VIÊN MẤT ĐIỆN THOẠI (không còn quản trị viên khác gỡ giúp): thay tên đăng nhập rồi chạy
--   delete from auth.mfa_factors f using auth.users x
--    where f.user_id = x.id and x.email = public.email_dang_nhap('ten-dang-nhap');
-- BỎ NGÀY BẮT BUỘC ĐỔI MẬT KHẨU (khẩn cấp):  update public.cau_hinh_bao_mat set han_mat_khau = null;
-- QUAY LẠI NHƯ TRƯỚC (khẩn cấp): chạy lại lần lượt 06, 08 (mục 2 và 4), 09 (mục 1), 14.
-- ------------------------------------------------------------
