-- ============================================================
--  TÀI KHOẢN ĐƠN VỊ THEO DÕI THÊM ĐƠN VỊ KHÁC (VD Văn phòng theo dõi, trả lương Lãnh đạo HĐND, UBND)
--  CHỈ CHẠY SAU KHI: đã chạy 11, 12 và BẢN PHẦN MỀM MỚI (có ô "Theo dõi thêm đơn vị" ở trang Tài khoản) đã lên mạng.
--  Chạy trong: Supabase → SQL Editor → New query → dán toàn bộ → Run. An toàn để chạy lại.
--
--  Quản trị gán đơn vị theo dõi thêm (trường donViThem trong ql-users). Sau khi chạy: tài khoản đó đọc, ghi được hồ sơ,
--  lương, phiếu, truy lĩnh, đăng ký LĐTL của đơn vị được gán, ngoài đơn vị của mình. Tài khoản không gán: như cũ.
--  Chỉ quản trị viên đổi được trường này. Các trường học không thay đổi.
-- ============================================================

-- 1. Đơn vị theo dõi thêm là một phần của "quyền" tài khoản: người không phải quản trị không tự sửa được
create or replace function public.phan_quyen_tai_khoan(p_value jsonb)
returns jsonb
language sql
immutable
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', u -> 'id', 'username', u -> 'username', 'role', u -> 'role',
           'donViId', u -> 'donViId', 'active', u -> 'active', 'quyenRieng', u -> 'quyenRieng',
           'khoiPhuTrach', u -> 'khoiPhuTrach',
           'donViThem', u -> 'donViThem')
         order by u ->> 'id'), '[]'::jsonb)
    from jsonb_array_elements(coalesce(p_value -> 'state' -> 'users', '[]'::jsonb)) u
$$;

-- 2. Đơn vị theo dõi thêm của phiên hiện tại (mảng rỗng = không có)
create or replace function public.don_vi_them_phien()
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select array(select jsonb_array_elements_text(
             case when jsonb_typeof(u -> 'donViThem') = 'array' then u -> 'donViThem' else '[]'::jsonb end))
      from app_state a, jsonb_array_elements(a.value -> 'state' -> 'users') u
     where a.key = 'ql-users'
       and coalesce((u ->> 'active')::boolean, true)
       and u ->> 'role' in ('HIEU_TRUONG', 'CB_TRUONG')
       and public.email_dang_nhap(u ->> 'username') = coalesce(auth.jwt() ->> 'email', '')
     limit 1), '{}'::text[])
$$;
revoke all on function public.don_vi_them_phien() from public, anon;
grant execute on function public.don_vi_them_phien() to authenticated;

-- 3. Quyền đọc / ghi ô dữ liệu: thêm đơn vị theo dõi thêm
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
    return true;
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

-- Kiểm tra: tài khoản đang theo dõi thêm đơn vị khác
select u ->> 'username' as tai_khoan, u ->> 'fullName' as ho_ten, u -> 'donViThem' as don_vi_them
  from public.app_state a, jsonb_array_elements(a.value -> 'state' -> 'users') u
 where a.key = 'ql-users' and jsonb_typeof(u -> 'donViThem') = 'array';
