
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://xyyhjdgyjsianlidquyz.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_MpHN5GBYyvkP5P1oTfjVZg_6OP1xHer';

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = id => document.getElementById(id);

const setStatus = message => {
  if ($('status')) $('status').textContent = message;
};

let activeUserId = null;
let isAdmin = false;

let recoveryMode =
  window.location.hash.includes('type=recovery') ||
  new URLSearchParams(window.location.search).has('code');

const COURSE_ID = 'first-business-small-capital';
const ADMIN_EMAIL = 'ddkbusiness24@gmail.com';

// TITRE DE L'ESPACE

function updateSpaceTitle(admin) {
  const title = $('member-space-title');

  if (title) {
    title.textContent = admin
      ? 'ESPACE ADMINISTRATION'
      : 'ESPACE MEMBRE';
  }
}

updateSpaceTitle(false);

// RÉINITIALISATION DU MOT DE PASSE

const recoveryPanel = document.createElement('div');
recoveryPanel.id = 'recovery-panel';
recoveryPanel.hidden = true;

recoveryPanel.innerHTML = `
  <h2>Créer un nouveau mot de passe</h2>
  <label>Nouveau mot de passe
    <input id="new-password" type="password" minlength="6">
  </label>
  <label>Confirmer le nouveau mot de passe
    <input id="confirm-password" type="password" minlength="6">
  </label>
  <button id="save-new-password" type="button">
    Enregistrer mon nouveau mot de passe
  </button>
  <p id="recovery-status" role="status"></p>
`;

$('auth-panel').insertAdjacentElement('afterend', recoveryPanel);

function showRecoveryPanel() {
  recoveryMode = true;
  $('auth-panel').hidden = true;
  $('member-panel').hidden = true;
  recoveryPanel.hidden = false;
}

if (recoveryMode) showRecoveryPanel();

// PROGRESSION DES FORMATIONS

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
  const boxes = document.querySelectorAll('.lesson-check');

  if (!boxes.length) {
    $('progress-text').textContent = '0%';
    $('course-progress').value = 0;
    return;
  }

  const percentage = Math.round(
    getCheckedLessons().length / boxes.length * 100
  );

  $('progress-text').textContent = `${percentage}%`;
  $('course-progress').value = percentage;
}

function applyProgress(completed) {
  document.querySelectorAll('.lesson-check').forEach((box, index) => {
    box.checked = completed.includes(index);
  });

  updateProgress();
}

async function saveProgress() {
  const completed = getCheckedLessons();

  localStorage.setItem(
    progressStorageKey(),
    JSON.stringify(completed)
  );

  updateProgress();

  if (!activeUserId) return;

  const { error } = await supabase
    .from('course_progress')
    .upsert({
      user_id: activeUserId,
      course_id: COURSE_ID,
      completed_lessons: completed,
      updated_at: new Date().toISOString()
    }, {
      onConflict: 'user_id,course_id'
    });

  if (error) {
    console.error('Erreur progression :', error.message);
    setStatus('Progression enregistrée localement. Synchronisation à réessayer.');
  }
}

async function loadProgress() {
  let saved = [];

  try {
    saved = JSON.parse(
      localStorage.getItem(progressStorageKey()) || '[]'
    );

    if (!Array.isArray(saved)) saved = [];
  } catch {
    saved = [];
  }

  if (activeUserId) {
    const { data, error } = await supabase
      .from('course_progress')
      .select('completed_lessons')
      .eq('user_id', activeUserId)
      .eq('course_id', COURSE_ID)
      .maybeSingle();

    if (error) {
      console.error('Erreur chargement progression :', error.message);
    } else if (data) {
      saved = data.completed_lessons || [];
    } else if (saved.length) {
      applyProgress(saved);
      await saveProgress();
    }
  }

  applyProgress(saved);

  localStorage.setItem(
    progressStorageKey(),
    JSON.stringify(saved)
  );
}

// VÉRIFICATION ADMINISTRATEUR

async function checkAdmin(userId) {
  const { data, error } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('Erreur vérification administrateur :', error.message);
    isAdmin = false;
    return false;
  }

  isAdmin = !!data;
  return isAdmin;
}

// CONSTRUCTION DU TABLEAU ADMINISTRATEUR

function createAdminPanel() {
  let panel = $('admin-info');

  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'admin-info';

    panel.style.cssText =
      'margin:20px 0;padding:20px;border:1px solid #b89545;border-radius:12px;background:#111;color:#fff;';

    $('member-email').insertAdjacentElement('afterend', panel);
  }

  panel.hidden = false;

  panel.replaceChildren();

  const heading = document.createElement('h2');
  heading.textContent = 'ADMINISTRATION DDK BUSINESS';
  heading.style.color = '#d6b45b';

  const welcome = document.createElement('p');
  welcome.textContent = 'Bienvenue dans ton espace administrateur.';

  const access = document.createElement('p');
  access.textContent = 'Accès permanent aux formations.';

  const official = document.createElement('p');
  official.textContent = `Compte officiel : ${ADMIN_EMAIL}`;

  const divider = document.createElement('hr');

  divider.style.borderColor = '#b89545';

  const membersHeading = document.createElement('h2');
  membersHeading.textContent = 'GESTION DES MEMBRES';
  membersHeading.style.color = '#d6b45b';

  const count = document.createElement('p');
  count.id = 'admin-member-count';
  count.textContent = 'Nombre de membres : chargement...';

  const refresh = document.createElement('button');
  refresh.type = 'button';
  refresh.textContent = 'Actualiser la liste';
  refresh.style.margin = '10px 0';

  const result = document.createElement('div');
  result.id = 'admin-members-list';

  refresh.addEventListener('click', () => {
    void loadAdminMembers();
  });

  panel.append(
    heading,
    welcome,
    access,
    official,
    divider,
    membersHeading,
    count,
    refresh,
    result
  );

  return panel;
}

// CHARGEMENT DES MEMBRES

async function loadAdminMembers() {
  if (!isAdmin || !activeUserId) return;

  const count = $('admin-member-count');
  const result = $('admin-members-list');

  if (!count || !result) return;

  count.textContent = 'Chargement des membres...';
  result.textContent = 'Récupération des informations...';

  const { data: profiles, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, email, created_at')
    .order('created_at', { ascending: false });

  if (profileError) {
    count.textContent = 'Impossible de charger les membres.';
    result.textContent = profileError.message;
    return;
  }

  const members = (profiles || []).filter(
    profile => profile.id !== activeUserId
  );

  const { data: subscriptions, error: subscriptionError } =
    await supabase
      .from('subscriptions')
      .select('user_id, plan, status, trial_ends_at');

  if (subscriptionError) {
    count.textContent = `Nombre de membres : ${members.length}`;
    result.textContent = subscriptionError.message;
    return;
  }

  const subscriptionMap = new Map(
    (subscriptions || []).map(item => [item.user_id, item])
  );

  count.textContent = `Nombre de membres : ${members.length}`;
  result.replaceChildren();

  if (!members.length) {
    result.textContent = 'Aucun membre à afficher.';
    return;
  }

  members.forEach((member, index) => {
    const subscription = subscriptionMap.get(member.id);

    const card = document.createElement('article');
    card.style.cssText =
      'margin:12px 0;padding:16px;border:1px solid #b89545;border-radius:10px;background:#191919;color:white;overflow-wrap:anywhere;';

    const title = document.createElement('h3');
    title.textContent = member.full_name || `Membre ${index + 1}`;

    const email = document.createElement('p');
    email.textContent = member.email || 'E-mail non renseigné';

    const planText = document.createElement('p');
    const statusText = document.createElement('p');
    const date = document.createElement('p');

    const planNames = {
      starter: 'STARTER',
      business: 'BUSINESS',
      vip: 'VIP'
    };

    const statusNames = {
      trialing: 'Essai gratuit',
      active: 'Abonnement actif',
      expired: 'Essai terminé',
      cancelled: 'Abonnement annulé'
    };

    function refreshDetails() {
      if (!subscription) {
        planText.textContent = 'Forfait : aucun abonnement';
        statusText.textContent = 'Statut : non renseigné';
        date.textContent = '';
        return;
      }

      planText.textContent =
        `Forfait : ${planNames[subscription.plan] || subscription.plan}`;

      statusText.textContent =
        `Statut : ${statusNames[subscription.status] || subscription.status}`;

      date.textContent = subscription.trial_ends_at
        ? `Fin de l'essai : ${new Date(subscription.trial_ends_at).toLocaleString('fr-FR')}`
        : '';
    }

    refreshDetails();

    const separator = document.createElement('hr');
    separator.style.borderColor = '#555';

    const editTitle = document.createElement('h4');
    editTitle.textContent = 'GESTION DE L’ABONNEMENT';
    editTitle.style.color = '#d6b45b';

    const planLabel = document.createElement('label');
    planLabel.textContent = 'Choisir une formule : ';

    const planSelect = document.createElement('select');
    planSelect.style.cssText =
      'display:block;width:100%;padding:12px;margin:8px 0;background:#222;color:white;border:1px solid #b89545;border-radius:6px;';

    [
      ['starter', 'STARTER — 5 $ / mois'],
      ['business', 'BUSINESS — 10 $ / mois'],
      ['vip', 'VIP — 20 $ / mois']
    ].forEach(([value, label]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      planSelect.append(option);
    });

    const statusLabel = document.createElement('label');
    statusLabel.textContent = 'Choisir le statut : ';

    const statusSelect = document.createElement('select');
    statusSelect.style.cssText = planSelect.style.cssText;

    [
      ['trialing', 'Essai gratuit'],
      ['active', 'Abonnement actif'],
      ['expired', 'Essai terminé'],
      ['cancelled', 'Abonnement annulé']
    ].forEach(([value, label]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      statusSelect.append(option);
    });

    if (subscription) {
      planSelect.value = subscription.plan;
      statusSelect.value = subscription.status;
    }

    const saveButton = document.createElement('button');
    saveButton.type = 'button';
    saveButton.textContent = 'Enregistrer les modifications';
    saveButton.style.cssText =
      'width:100%;padding:13px;margin-top:12px;background:#b89545;color:#111;border:0;border-radius:7px;font-weight:bold;';

    const feedback = document.createElement('p');
    feedback.setAttribute('role', 'status');

    saveButton.addEventListener('click', async () => {
      if (!subscription) {
        feedback.textContent =
          'Aucun abonnement existant à modifier.';
        return;
      }

      saveButton.disabled = true;
      feedback.textContent = 'Enregistrement en cours...';

      const { data, error } = await supabase
        .from('subscriptions')
        .update({
          plan: planSelect.value,
          status: statusSelect.value
        })
        .eq('user_id', member.id)
        .select('user_id, plan, status, trial_ends_at')
        .maybeSingle();

      saveButton.disabled = false;

      if (error) {
        feedback.textContent = 'Erreur : ' + error.message;
        return;
      }

      if (!data) {
        feedback.textContent =
          'Aucune modification enregistrée. Vérifie les autorisations.';
        return;
      }

      Object.assign(subscription, data);
      refreshDetails();
      feedback.textContent = 'Modifications enregistrées avec succès !';
    });

    planLabel.append(planSelect);
    statusLabel.append(statusSelect);

    card.append(
      title,
      email,
      planText,
      statusText,
      date,
      separator,
      editTitle,
      planLabel,
      statusLabel,
      saveButton,
      feedback
    );

    result.append(card);
  });
}


// AFFICHAGE ADMINISTRATEUR

async function showAdminPanel() {
  createAdminPanel();

  const subscriptionPanel = $('subscription-info');

  if (subscriptionPanel) {
    subscriptionPanel.textContent =
      'Accès administrateur permanent. Aucun abonnement requis.';
    subscriptionPanel.hidden = false;
  }

  await loadAdminMembers();
}

// ABONNEMENTS DES MEMBRES

async function loadSubscription(userId) {
  let panel = $('subscription-info');

  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'subscription-info';

    panel.style.cssText =
      'margin:20px 0;padding:18px;border:1px solid #b89545;border-radius:12px;';

    $('member-email').insertAdjacentElement('afterend', panel);
  }

  panel.hidden = false;
  panel.textContent = 'Chargement de ton abonnement...';

  const { data, error } = await supabase
    .from('subscriptions')
    .select('plan, status, trial_started_at, trial_ends_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('Erreur abonnement :', error.message);
    panel.textContent = 'Impossible de charger ton abonnement.';
    return false;
  }

  if (!data) {
    panel.textContent = 'Aucun abonnement trouvé.';
    return false;
  }

  const names = {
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
      <p>Forfait : ${names[data.plan] || data.plan}</p>
      <p>Temps restant : ${hours} h ${minutes} min</p>
      <p>Fin de l'essai : ${endDate.toLocaleString('fr-FR')}</p>
      <p>Aucun paiement automatique ne sera effectué.</p>
    `;

    return true;
  }

  if (data.status === 'active') {
    panel.innerHTML = `
      <h3>Ton abonnement est actif</h3>
      <p>Forfait : ${names[data.plan] || data.plan}</p>
    `;

    return true;
  }

  panel.innerHTML = `
    <h3>Ton essai gratuit est terminé</h3>
    <p>Choisis un abonnement pour continuer.</p>
  `;

  return false;
}

// CHARGEMENT DES LEÇONS

async function loadCourseLessons() {
  const container = $('course-list');

  container.replaceChildren();
  container.textContent = 'Chargement des formations...';

  const { data, error } = await supabase
    .from('course_lessons')
    .select('position, title, content')
    .eq('course_id', COURSE_ID)
    .order('position', { ascending: true });

  container.replaceChildren();

  if (error) {
    console.error('Erreur formations :', error.message);

    const message = document.createElement('p');
    message.textContent =
      'Accès aux formations indisponible. Vérifie ton abonnement ou réessaie.';

    container.append(message);
    return;
  }

  if (!data || data.length === 0) {
    const message = document.createElement('p');
    message.textContent =
      'Aucune formation accessible. Ton essai est peut-être terminé ou aucun abonnement actif n’a été trouvé.';

    container.append(message);
    return;
  }

  data.forEach(lesson => {
    const article = document.createElement('article');

    const heading = document.createElement('h3');
    heading.textContent =
      `Leçon ${lesson.position} : ${lesson.title}`;

    const label = document.createElement('label');

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'lesson-check';

    label.append(
      checkbox,
      document.createTextNode(' Leçon terminée')
    );

    const paragraph = document.createElement('p');
    paragraph.textContent = lesson.content;

    article.append(heading, label, paragraph);
    container.append(article);

    checkbox.addEventListener('change', () => {
      void saveProgress();
    });
  });
}

// SESSION MEMBRE / ADMINISTRATEUR

async function showSession(session) {
  if (recoveryMode) return;

  $('auth-panel').hidden = !!session;
  $('member-panel').hidden = !session;

  activeUserId = session ? session.user.id : null;

  if (!session) {
    isAdmin = false;
    updateSpaceTitle(false);

    const adminPanel = $('admin-info');
    if (adminPanel) adminPanel.hidden = true;

    const subscriptionPanel = $('subscription-info');
    if (subscriptionPanel) subscriptionPanel.hidden = true;

    $('course-list').textContent =
      'Connecte-toi à ton compte pour accéder à la formation.';

    applyProgress([]);
    return;
  }

  const fullName =
    session.user.user_metadata?.full_name?.trim() || '';

  $('member-email').textContent = fullName
    ? `Bienvenue, ${fullName} !`
    : `Connecté : ${session.user.email}`;

  const { error: profileError } = await supabase
    .from('profiles')
    .upsert({
      id: session.user.id,
      full_name: fullName,
      email: session.user.email
    });

  if (profileError) {
    console.error('Erreur profil :', profileError.message);
  }

  const admin = await checkAdmin(session.user.id);

  updateSpaceTitle(admin);

  if (admin) {
    await showAdminPanel();
  } else {
    const adminPanel = $('admin-info');
    if (adminPanel) adminPanel.hidden = true;

    await loadSubscription(session.user.id);
  }

  await loadCourseLessons();
  await loadProgress();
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
    setStatus('Entre ton adresse e-mail avant de continuer.');
    return;
  }

  setStatus('Envoi du lien de récupération...');

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: 'https://dankiny24-boop.github.io/animated-train/'
  });

  setStatus(
    error
      ? error.message
      : 'Lien envoyé ! Vérifie ta boîte e-mail.'
  );
});

// NOUVEAU MOT DE PASSE

$('save-new-password').addEventListener('click', async () => {
  const password = $('new-password').value;
  const confirm = $('confirm-password').value;
  const output = $('recovery-status');
  const button = $('save-new-password');

  if (password.length < 6) {
    output.textContent =
      'Le mot de passe doit contenir au moins 6 caractères.';
    return;
  }

  if (password !== confirm) {
    output.textContent =
      'Les deux mots de passe ne correspondent pas.';
    return;
  }

  button.disabled = true;
  output.textContent = 'Modification en cours...';

  const { data, error } = await supabase.auth.updateUser({
    password
  });

  button.disabled = false;

  if (error) {
    output.textContent = 'Erreur : ' + error.message;
    return;
  }

  recoveryMode = false;
  recoveryPanel.hidden = true;

  await showSession(data.session);

  setStatus('Mot de passe modifié avec succès !');
});

// CRÉATION DE COMPTE

$('signup').addEventListener('click', async () => {
  const email = $('email').value.trim();
  const password = $('password').value;
  const fullName = $('full-name').value.trim();

  if (!email || password.length < 6) {
    setStatus(
      'Entre un e-mail valide et un mot de passe de 6 caractères minimum.'
    );
    return;
  }

  $('signup').disabled = true;
  setStatus('Création du compte en cours...');

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName }
      }
    });

    if (error) {
      setStatus(error.message);
      return;
    }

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
    setStatus('Entre ton e-mail et ton mot de passe.');
    return;
  }

  $('login').disabled = true;
  setStatus('Connexion en cours...');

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
    console.error(error);
    setStatus('Une erreur technique est survenue.');
  } finally {
    $('login').disabled = false;
  }
});

// DÉCONNEXION

$('logout').addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut();

  if (error) {
    setStatus(error.message);
    return;
  }

  await showSession(null);

  setStatus('Tu es déconnecté.');
});

// ÉVÉNEMENTS DE SESSION

supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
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

const {
  data: { session }
} = await supabase.auth.getSession();

if (!recoveryMode) {
  await showSession(session);
}

$('year').textContent = new Date().getFullYear();
