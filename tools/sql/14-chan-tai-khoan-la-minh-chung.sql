-- ============================================================
--  CHẶN TÀI KHOẢN NGOÀI DANH SÁCH VÀ CHẶN XEM CHÉO TỆP MINH CHỨNG
--  CHỈ CHẠY SAU KHI: đã chạy 08, 09, 11, 12, 13. Không cần chờ bản phần mềm mới.
--  Chạy trong: Supabase → SQL Editor → New query → dán toàn bộ → Run. An toàn để chạy lại.
--  Có điểm nào không khớp thì cả tệp tự hủy, máy chủ giữ nguyên như trước khi chạy.
--
--  Sau khi chạy:
--   - Kho dùng chung (danh mục, danh sách tài khoản, thông báo kết quả, chuyển công tác, nhật ký, rà soát):
--     chỉ tài khoản đang hoạt động trong danh sách tài khoản mới đọc, ghi được. Tài khoản bị khóa trong
--     trang Tài khoản cũng bị chặn ngay tại máy chủ.
--   - Tệp minh chứng: tài khoản đơn vị chỉ mở được tệp gắn trong phiếu của đơn vị mình (và đơn vị theo dõi thêm);
--     tài khoản cấp phường được giao khối chỉ mở được tệp của khối đó; cấp phường không giao khối, quản trị: tất cả.
--     Người tải tệp lên luôn mở lại được tệp của mình. Bản ký số của thông báo kết quả: mọi tài khoản hợp lệ xem được.
--   - Hồ sơ, lương, phiếu, truy lĩnh, đăng ký LĐTL: quy tắc theo đơn vị, theo khối giữ nguyên như 13.
-- ============================================================

begin;

-- 0. Kiểm tra trước: đủ hàm của các bước trước và còn ít nhất một quản trị viên vào được
do $$
declare v_qt int;
begin
  if to_regprocedure('public.la_quan_tri()') is null
     or to_regprocedure('public.vai_tro_phien()') is null
     or to_regprocedure('public.khoi_phu_trach_phien()') is null
     or to_regprocedure('public.don_vi_them_phien()') is null then
    raise exception 'Chưa chạy đủ các tệp 08, 09, 11, 13 - dừng, chưa thay đổi gì';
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

-- 1. Phiên hiện tại có phải tài khoản đang hoạt động trong danh sách không
create or replace function public.la_tai_khoan_hop_le()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.la_quan_tri() or exists (select 1 from public.vai_tro_phien() p where p.vai_tro is not null)
$$;
revoke all on function public.la_tai_khoan_hop_le() from public, anon;
grant execute on function public.la_tai_khoan_hop_le() to authenticated;

-- 2. Quyền đọc / ghi ô dữ liệu: như 13, chỉ khác kho dùng chung cũng đòi tài khoản hợp lệ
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
  if v_ten not in ('ql-vien-chuc', 'ql-luong', 'ql-de-xuat', 'ql-truy-linh', 'ql-dang-ky-ldtl') then
    return public.la_tai_khoan_hop_le();   -- trước đây trả về true cho mọi phiên đã đăng nhập
  end if;
  if public.la_quan_tri() then
    return true;
  end if;
  select vai_tro, don_vi_id into v_role, v_dv from public.vai_tro_phien();
  if v_role is null then
    return false;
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
revoke all on function public.duoc_truy_cap_kho(text) from public, anon;
grant execute on function public.duoc_truy_cap_kho(text) to authenticated;

-- 3. Phiên hiện tại có được mở tệp minh chứng này không
--    Tệp không ghi đơn vị (tên là mã băm nội dung), nên xét theo phiếu, thông báo đang gắn tệp đó.
create or replace function public.duoc_xem_minh_chung(p_ten text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_role text;
  v_khoi text[];
  v_tim  text;
begin
  if public.la_quan_tri() then
    return true;
  end if;
  select vai_tro into v_role from public.vai_tro_phien();
  if v_role is null then
    return false;
  end if;
  if v_role not in ('HIEU_TRUONG', 'CB_TRUONG') then
    v_khoi := public.khoi_phu_trach_phien();
    if v_khoi is null or cardinality(v_khoi) = 0 then
      return true;
    end if;
  end if;
  if p_ten is null or p_ten !~ '^[0-9a-f]{64}\.(pdf|jpg|png)$' then
    return false;
  end if;
  v_tim := '"path": "' || p_ten || '"';
  return exists (
    select 1 from app_state a
     where (a.key = 'ql-thong-bao' or a.key like 'ql-de-xuat::%')
       and public.duoc_truy_cap_kho(a.key)
       and strpos(a.value::text, v_tim) > 0
  );
end;
$$;
revoke all on function public.duoc_xem_minh_chung(text) from public, anon;
grant execute on function public.duoc_xem_minh_chung(text) to authenticated;

-- 4. Quy tắc của kho tệp minh chứng (không có quy tắc sửa, xóa: phần mềm không sửa, xóa tệp)
drop policy if exists "minh-chung: doc" on storage.objects;
create policy "minh-chung: doc"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'minh-chung'
    and (
      (owner_id = (select auth.uid())::text and public.la_tai_khoan_hop_le())
      or public.duoc_xem_minh_chung(name)
    )
  );

drop policy if exists "minh-chung: tai len" on storage.objects;
create policy "minh-chung: tai len"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'minh-chung' and public.la_tai_khoan_hop_le());

commit;

-- 5. Kiểm tra (một bảng duy nhất, cột ket_qua phải là DAT ở mọi dòng)
with tk as (
  select public.email_dang_nhap(u ->> 'username') as email, u ->> 'username' as username
    from public.app_state a, jsonb_array_elements(a.value -> 'state' -> 'users') u
   where a.key = 'ql-users' and coalesce((u ->> 'active')::boolean, true)
), la as (
  select x.email from auth.users x
   where (x.banned_until is null or x.banned_until < now())
     and not exists (select 1 from tk where tk.email = x.email)
), qt_ds as (
  select policyname from pg_policies where schemaname = 'public' and tablename = 'app_state'
), qt_mc as (
  select policyname from pg_policies
   where schemaname = 'storage' and tablename = 'objects'
     and policyname not in ('minh-chung: doc', 'minh-chung: tai len')
)
select 'Quy tắc bảng dữ liệu: đúng 4 quy tắc "theo don vi"' as noi_dung,
       case when (select count(*) from qt_ds) = 4
             and not exists (select 1 from qt_ds where policyname not like 'app_state: % theo don vi') then 'DAT' else 'XEM LAI' end as ket_qua,
       (select string_agg(policyname, '; ') from qt_ds) as chi_tiet
union all
select 'Kho tệp: không còn quy tắc nào khác (quy tắc lạ có thể mở rộng quyền)',
       case when exists (select 1 from qt_mc) then 'XEM LAI' else 'DAT' end,
       (select string_agg(policyname, '; ') from qt_mc)
union all
select 'Kho tệp minh chứng không công khai',
       case when (select not public from storage.buckets where id = 'minh-chung') then 'DAT' else 'XEM LAI' end, null
union all
select 'Tài khoản đăng nhập được nhưng không có trong danh sách (nay đã bị chặn dữ liệu)',
       case when exists (select 1 from la) then 'XEM LAI' else 'DAT' end,
       (select string_agg(email, '; ') from la)
union all
select 'Tài khoản trong danh sách chưa có đăng nhập máy chủ',
       case when exists (select 1 from tk where not exists (select 1 from auth.users x where x.email = tk.email)) then 'XEM LAI' else 'DAT' end,
       (select string_agg(username, '; ') from tk where not exists (select 1 from auth.users x where x.email = tk.email));

-- ------------------------------------------------------------
-- QUAY LẠI NHƯ TRƯỚC (chỉ khi khẩn cấp): chạy lại tệp 13, rồi chạy phần tạo 2 quy tắc "minh-chung" ở cuối tệp 05.
-- ------------------------------------------------------------
