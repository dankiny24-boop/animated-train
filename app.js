import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://xyyhjdgyjsianlidquyz.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_MpHN5GBYyvkP5P1oTfjVZg_6OP1xHer';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
const status = $('status');

const setStatus = (message) => {
  if (status) status.textContent = message;
};

// PROGRESSION DES FORMATIONS

let activeUserId = null;
const COURSE_ID = 'first-business-small-capital';

function progressStorageKey() {
  return activeUserId
    ? `ddk-course-progress-${activeUserId}`
    : 'ddk-course-progress-guest';
}

function getCheckedLessons() {
  return [...document.querySelectorAll('.lesson-check')]
    .map((box, index) => box.checked ? index : null)
    .filter(index => index !== null);
}

function updateProgress() {
  const checkboxes = document.querySelectorAll('.lesson-check');
  const total = checkboxes.length;

  if (!total) return;

  const completed = getCheckedLessons().length;
  const percentage = Math.round((completed / total) * 100);

  if ($('progress-text')) {
    $('progress-text').textContent = `${percentage}%`;
  }

  if ($('course-progress')) {
    $('course-progress').value = percentage;
  }
}

function applyProgress(completedLessons) {
  const checkboxes = document.querySelectorAll('.lesson-check');

  checkboxes.forEach((checkbox, index) => {
    checkbox.checked = completedLessons.includes(index);
  });

  updateProgress();
}

async function saveProgress() {
  const completedLessons = getCheckedLessons();

  // Sauvegarde locale
  localStorage.setItem(
    progressStorageKey(),
    JSON.stringify(completedLessons)
  );

  updateProgress();

  // Sauvegarde Supabase si le membre est connecté
  if (!activeUserId) return;

  const { error } = await supabase
    .from('course_progress')
    .upsert({
      user_id: activeUserId,
      course_id: COURSE_ID,
      completed_lessons: completedLessons,
      updated_at: new Date().toISOString()
    }, {
      onConflict: 'user_id,course_id'
    });

  if (error) {
    console.error('Erreur de sauvegarde de progression :', error.message);
    setStatus('Progression gardée sur ce téléphone. Synchronisation à réessayer.');
  }
}

async function loadProgress() {
  const key = progressStorageKey();
  let savedProgress = [];

  try {
    savedProgress = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(savedProgress)) savedProgress = [];
  } catch (error) {
    savedProgress = [];
  }

  if (activeUserId) {
    const { data, error } = await supabase
      .from('course_progress')
      .select('completed_lessons')
      .eq('user_id', activeUserId)
      .eq('course_id', COURSE_ID)
      .maybeSingle();

    if (error) {
      console.error('Erreur de chargement :', error.message);
      setStatus('Impossible de synchroniser la progression. Sauvegarde locale utilisée.');
    } else if (data) {
      savedProgress = data.completed_lessons || [];
    } else if (savedProgress.length > 0) {
      // Transfert de la sauvegarde locale vers Supabase
      await saveProgress();
    }
  }

  applyProgress(savedProgress);
  localStorage.setItem(key, JSON.stringify(savedProgress));
}

// ÉCOUTE DES CASES À COCHER

document.querySelectorAll('.lesson-check').forEach((checkbox) => {
  checkbox.addEventListener('change', saveProgress);
});

// CONNEXION ET ESPACE MEMBRE

async function showSession(session) {
  $('auth-panel').hidden = !!session;
  $('member-panel').hidden = !session;

  activeUserId = session ? session.user.id : null;

  await loadProgress();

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

// RÉCUPÉRATION DU MOT DE PASSE ET CHANGEMENT DE SESSION

supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    queueMicrotask(async () => {
      const newPassword = prompt(
        'Entre ton nouveau mot de passe (6 caractères minimum) :'
      );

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
    });
  }

  if (event !== 'INITIAL_SESSION') {
    queueMicrotask(() => {
      void showSession(session);
    });
  }
});

// INITIALISATION

const { data: { session } } = await supabase.auth.getSession();
await showSession(session);

$('year').textContent = new Date().getFullYear();
