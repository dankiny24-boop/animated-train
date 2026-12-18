import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://xyyhjdgyjsianlidquyz.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_MpHN5GBYyvkP5P1oTfjVZg_6OP1xHer';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
const status = $('status');

const setStatus = (message) => {
  if (status) status.textContent = message;
};

// SUIVI DE PROGRESSION DES FORMATIONS

let activeUserId = null;

function progressStorageKey() {
  return activeUserId
    ? `ddk-course-progress-${activeUserId}`
    : 'ddk-course-progress-guest';
}

function updateProgress() {
  const checkboxes = document.querySelectorAll('.lesson-check');
  const total = checkboxes.length;

  if (!total) return;

  const completed = [...checkboxes].filter(box => box.checked).length;
  const percentage = Math.round((completed / total) * 100);

  const progressText = $('progress-text');
  const progressBar = $('course-progress');

  if (progressText) {
    progressText.textContent = `${percentage}%`;
  }

  if (progressBar) {
    progressBar.value = percentage;
  }
}

function loadProgress() {
  const checkboxes = document.querySelectorAll('.lesson-check');

  let savedProgress = [];

  try {
    savedProgress = JSON.parse(
      localStorage.getItem(progressStorageKey()) || '[]'
    );
  } catch (error) {
    savedProgress = [];
  }

  checkboxes.forEach((checkbox, index) => {
    checkbox.checked = savedProgress.includes(index);

    checkbox.addEventListener('change', () => {
      const completed = [...checkboxes]
        .map((box, i) => box.checked ? i : null)
        .filter(i => i !== null);

      localStorage.setItem(
        progressStorageKey(),
        JSON.stringify(completed)
      );

      updateProgress();
    });
  });

  updateProgress();
}

// CONNEXION ET ESPACE MEMBRE

async function showSession(session) {
  $('auth-panel').hidden = !!session;
  $('member-panel').hidden = !session;

  activeUserId = session ? session.user.id : null;
  loadProgress();

  if (session) {
    $('member-email').textContent = `Connecté : ${session.user.email}`;

    const { error } = await supabase.from('profiles').upsert({
      id: session.user.id,
      full_name: session.user.user_metadata?.full_name || '',
      email: session.user.email
    });

    if (error) {
      console.error('Erreur profil :', error.message);
    }
  }
}

// MOT DE PASSE OUBLIÉ

const forgotButton = document.createElement('button');
forgotButton.textContent = 'Mot de passe oublié ?';
forgotButton.type = 'button';
forgotButton.style.marginTop = '12px';

$('login').insertAdjacentElement('afterend', forgotButton);

forgotButton.addEventListener('click', async () => {
  const email = $('email').value.trim();

  if (!email) {
    return setStatus('Entre ton adresse e-mail avant de continuer.');
  }

  setStatus('Envoi du lien de récupération…');

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: 'https://dankiny24-boop.github.io/animated-train/'
  });

  if (error) return setStatus(error.message);

  setStatus('Lien envoyé ! Vérifie ta boîte e-mail.');
});

// CRÉATION DE COMPTE

$('signup').addEventListener('click', async () => {
  const email = $('email').value.trim();
  const password = $('password').value;
  const fullName = $('full-name').value.trim();

  if (!email || password.length < 6) {
    return setStatus('Entre un e-mail valide et un mot de passe de 6 caractères minimum.');
  }

  $('signup').disabled = true;
  setStatus('Création du compte en cours…');

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } }
  });

  $('signup').disabled = false;

  if (error) return setStatus(error.message);

  if (data.session) {
    await showSession(data.session);
    setStatus('Compte créé. Bienvenue chez DDK Business !');
  } else {
    setStatus('Compte créé. Vérifie ta boîte e-mail pour confirmer ton adresse.');
  }
});

// CONNEXION

$('login').addEventListener('click', async () => {
  const email = $('email').value.trim();
  const password = $('password').value;

  if (!email || !password) {
    return setStatus('Entre ton e-mail et ton mot de passe.');
  }

  $('login').disabled = true;
  setStatus('Connexion en cours…');

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  $('login').disabled = false;

  if (error) return setStatus(error.message);

  await showSession(data.session);
  setStatus('Connexion réussie. Bienvenue !');
});

// DÉCONNEXION

$('logout').addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut();

  if (error) return setStatus(error.message);

  await showSession(null);
  setStatus('Tu es déconnecté.');
});

// RÉCUPÉRATION DU MOT DE PASSE

supabase.auth.onAuthStateChange(async (event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    const newPassword = prompt('Entre ton nouveau mot de passe (6 caractères minimum) :');

    if (newPassword && newPassword.length >= 6) {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) {
        setStatus(error.message);
      } else {
        setStatus('Mot de passe modifié avec succès !');
      }
    } else {
      setStatus('Mot de passe trop court ou annulation.');
    }
  }

  await showSession(session);
});

// INITIALISATION

const { data: { session } } = await supabase.auth.getSession();
await showSession(session);

$('year').textContent = new Date().getFullYear();
    
