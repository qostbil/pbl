// Supabase жобасының мекенжайы мен publishable (anon) кілті. Бұл кілттің ашық тұруы қалыпты: кім нені көретінін базадағы RLS шешеді.
// Құпия (service role) кілт мұнда ешқашан жазылмайды. Екеуі де бос болса, сайт демо режимде жұмыс істейді.
window.PBL_CONFIG = {
  supabaseUrl: '',
  supabaseKey: '',
  // Оқушы логинмен кіреді: «aruzhan» → aruzhan@pbl.local. supabase/functions/pbl-create-student ішіндегі PBL_LOGIN_DOMAIN-мен бірдей болсын.
  loginDomain: 'pbl.local',
};
