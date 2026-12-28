-- ============================================================
--  BẮT BUỘC ĐỔI MẬT KHẨU VÀ BẬT XÁC THỰC HAI LỚP TỪ NGÀY 29/12/2026 (mọi tài khoản)
--  CHỈ CHẠY SAU KHI: đã chạy 15 VÀ bản phần mềm mới đã lên mạng (bản cũ không có bước bật hai lớp lúc đăng nhập,
--  người dùng sẽ không vào được).
--  Chạy trong: Supabase → SQL Editor → New query → dán toàn bộ → Run. An toàn để chạy lại.
--  Có điểm nào không khớp thì cả tệp tự hủy, máy chủ giữ nguyên như trước khi chạy.
--
--  Từ ngày bắt buộc (0 giờ, giờ Việt Nam):
--   - Mật khẩu chưa theo quy tắc 14 ký tự: phải đổi ngay sau khi đăng nhập.
--   - Chưa bật hai lớp: phải bật ngay sau khi đăng nhập, chưa bật thì máy chủ không cho xem, sửa dữ liệu.
--  Hai ngày này quản trị viên đổi được ở trang Tài khoản → Rà soát quyền, bảo mật.
-- ============================================================

begin;

do $$
begin
  if to_regprocedure('public.phien_du_dieu_kien()') is null or to_regprocedure('public.xac_nhan_quan_tri(text, text)') is null then
    raise exception 'Chưa chạy tệp 15 - dừng, chưa thay đổi gì';
  end if;
end $$;

alter table public.cau_hinh_bao_mat add column if not exists han_hai_lop date;  -- từ ngày này mọi tài khoản phải bật hai lớp; trống = chưa bắt buộc

-- Ngày đã đặt trước đó (ở trang Tài khoản) thì giữ nguyên
update public.cau_hinh_bao_mat
   set han_mat_khau = coalesce(han_mat_khau, date '2026-12-29'),
       han_hai_lop  = coalesce(han_hai_lop,  date '2026-12-29')
 where id = 1;

-- Phiên hiện tại đã tới ngày bắt buộc mà tài khoản chưa bật hai lớp
create or replace function public.phai_bat_hai_lop()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select (now() at time zone 'Asia/Ho_Chi_Minh')::date >= c.han_hai_lop from cau_hinh_bao_mat c where c.id = 1), false)
     and not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
$$;
revoke all on function public.phai_bat_hai_lop() from public, anon;
grant execute on function public.phai_bat_hai_lop() to authenticated;

-- Như 15, thêm điều kiện hai lớp. Mọi quy tắc đọc, ghi dữ liệu và quyền quản trị đều dựa vào hàm này
create or replace function public.phien_du_dieu_kien()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.da_qua_hai_lop() and not public.phai_bat_hai_lop() and not exists (
    select 1 from mat_khau m
     where public.email_dang_nhap(m.username) = coalesce(auth.jwt() ->> 'email', '')
       and public.ly_do_doi_mat_khau(m.username) is not null)
$$;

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
    'phai_bat', public.phai_bat_hai_lop(),
    'ly_do_doi', public.ly_do_doi_mat_khau(m.username),
    'dat_chuan', coalesce(m.dat_chuan, false),
    'la_admin', coalesce(m.la_admin, false),
    'doi_luc', m.updated_at,
    'han', c.han_mat_khau,
    'han_hai_lop', c.han_hai_lop)
  from cau_hinh_bao_mat c
  left join mat_khau m on public.email_dang_nhap(m.username) = coalesce(auth.jwt() ->> 'email', '')
$$;

create or replace function public.admin_dat_han_hai_lop(p_admin text, p_admin_pass text, p_han date)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.xac_nhan_quan_tri(p_admin, p_admin_pass) then
    return false;
  end if;
  update cau_hinh_bao_mat set han_hai_lop = p_han where id = 1;
  perform public.ghi_nhat_ky_may_chu(p_admin, 'UPDATE',
    case when p_han is null then 'Bỏ ngày bắt buộc xác thực hai lớp'
         else 'Đặt ngày bắt buộc xác thực hai lớp: ' || to_char(p_han, 'DD/MM/YYYY') end);
  return true;
end;
$$;
revoke all on function public.admin_dat_han_hai_lop(text, text, date) from public, anon;
grant execute on function public.admin_dat_han_hai_lop(text, text, date) to authenticated;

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
    'han_hai_lop', (select han_hai_lop from cau_hinh_bao_mat),
    'ra_soat_cuoi', (select max(luc) from nhat_ky_he_thong where doi_tuong = 'RaSoatQuyen'),
    'ds', coalesce((select json_agg(json_build_object(
        'username', m.username, 'dang_nhap_cuoi', x.last_sign_in_at, 'doi_luc', m.updated_at, 'phai_doi', m.phai_doi,
        'dat_chuan', m.dat_chuan, 'khoa_den', case when m.khoa_den > now() then m.khoa_den end,
        'hai_lop', exists (select 1 from auth.mfa_factors f where f.user_id = x.id and f.status = 'verified')))
      from mat_khau m left join auth.users x on x.email = public.email_dang_nhap(m.username)), '[]'::json));
end;
$$;

commit;

-- Kiểm tra (cột ket_qua phải là DAT ở mọi dòng)
select 'Đã đặt ngày bắt buộc đổi mật khẩu và bật hai lớp' as noi_dung,
       case when han_mat_khau is not null and han_hai_lop is not null then 'DAT' else 'XEM LAI' end as ket_qua,
       'mật khẩu: ' || coalesce(to_char(han_mat_khau, 'DD/MM/YYYY'), '-') || ', hai lớp: ' || coalesce(to_char(han_hai_lop, 'DD/MM/YYYY'), '-') as chi_tiet
  from public.cau_hinh_bao_mat
union all
select 'Người chưa đăng nhập không gọi được hàm mới',
       case when has_function_privilege('anon', 'public.phai_bat_hai_lop()', 'execute')
              or has_function_privilege('anon', 'public.admin_dat_han_hai_lop(text, text, date)', 'execute')
              or has_function_privilege('anon', 'public.trang_thai_phien()', 'execute')
              or has_function_privilege('anon', 'public.an_toan_tai_khoan()', 'execute') then 'XEM LAI' else 'DAT' end, null
union all
select 'Tài khoản đã xong cả hai việc', 'DAT',
       count(*) filter (where m.dat_chuan and not m.phai_doi and exists (
         select 1 from auth.mfa_factors f join auth.users x on x.id = f.user_id
          where x.email = public.email_dang_nhap(m.username) and f.status = 'verified')) || '/' || count(*) || ' tài khoản'
  from public.mat_khau m;

-- ------------------------------------------------------------
-- KHẨN CẤP, bỏ bắt buộc hai lớp:       update public.cau_hinh_bao_mat set han_hai_lop = null;
-- KHẨN CẤP, bỏ bắt buộc đổi mật khẩu:  update public.cau_hinh_bao_mat set han_mat_khau = null;
-- ------------------------------------------------------------
