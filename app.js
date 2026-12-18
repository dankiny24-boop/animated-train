import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://xyyhjdgyjsianlidquyz.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_MpHN5GBYyvkP5P1oTfjVZg_6OP1xHer';
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
const status = $('status');
const setStatus = (message) => { status.textContent = message; };

async function showSession(session) {
  $('auth-panel').hidden = !!session;
  $('member-panel').hidden = !session;
  if (session) $('member-email').textContent = `Connecté : ${session.user.email}`;
}

$('signup').addEventListener('click', async () => {
  const email = $('email').value.trim();
  const password = $('password').value;
  const fullName = $('full-name').value.trim();
  if (!email || password.length < 6) return setStatus('Entre un e-mail valide et un mot de passe de 6 caractères minimum.');
  $('signup').disabled = true;
  setStatus('Création du compte en cours…');
  const { data, error } = await supabase.auth.signUp({
    email, password, options: { data: { full_name: fullName } }
  });
  $('signup').disabled = false;
  if (error) return setStatus(error.message);
  if (data.session) {
    await supabase.from('profiles').upsert({ id: data.user.id, full_name: fullName, email });
    await showSession(data.session);
    setStatus('Compte créé. Bienvenue chez DDK Business !');
  } else {
    setStatus('Compte créé. Vérifie ta boîte e-mail pour confirmer ton adresse avant de te connecter.');
  }
});

$('login').addEventListener('click', async () => {
  const email = $('email').value.trim();
  const password = $('password').value;
  if (!email || !password) return setStatus('Entre ton e-mail et ton mot de passe.');
  $('login').disabled = true;
  setStatus('Connexion en cours…');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  $('login').disabled = false;
  if (error) return setStatus(error.message);
  await showSession(data.session);
  setStatus('Connexion réussie. Bienvenue !');
});

$('logout').addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut();
  if (error) return setStatus(error.message);
  await showSession(null);
  setStatus('Tu es déconnecté.');
});

supabase.auth.onAuthStateChange((_event, session) => { showSession(session); });
const { data: { session } } = await supabase.auth.getSession();
await showSession(session);
$('year').textContent = new Date().getFullYear();
