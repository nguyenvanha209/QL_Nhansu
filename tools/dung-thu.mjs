// Dựng thử hệ thống từ gói sao lưu trên một cơ sở dữ liệu tạm trong bộ nhớ máy này: không kết nối mạng, không ghi dữ liệu
// ra đĩa, tắt lệnh là mất. Chạy đúng các tệp tools/sql như trên máy chủ rồi kiểm dữ liệu và quyền xem.
// Gọi qua:  node tools/sao-luu-ma-hoa.mjs dung-thu <tệp.qlns>
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const SQL = path.join(path.dirname(fileURLToPath(import.meta.url)), 'sql')
// Bỏ 03 (cập nhật tức thì), 07 (hẹn giờ sao lưu), 10 (đổi tên đăng nhập đã làm xong): không liên quan tới dữ liệu
const NEN = ['01', '02', '04', '05']
const QUY_TAC = ['06', '08', '09', '11', '12', '13', '14', '15', '16', '17']
const RIENG = ['ql-vien-chuc', 'ql-luong', 'ql-de-xuat', 'ql-truy-linh', 'ql-dang-ky-ldtl']

// Phần Supabase có sẵn mà các tệp SQL dựa vào
const KHUNG = `create role anon; create role authenticated; create role service_role;
create schema auth; create schema storage; create schema extensions;
grant usage on schema auth, storage, public to anon, authenticated;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt()->>'role' $$;
create table auth.users(instance_id uuid,id uuid primary key,aud text,role text,email text unique,encrypted_password text,email_confirmed_at timestamptz,raw_app_meta_data jsonb,raw_user_meta_data jsonb,created_at timestamptz,updated_at timestamptz,last_sign_in_at timestamptz,confirmation_token text,recovery_token text,email_change_token_new text,email_change text,email_change_token_current text,phone_change text,phone_change_token text,reauthentication_token text,banned_until timestamptz);
create table auth.identities(id uuid,user_id uuid,provider_id text,provider text,identity_data jsonb,last_sign_in_at timestamptz,created_at timestamptz,updated_at timestamptz);
create type auth.factor_status as enum('unverified','verified');
create table auth.mfa_factors(id uuid default gen_random_uuid(),user_id uuid,status auth.factor_status);
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,owner uuid,owner_id text,unique(bucket_id,name));
alter table storage.objects enable row level security; grant select,insert,update,delete on storage.objects to anon,authenticated;
create table public.app_state(key text primary key,value jsonb,updated_at timestamptz default now()); alter table app_state enable row level security;`

const onDinh = (v) => (Array.isArray(v) ? `[${v.map(onDinh)}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${onDinh(v[k])}`)}}` : JSON.stringify(v))

/** Trả về { dong: [{ ten, dat, chiTiet }], giay }; không có tên người trong kết quả */
export async function dungThu(goi) {
  const { PGlite } = await import('@electric-sql/pglite')
  const { pgcrypto } = await import('@electric-sql/pglite/contrib/pgcrypto')
  const batDau = Date.now()
  const db = await PGlite.create({ extensions: { pgcrypto } })
  const dong = []
  const them = (ten, dat, chiTiet) => dong.push({ ten, dat, chiTiet })
  try {
    const tep = fs.readdirSync(SQL)
    const chay = async (so) => {
      const f = tep.find((x) => x.startsWith(`${so}-`))
      if (!f) throw new Error(`Thiếu tệp tools/sql/${so}`)
      try { return await db.exec(fs.readFileSync(path.join(SQL, f), 'utf8')) } catch (e) { throw new Error(`Tệp ${f}: ${e.message}`) }
    }
    await db.exec(KHUNG)
    for (const n of NEN) await chay(n)
    for (const r of goi.app_state) await db.query('insert into app_state(key,value,updated_at) values($1,$2,$3)', [r.key, JSON.stringify(r.value), r.updated_at])
    for (const t of goi.tep) await db.query(`insert into storage.objects(bucket_id,name) values('minh-chung',$1)`, [t.path])

    // Mật khẩu không nằm trong bản sao lưu: cấp mật khẩu ngẫu nhiên, như quản trị viên cấp lại khi khôi phục thật
    const users = goi.app_state.find((r) => r.key === 'ql-users').value.state.users
    for (const u of users) {
      await db.query(`insert into mat_khau(username,pass_hash,la_admin) values($1,crypt($2,gen_salt('bf',4)),$3)`, [u.username, crypto.randomBytes(16).toString('hex'), u.role === 'ADMIN'])
    }
    let bang = []
    for (const n of QUY_TAC) {
      const kq = await chay(n)
      if (n >= '15') bang = bang.concat(kq.at(-1).rows.filter((r) => r.ket_qua && r.ket_qua !== 'DAT').map((r) => r.noi_dung))
    }
    them('Chạy lại toàn bộ quy tắc bảo mật trên cơ sở dữ liệu mới', bang.length === 0, bang.join('; ') || `${NEN.length + QUY_TAC.length} tệp`)

    if (goi.nhat_ky.length) {
      await db.exec('truncate nhat_ky_he_thong')
      for (let i = 0; i < goi.nhat_ky.length; i += 500) {
        await db.query('insert into nhat_ky_he_thong select * from jsonb_populate_recordset(null::nhat_ky_he_thong, $1::jsonb)', [JSON.stringify(goi.nhat_ky.slice(i, i + 500))])
      }
    }
    const lay = async (q) => (await db.query(q)).rows
    const trong = new Map((await lay('select key,value from app_state')).map((r) => [r.key, onDinh(r.value)]))
    const lech = goi.app_state.filter((r) => trong.get(r.key) !== onDinh(r.value)).length
    them('Dữ liệu dựng lại giống hệt bản sao lưu', lech === 0 && trong.size === goi.app_state.length, `${trong.size}/${goi.app_state.length} ô, ${lech} ô lệch`)
    const soNk = Number((await lay('select count(*) n from nhat_ky_he_thong'))[0].n)
    them('Nhật ký đủ', !goi.nhat_ky.length || soNk === goi.nhat_ky.length, `${soNk} dòng`)
    const coTep = new Set(goi.tep.map((t) => t.path))
    const can = new Set(JSON.stringify(goi.app_state).match(/"path":"[^"]+"/g)?.map((x) => JSON.parse(x.slice(7))) ?? [])
    const thieu = [...can].filter((p) => !coTep.has(p)).length
    them('Phiếu, hồ sơ có đủ tệp minh chứng đi kèm', thieu === 0, `${can.size} tệp được dẫn, thiếu ${thieu}`)

    // Quyền xem: giả làm từng tài khoản đang hoạt động đã nhập mã hai lớp
    await db.exec(`update mat_khau set dat_chuan=true, phai_doi=false; insert into auth.mfa_factors(user_id,status) select id,'verified' from auth.users`)
    const phien = async (u, aal) => {
      const x = (await db.query('select id,email from auth.users where email=public.email_dang_nhap($1)', [u.username])).rows[0]
      await db.exec('begin')
      await db.query(`select set_config('request.jwt.claims',$1,true)`, [JSON.stringify({ email: x.email, sub: x.id, role: 'authenticated', aal })])
      await db.exec('set local role authenticated')
      try { return (await lay('select key from app_state')).map((r) => r.key) } finally { await db.exec('rollback') }
    }
    const dang = users.filter((u) => u.active !== false)
    let quanTri = 0, donVi = 0, xemLan = 0, chuaMa = 0
    for (const u of dang) {
      const k = await phien(u, 'aal2')
      if ((await phien(u, 'aal1')).length) chuaMa++
      if (u.role === 'ADMIN') { if (k.length === goi.app_state.length) quanTri++ }
      if (u.role === 'HIEU_TRUONG' || u.role === 'CB_TRUONG') {
        donVi++
        const duoc = new Set(['_goc', u.donViId, ...(u.donViThem ?? [])])
        if (!k.length || k.some((x) => { const [ten, manh] = x.split('::'); return RIENG.includes(ten) && !duoc.has(manh) })) xemLan++
      }
    }
    them('Quản trị viên xem được toàn bộ dữ liệu', quanTri > 0 && quanTri === dang.filter((u) => u.role === 'ADMIN').length, `${quanTri} tài khoản`)
    them('Tài khoản đơn vị chỉ xem được đơn vị mình', xemLan === 0, `${donVi} tài khoản, ${xemLan} sai`)
    them('Chưa nhập mã hai lớp thì không xem được gì', chuaMa === 0, `${dang.length} tài khoản, ${chuaMa} sai`)
    await db.exec('set role anon')
    let anon = true
    try { anon = (await lay('select key from app_state')).length > 0 } catch { anon = false }
    await db.exec('reset role')
    them('Người chưa đăng nhập không xem được gì', !anon, null)
  } finally {
    await db.close()
  }
  return { dong, giay: Math.round((Date.now() - batDau) / 100) / 10 }
}
