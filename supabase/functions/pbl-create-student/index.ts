// Мұғалім оқушыға логин мен құпиясөз жасайды: аккаунт, pbl_people жолы және командаға қосу.
// Құпия кілт (service role) тек осы серверде, браузерге шықпайды.
import { createClient } from 'npm:@supabase/supabase-js@2';

const DOMAIN = Deno.env.get('PBL_LOGIN_DOMAIN') ?? 'pbl.local'; // js/config.js ішіндегі loginDomain-мен бірдей болуы керек
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// Шатасатын әріптерсіз (0/O, 1/l), 10 таңба.
function password() {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => abc[n % abc.length]).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return reply('ok');
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return reply({ error: 'Кіру керек' }, 401);

  const { name, cls, team, login } = await req.json().catch(() => ({}));
  if (typeof name !== 'string' || !name.trim() || name.length > 80) return reply({ error: 'Аты-жөні керек' }, 400);
  if (typeof login !== 'string' || !/^[a-z0-9][a-z0-9._-]{2,30}$/.test(login)) return reply({ error: 'Логин: кіші латын әріптері, сан, нүкте не сызықша, 3–31 таңба' }, 400);
  const grade = Number(String(cls ?? '').match(/^\d{1,2}/)?.[0]);
  if (!(grade >= 1 && grade <= 12)) return reply({ error: 'Сынып 8B сияқты сыныптың санынан басталуы керек' }, 400);

  const { data: t } = await admin.from('pbl_teams').select('club_id').eq('id', team).maybeSingle();
  const { data: ok } = t ? await admin.from('pbl_club_teachers').select('teacher_id').eq('club_id', t.club_id).eq('teacher_id', user.id).maybeSingle() : { data: null };
  if (!ok) return reply({ error: 'Бұл команда сіздің үйірмеңізде емес' }, 403);

  const pw = password();
  const { data: created, error } = await admin.auth.admin.createUser({ email: `${login}@${DOMAIN}`, password: pw, email_confirm: true });
  if (error) return reply({ error: /already/i.test(error.message) ? 'Бұл логин бос емес' : error.message }, 400);
  const id = created.user.id;
  const p = await admin.from('pbl_people').insert({ id, role: 'student', name: name.trim(), cls: String(cls).trim().toUpperCase(), grade });
  const m = p.error ? p : await admin.from('pbl_team_members').insert({ team_id: team, student_id: id });
  if (m.error) { await admin.auth.admin.deleteUser(id); return reply({ error: m.error.message }, 500); }
  return reply({ id, login, password: pw });
});
