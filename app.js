import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://xyyhjdgyjsianlidquyz.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_MpHN5GBYyvkP5P1oTfjVZg_6OP1xHer';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
const status = $('status');

const setStatus = (message) => {
  if (status) status.textContent = message;
};

// VÉRIFICATION HTML
const requiredElements = [
  'auth-panel', 'member-panel', 'email', 'password',
  'signup', 'login', 'logout', 'member-email', 'year'
];

const missingElements = requiredElements.filter(id => !$(id));

if (missingElements.length) {
  console.error('Éléments HTML manquants :', missingElements);
  setStatus('Erreur : certains éléments de la page sont introuvables.');
}

// RÉINITIALISATION DU MOT DE PASSE
let recoveryMode =
  window.location.hash.includes('type=recovery') ||
  new URLSearchParams(window.location.search).has('code');

const recoveryPanel = document.createElement('div');
recoveryPanel.id = 'recovery-panel';
recoveryPanel.hidden = true;

recoveryPanel.innerHTML = `
  <p class="eyebrow">SÉCURITÉ DU COMPTE</p>
  <h2>Créer un nouveau mot de passe</h2>
  <p>Choisis un nouveau mot de passe pour ton compte DDK Business.</p>

  <label>Nouveau mot de passe
    <input id="new-password" type="password" minlength="6"
      autocomplete="new-password" placeholder="Au moins 6 caractères">
  </label>

  <label>Confirmer le nouveau mot de passe
    <input id="confirm-password" type="password" minlength="6"
      autocomplete="new-password" placeholder="Confirme ton mot de passe">
  </label>

  <button id="save-new-password" type="button">
    Enregistrer mon nouveau mot de passe
  </button>

  <p id="recovery-status" role="status" aria-live="polite"></p>
`;

$('auth-panel').insertAdjacentElement('afterend', recoveryPanel);

function showRecoveryPanel() {
  recoveryMode = true;
  $('auth-panel').hidden = true;
  $('member-panel').hidden = true;
  recoveryPanel.hidden = false;
}

if (recoveryMode) showRecoveryPanel();

// SUIVI DES FORMATIONS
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

  localStorage.setItem(
    progressStorageKey(),
    JSON.stringify(completedLessons)
  );

  updateProgress();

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
    console.error('Erreur de sauvegarde :', error.message);
    setStatus('Sauvegarde locale effectuée. Synchronisation à réessayer.');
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
      setStatus('Synchronisation impossible. Sauvegarde locale utilisée.');
    } else if (data) {
      savedProgress = data.completed_lessons || [];
    } else if (savedProgress.length > 0) {
      applyProgress(savedProgress);
      await saveProgress();
    }
  }

  applyProgress(savedProgress);
  localStorage.setItem(key, JSON.stringify(savedProgress));
}

document.querySelectorAll('.lesson-check').forEach((checkbox) => {
  checkbox.addEventListener('change', () => {
    void saveProgress();
  });
});

// ABONNEMENT ET ESSAI GRATUIT
async function loadSubscription(userId) {
  let panel = $('subscription-info');

  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'subscription-info';
    panel.style.margin = '20px 0';
    panel.style.padding = '18px';
    panel.style.border = '1px solid #b89545';
    panel.style.borderRadius = '12px';

    $('member-email').insertAdjacentElement('afterend', panel);
  }

  panel.textContent = 'Chargement de ton abonnement...';

  const { data, error } = await supabase
    .from('subscriptions')
    .select('plan, status, trial_started_at, trial_ends_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('Erreur abonnement :', error.message);
    panel.textContent = 'Impossible de charger ton abonnement.';
    return;
  }

  if (!data) {
    panel.textContent = 'Aucun abonnement trouvé pour ce compte.';
    return;
  }

  const planNames = {
    starter: 'STARTER',
    business: 'BUSINESS',
    vip: 'VIP'
  };

  const endDate = new Date(data.trial_ends_at);
  const remaining = endDate.getTime() - Date.now();

  if (data.status === 'trialing' && remaining > 0) {
    const hours = Math.floor(remaining / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);

    panel.innerHTML = `
      <h3>Ton essai gratuit est actif</h3>
      <p>Forfait : ${planNames[data.plan] || data.plan}</p>
      <p>Temps restant : ${hours} h ${minutes} min</p>
      <p>Fin de l'essai : ${endDate.toLocaleString('fr-FR')}</p>
      <p>Aucun paiement automatique ne sera effectué.</p>
    `;
  } else if (data.status === 'trialing' && remaining <= 0) {
    panel.innerHTML = `
      <h3>Ton essai gratuit est terminé</h3>
      <p>Ton essai de 48 heures est arrivé à expiration.</p>
      <p>Choisis un abonnement pour continuer.</p>
    `;
  } else if (data.status === 'active') {
    panel.innerHTML = `
      <h3>Ton abonnement est actif</h3>
      <p>Forfait : ${planNames[data.plan] || data.plan}</p>
    `;
  } else {
    panel.innerHTML = `
      <h3>Statut de ton abonnement</h3>
      <p>Forfait : ${planNames[data.plan] || data.plan}</p>
      <p>Statut : ${data.status}</p>
    `;
  }
}

// ESPACE MEMBRE
async function showSession(session) {
  if (recoveryMode) return;

  $('auth-panel').hidden = !!session;
  $('member-panel').hidden = !session;

  activeUserId = session ? session.user.id : null;

  await loadProgress();

  if (session) {
    const fullName =
      session.user.user_metadata?.full_name?.trim() || '';

    $('member-email').textContent = fullName
      ? `Bienvenue, ${fullName} !`
      : `Connecté : ${session.user.email}`;

    await loadSubscription(session.user.id);

    const { error } = await supabase.from('profiles').upsert({
      id: session.user.id,
      full_name: fullName,
      email: session.user.email
    });

    if (error) {
      console.error('Erreur profil :', error.message);
    }
  }
}

// ENREGISTRER LE NOUVEAU MOT DE PASSE
$('save-new-password').addEventListener('click', async () => {
  const newPassword = $('new-password').value;
  const confirmPassword = $('confirm-password').value;
  const recoveryStatus = $('recovery-status');
  const button = $('save-new-password');

  if (newPassword.length < 6) {
    recoveryStatus.textContent =
      'Le mot de passe doit contenir au moins 6 caractères.';
    return;
  }

  if (newPassword !== confirmPassword) {
    recoveryStatus.textContent =
      'Les deux mots de passe ne correspondent pas.';
    return;
  }

  button.disabled = true;
  recoveryStatus.textContent = 'Modification du mot de passe en cours…';

  const { data, error } = await supabase.auth.updateUser({
    password: newPassword
  });

  button.disabled = false;

  if (error) {
    recoveryStatus.textContent =
      'Erreur : ' + error.message +
      '. Le lien est peut-être expiré. Demande un nouveau lien.';
    return;
  }

  recoveryStatus.textContent = 'Mot de passe modifié avec succès !';

  recoveryMode = false;
  recoveryPanel.hidden = true;

  await showSession(data.session);

  setStatus('Ton nouveau mot de passe est enregistré. Bienvenue !');
});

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
    return setStatus(
      'Entre un e-mail valide et un mot de passe de 6 caractères minimum.'
    );
  }

  $('signup').disabled = true;
  setStatus('Création du compte en cours…');

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } }
    });

    if (error) return setStatus(error.message);

    if (data.session) {
      await showSession(data.session);
      setStatus('Compte créé. Bienvenue chez DDK Business !');
    } else {
      setStatus(
        'Compte créé. Vérifie ta boîte e-mail pour confirmer ton adresse.'
      );
    }
  } catch (error) {
    console.error(error);
    setStatus('Une erreur technique est survenue.');
  } finally {
    $('signup').disabled = false;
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

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      setStatus(error.message);
      return;
    }

    await showSession(data.session);
    setStatus('Connexion réussie. Bienvenue !');
  } catch (error) {
    console.error('Erreur de connexion :', error);
    setStatus('Une erreur technique est survenue. Réessaie.');
  } finally {
    $('login').disabled = false;
  }
});

// DÉCONNEXION
$('logout').addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut();

  if (error) return setStatus(error.message);

  await showSession(null);
  setStatus('Tu es déconnecté.');
});

// DÉTECTION DE LA RÉINITIALISATION
supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    showRecoveryPanel();
    return;
  }

  if (event === 'INITIAL_SESSION' && recoveryMode) {
    showRecoveryPanel();
    return;
  }

  if (!recoveryMode && event !== 'INITIAL_SESSION') {
    queueMicrotask(() => {
      void showSession(session);
    });
  }
});

// INITIALISATION
const { data: { session } } = await supabase.auth.getSession();

if (!recoveryMode) {
  await showSession(session);
}

$('year').textContent = new Date().getFullYear();
