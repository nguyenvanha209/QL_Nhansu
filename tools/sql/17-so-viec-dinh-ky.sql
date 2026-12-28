-- ============================================================
--  SỔ VIỆC BẢO MẬT ĐỊNH KỲ (sao lưu, bản vá, thử khôi phục, rà nhật ký, tập huấn...)
--  CHẠY SAU: 16. Chạy trước hay sau khi đưa bản phần mềm mới lên mạng đều được.
--  Chạy trong: Supabase → SQL Editor → New query → dán toàn bộ → Run. An toàn để chạy lại.
--
--  - Thêm hàm cho quản trị viên xem lần làm gần nhất của từng việc.
--  - Chỉ quản trị viên ghi nhận được việc định kỳ và kỳ rà soát quyền (trước đây tài khoản khác có thể gửi dòng nhật ký giả).
-- ============================================================

begin;

do $$
begin
  if to_regprocedure('public.phai_bat_hai_lop()') is null then
    raise exception 'Chưa chạy tệp 16 - dừng, chưa thay đổi gì';
  end if;
end $$;

-- Như 15, thêm điều kiện cho hai loại dòng dùng làm bằng chứng
create or replace function public.ghi_nhat_ky(p_dong jsonb)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare v_u jsonb; v_so int; v_qt boolean := false;
begin
  if jsonb_typeof(p_dong) is distinct from 'array' or jsonb_array_length(p_dong) > 500 then
    raise exception 'Dữ liệu nhật ký không hợp lệ';
  end if;
  select u into v_u from app_state a, jsonb_array_elements(a.value -> 'state' -> 'users') u
   where a.key = 'ql-users' and public.email_dang_nhap(u ->> 'username') = coalesce(auth.jwt() ->> 'email', '') limit 1;
  if v_u is null then
    raise exception 'Tài khoản không có trong danh sách';
  end if;
  if exists (select 1 from jsonb_array_elements(p_dong) d where d ->> 'entity' in ('RaSoatQuyen', 'ViecDinhKy')) then
    v_qt := public.la_quan_tri();
  end if;
  insert into nhat_ky_he_thong (id, tai_khoan, user_id, ho_ten, hanh_dong, doi_tuong, ban_ghi, mo_ta, don_vi, chi_tiet, thiet_bi, dia_chi)
  select left(d ->> 'id', 64), v_u ->> 'username', v_u ->> 'id', v_u ->> 'fullName',
         left(coalesce(d ->> 'action', '?'), 30), left(coalesce(d ->> 'entity', ''), 60), left(d ->> 'entityId', 200),
         left(coalesce(d ->> 'moTa', ''), 4000), left(d ->> 'donViId', 64),
         case when length((d -> 'chiTiet')::text) <= 60000 then d -> 'chiTiet' end,
         left(d ->> 'thietBi', 100), public.dia_chi_goi()
    from jsonb_array_elements(p_dong) d
   where coalesce(d ->> 'id', '') <> ''
     and (v_qt or coalesce(d ->> 'entity', '') not in ('RaSoatQuyen', 'ViecDinhKy'))
  on conflict (id) do nothing;
  get diagnostics v_so = row_count;
  return v_so;
end;
$$;

create or replace function public.viec_dinh_ky()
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
  return coalesce((select json_agg(json_build_object('ma', x.ban_ghi, 'luc', x.luc, 'nguoi', x.ho_ten, 'ghi_chu', x.mo_ta))
    from (select distinct on (ban_ghi) ban_ghi, luc, ho_ten, mo_ta from nhat_ky_he_thong
           where doi_tuong = 'ViecDinhKy' and ban_ghi is not null order by ban_ghi, luc desc) x), '[]'::json);
end;
$$;
revoke all on function public.viec_dinh_ky() from public, anon;
grant execute on function public.viec_dinh_ky() to authenticated;

commit;

-- Kiểm tra (cột ket_qua phải là DAT)
select 'Người chưa đăng nhập không gọi được sổ việc định kỳ, nhật ký' as noi_dung,
       case when has_function_privilege('anon', 'public.viec_dinh_ky()', 'execute')
              or has_function_privilege('anon', 'public.ghi_nhat_ky(jsonb)', 'execute') then 'XEM LAI' else 'DAT' end as ket_qua;
