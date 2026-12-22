import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// ==========================================
// CONFIGURATION DDK BUSINESS
// ==========================================

const SUPABASE_URL = 'https://xyyhjdgyjsianlidquyz.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_MpHN5GBYyvkP5P1oTfjVZg_6OP1xHer';

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

const ADMIN_EMAIL = 'ddkbusiness24@gmail.com';

// Remplacer cette valeur dans GitHub par le numéro officiel DDK.
const AIRTEL_RECEIVING_NUMBER = '+243979003845';

const $ = id => document.getElementById(id);

const setStatus = message => {
  const element = $('status');
  if (element) element.textContent = message;

  const panel = $('member-panel');

  if (panel && !panel.hidden) {
    let notice = $('member-debug-status');

    if (!notice) {
      notice = document.createElement('p');
      notice.id = 'member-debug-status';
      notice.style.cssText =
        'padding:12px;border:1px solid #b89545;border-radius:8px;';
      panel.prepend(notice);
    }

    notice.textContent = message;
  }
};

let activeUser = null;
let activeUserId = null;
let isAdmin = false;

const PLANS = {
  starter: { name: 'STARTER', amount: 5 },
  business: { name: 'BUSINESS', amount: 10 },
  vip: { name: 'VIP', amount: 20 }
};

const LESSONS = [
  {
    title: 'Leçon 1 — Trouver une idée rentable',
    content: 'Identifie un problème réel autour de toi. Observe les besoins des habitants, les produits recherchés et les services qui manquent. Une bonne idée répond à un besoin.'
  },
  {
    title: 'Leçon 2 — Étudier le marché',
    content: 'Observe tes futurs clients, les concurrents, les prix et la demande. Discute avec des acheteurs potentiels avant d’investir ton argent.'
  },
  {
    title: 'Leçon 3 — Démarrer avec peu d’argent',
    content: 'Commence petit. Utilise les ressources disponibles, teste ton idée et évite les dépenses inutiles. Réinvestis progressivement les bénéfices.'
  },
  {
    title: 'Leçon 4 — Trouver ses premiers clients',
    content: 'Présente ton activité sur WhatsApp, les réseaux sociaux et grâce au bouche-à-oreille. Sois sérieux, réponds rapidement et respecte tes engagements.'
  },
  {
    title: 'Leçon 5 — Gérer et développer ses bénéfices',
    content: 'Note tes recettes et tes dépenses. Sépare l’argent personnel de celui du business. Analyse tes résultats et réinvestis intelligemment.'
  }
];

// ==========================================
// OUTILS
// ==========================================

function createElement(tag, content, parent) {
  const element = document.createElement(tag);

  if (content !== undefined && content !== null) {
    element.textContent = content;
  }

  if (parent) parent.appendChild(element);

  return element;
}

function showMemberPanel() {
  if ($('auth-panel')) $('auth-panel').hidden = true;
  if ($('member-panel')) $('member-panel').hidden = false;
}

function showAuthPanel() {
  if ($('auth-panel')) $('auth-panel').hidden = false;
  if ($('member-panel')) $('member-panel').hidden = true;
}

function friendlyError(error) {
  console.error(error);

  const message = error?.message || 'Une erreur est survenue.';

  if (message.includes('Invalid login credentials')) {
    return 'Adresse e-mail ou mot de passe incorrect.';
  }

  if (message.includes('Email not confirmed')) {
    return 'Confirme ton adresse e-mail avant de te connecter.';
  }

  if (message.includes('email rate limit exceeded')) {
    return 'Trop de tentatives. Attends un moment avant de réessayer.';
  }

  return message;
}

// ==========================================
// INSCRIPTION
// ==========================================

async function createProfile(user) {
  const fullName = $('full-name')?.value.trim() || '';

  const { error } = await supabase
    .from('profiles')
    .upsert({
      id: user.id,
      full_name: fullName,
      email: user.email
    });

  if (error) throw error;
}

async function createTrialIfMissing(userId) {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    const start = new Date();
    const end = new Date(start.getTime() + 48 * 60 * 60 * 1000);

    const { error: insertError } = await supabase
      .from('subscriptions')
      .insert({
        user_id: userId,
        plan: 'starter',
        status: 'trialing',
        trial_started_at: start.toISOString(),
        trial_ends_at: end.toISOString()
      });

    if (insertError) throw insertError;
  }
}

if ($('signup')) {
  $('signup').addEventListener('click', async () => {
    const email = $('email').value.trim();
    const password = $('password').value;
    const fullName = $('full-name').value.trim();

    if (!email || password.length < 6 || !fullName) {
      setStatus('Entre ton nom, un e-mail valide et un mot de passe de 6 caractères minimum.');
      return;
    }

    $('signup').disabled = true;
    setStatus('Création de ton compte...');

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password
      });

      if (error) throw error;

      if (data.user) {
        if (data.session) {
          await createProfile(data.user);
          await createTrialIfMissing(data.user.id);
          setStatus('Compte créé avec succès.');
          await initializeUser(data.user);
        } else {
          setStatus('Compte créé. Consulte tes e-mails pour confirmer ton adresse avant de te connecter.');
        }
      }
    } catch (error) {
      setStatus(friendlyError(error));
    } finally {
      $('signup').disabled = false;
    }
  });
}

// ==========================================
// CONNEXION
// ==========================================

if ($('login')) {
  $('login').addEventListener('click', async () => {
    const email = $('email').value.trim();
    const password = $('password').value;

    if (!email || !password) {
      setStatus('Entre ton adresse e-mail et ton mot de passe.');
      return;
    }

    $('login').disabled = true;
    setStatus('Connexion en cours...');

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      await initializeUser(data.user);
      setStatus('Connexion réussie.');
    } catch (error) {
      setStatus(friendlyError(error));
    } finally {
      $('login').disabled = false;
    }
  });
}

// ==========================================
// INITIALISATION DU MEMBRE
// ==========================================

async function initializeUser(user) {
  activeUser = user;
  activeUserId = user.id;

  isAdmin = user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  showMemberPanel();

  if ($('member-email')) {
    $('member-email').textContent = 'Connecté : ' + user.email;
  }

  if ($('member-space-title')) {
    $('member-space-title').textContent = isAdmin
      ? 'ESPACE ADMINISTRATION'
      : 'ESPACE MEMBRE';
  }

  try {
    await createProfile(user);

    if (!isAdmin) {
      await createTrialIfMissing(user.id);
    }

    await loadSubscription(user.id);
    await loadCourse();

    if (isAdmin) {
      await createAdminPanel();
    } else {
      await createPaymentPanel();
    }
  } catch (error) {
    console.error(error);
    setStatus('Connexion réussie, mais certaines informations n’ont pas pu être chargées : ' + error.message);
  }
}

// ==========================================
// ABONNEMENTS DES MEMBRES
// ==========================================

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

  if (isAdmin) {
    panel.replaceChildren();
    createElement('h3', 'Accès administrateur permanent', panel);
    createElement('p', 'Ton accès aux formations DDK Business est permanent.', panel);
    return true;
  }

  const { data, error } = await supabase
    .from('subscriptions')
    .select('plan, status, trial_started_at, trial_ends_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    panel.textContent = 'Impossible de charger ton abonnement.';
    throw error;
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

  const endDate = data.trial_ends_at
    ? new Date(data.trial_ends_at)
    : null;

  const remaining = endDate ? endDate.getTime() - Date.now() : 0;

  panel.replaceChildren();

  if (data.status === 'trialing' && remaining > 0) {
    const hours = Math.floor(remaining / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);

    createElement('h3', 'Ton essai gratuit est actif', panel);
    createElement('p', `Forfait : ${names[data.plan] || data.plan}`, panel);
    createElement('p', `Temps restant : ${hours} h ${minutes} min`, panel);
    createElement('p', `Fin de l'essai : ${endDate.toLocaleString('fr-FR')}`, panel);
    createElement('p', 'Aucun paiement automatique ne sera effectué.', panel);

    return true;
  }

  if (data.status === 'active') {
    createElement('h3', 'Ton abonnement est actif', panel);
    createElement('p', `Forfait : ${names[data.plan] || data.plan}`, panel);
    createElement('p', 'Tu peux accéder aux contenus correspondant à ton forfait.', panel);
    return true;
  }

  createElement('h3', 'Ton essai gratuit est terminé', panel);
  createElement('p', 'Choisis un abonnement et effectue ton paiement pour demander la réactivation de ton accès.', panel);

  return false;
}

// ==========================================
// FORMATION ET PROGRESSION
// ==========================================

function progressKey() {
  return 'ddk-course-progress-' + activeUserId;
}

function renderCourse() {
  const list = $('course-list');
  if (!list) return;

  list.replaceChildren();

  const saved = JSON.parse(localStorage.getItem(progressKey()) || '[]');

  LESSONS.forEach((lesson, index) => {
    const article = createElement('article', null, list);
    article.style.cssText = 'margin:15px 0;padding:15px;border:1px solid #b89545;border-radius:10px;';

    createElement('h3', lesson.title, article);
    createElement('p', lesson.content, article);

    const label = createElement('label', null, article);
    const checkbox = createElement('input', null, label);

    checkbox.type = 'checkbox';
    checkbox.checked = saved.includes(index);
    checkbox.style.marginRight = '8px';

    label.appendChild(document.createTextNode('Leçon terminée'));

    checkbox.addEventListener('change', () => {
      const current = JSON.parse(localStorage.getItem(progressKey()) || '[]');

      const updated = checkbox.checked
        ? [...new Set([...current, index])]
        : current.filter(item => item !== index);

      localStorage.setItem(progressKey(), JSON.stringify(updated));
      updateProgress(updated);
    });
  });

  updateProgress(saved);
}

function updateProgress(saved) {
  const percentage = Math.round((saved.length / LESSONS.length) * 100);

  if ($('progress-text')) {
    $('progress-text').textContent = percentage + '%';
  }

  if ($('course-progress')) {
    $('course-progress').value = percentage;
  }
}

async function loadCourse() {
  renderCourse();
}

// ==========================================
// PAIEMENT AIRTEL MONEY
// ==========================================

async function createPaymentPanel() {
  let panel = $('payment-panel');

  if (!panel) {
    panel = document.createElement('section');
    panel.id = 'payment-panel';
    panel.style.cssText =
      'margin:25px 0;padding:18px;border:1px solid #b89545;border-radius:12px;';

    $('logout').insertAdjacentElement('beforebegin', panel);
  }

  panel.replaceChildren();

  createElement('h2', 'Paiement Airtel Money', panel);
  createElement('p', 'Choisis ton forfait et effectue le paiement vers le numéro officiel DDK Business.', panel);

  const number = createElement('p', 'Numéro de réception : ' + AIRTEL_RECEIVING_NUMBER, panel);
  number.style.fontWeight = 'bold';

  createElement('p', 'Après le paiement, remplis les informations ci-dessous. Ton paiement sera vérifié par l’administration.', panel);

  const planLabel = createElement('label', 'Choisir un abonnement', panel);
  const planSelect = createElement('select', null, planLabel);
  planSelect.id = 'payment-plan';

  Object.entries(PLANS).forEach(([key, plan]) => {
    const option = createElement('option', `${plan.name} — $${plan.amount}/mois`);
    option.value = key;
    planSelect.appendChild(option);
  });

  const phoneLabel = createElement('label', 'Numéro ayant envoyé le paiement', panel);
  const phoneInput = createElement('input', null, phoneLabel);
  phoneInput.type = 'tel';
  phoneInput.id = 'payment-phone';
  phoneInput.placeholder = 'Exemple : 099...';

  const referenceLabel = createElement('label', 'Référence de transaction Airtel Money', panel);
  const referenceInput = createElement('input', null, referenceLabel);
  referenceInput.id = 'payment-reference';
  referenceInput.placeholder = 'Référence du paiement';

  const submit = createElement('button', 'Envoyer ma demande de validation', panel);
  submit.type = 'button';

  const result = createElement('p', '', panel);
  result.id = 'payment-status';

  submit.addEventListener('click', async () => {
    const plan = planSelect.value;
    const phone = phoneInput.value.trim();
    const reference = referenceInput.value.trim();

    if (!phone || !reference) {
      result.textContent = 'Remplis ton numéro et la référence de transaction.';
      return;
    }

    submit.disabled = true;
    result.textContent = 'Envoi de la demande...';

    try {
      const { error } = await supabase
        .from('payment_requests')
        .insert({
          user_id: activeUserId,
          plan,
          amount: PLANS[plan].amount,
          sender_phone: phone,
          transaction_reference: reference
        });

      if (error) throw error;

      result.textContent = 'Demande envoyée. Attends la vérification de l’administration.';
      phoneInput.value = '';
      referenceInput.value = '';

      await loadPaymentHistory();
    } catch (error) {
      result.textContent = friendlyError(error);
    } finally {
      submit.disabled = false;
    }
  });

  const history = createElement('div', null, panel);
  history.id = 'payment-history';

  await loadPaymentHistory();
}

async function loadPaymentHistory() {
  const history = $('payment-history');
  if (!history) return;

  history.replaceChildren();
  createElement('h3', 'Historique de tes demandes', history);

  const { data, error } = await supabase
    .from('payment_requests')
    .select('plan, amount, status, created_at')
    .eq('user_id', activeUserId)
    .order('created_at', { ascending: false });

  if (error) {
    createElement('p', 'Impossible de charger les demandes.', history);
    return;
  }

  if (!data || data.length === 0) {
    createElement('p', 'Aucune demande de paiement pour le moment.', history);
    return;
  }

  data.forEach(payment => {
    createElement(
      'p',
      `${payment.plan.toUpperCase()} — $${payment.amount} — ${payment.status.toUpperCase()} — ${new Date(payment.created_at).toLocaleDateString('fr-FR')}`,
      history
    );
  });
}

// ==========================================
// ADMINISTRATION
// ==========================================

async function createAdminPanel() {
  let panel = $('admin-panel');

  if (!panel) {
    panel = document.createElement('section');
    panel.id = 'admin-panel';
    panel.style.cssText =
      'margin:25px 0;padding:18px;border:1px solid #b89545;border-radius:12px;';

    $('logout').insertAdjacentElement('beforebegin', panel);
  }

  panel.replaceChildren();

  createElement('h2', 'ADMINISTRATION DDK BUSINESS', panel);
  createElement('p', 'Espace réservé à l’administration.', panel);

  const membersArea = createElement('div', null, panel);
  createElement('h3', 'Membres inscrits', membersArea);

  const refresh = createElement('button', 'Actualiser les membres', membersArea);
  refresh.addEventListener('click', () => loadAdminMembers(membersArea));

  await loadAdminMembers(membersArea);

  const paymentsArea = createElement('div', null, panel);
  createElement('h3', 'Demandes de paiement', paymentsArea);

  await loadAdminPayments(paymentsArea);
}

async function loadAdminMembers(area) {
  area.replaceChildren();

  createElement('h3', 'Membres inscrits', area);

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email');

  if (error) {
    createElement('p', 'Erreur de chargement : ' + error.message, area);
    return;
  }

  if (!data || data.length === 0) {
    createElement('p', 'Aucun membre trouvé.', area);
    return;
  }

  for (const member of data) {
    const item = createElement('article', null, area);
    item.style.cssText = 'padding:12px;margin:10px 0;border:1px solid #777;border-radius:8px;';

    createElement('strong', member.full_name || 'Membre', item);
    createElement('p', member.email || '', item);

    const { data: subscription } = await supabase
      .from('subscriptions')
      .select('plan, status')
      .eq('user_id', member.id)
      .maybeSingle();

    if (subscription) {
      createElement('p', `Forfait : ${subscription.plan} — Statut : ${subscription.status}`, item);
    }
  }
}

async function loadAdminPayments(area) {
  area.replaceChildren();
  createElement('h3', 'Demandes de paiement en attente', area);

  const { data, error } = await supabase
    .from('payment_requests')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true });

  if (error) {
    createElement('p', 'Erreur : ' + error.message, area);
    return;
  }

  if (!data || data.length === 0) {
    createElement('p', 'Aucune demande en attente.', area);
    return;
  }

  data.forEach(payment => {
    const item = createElement('article', null, area);
    item.style.cssText = 'padding:12px;margin:12px 0;border:1px solid #b89545;border-radius:8px;';

    createElement('p', `Membre : ${payment.user_id}`, item);
    createElement('p', `Forfait : ${payment.plan.toUpperCase()}`, item);
    createElement('p', `Montant : $${payment.amount}`, item);
    createElement('p', `Téléphone : ${payment.sender_phone}`, item);
    createElement('p', `Référence : ${payment.transaction_reference}`, item);

    const approve = createElement('button', 'Valider le paiement', item);
    const reject = createElement('button', 'Refuser le paiement', item);
    reject.className = 'outline';

    approve.addEventListener('click', () => reviewPayment(payment.id, 'approved', area));
    reject.addEventListener('click', () => reviewPayment(payment.id, 'rejected', area));
  });
}

async function reviewPayment(paymentId, decision, area) {
  const confirmation = decision === 'approved'
    ? 'As-tu vérifié que l’argent est réellement arrivé sur le compte DDK ?'
    : 'Confirmer le refus de cette demande ?';

  if (!confirm(confirmation)) return;

  const { error } = await supabase.rpc('review_ddk_payment', {
    payment_id: paymentId,
    decision
  });

  if (error) {
    alert('Erreur : ' + error.message);
    return;
  }

  alert(decision === 'approved' ? 'Paiement validé.' : 'Paiement refusé.');

  await loadAdminPayments(area);
}

// ==========================================
// MOT DE PASSE OUBLIÉ
// ==========================================

const forgotButton = document.createElement('button');
forgotButton.type = 'button';
forgotButton.className = 'outline';
forgotButton.textContent = 'Mot de passe oublié ?';

if ($('login')) {
  $('login').insertAdjacentElement('afterend', forgotButton);
}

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

  if (error) {
    setStatus(friendlyError(error));
  } else {
    setStatus('Consulte ta boîte e-mail pour réinitialiser ton mot de passe.');
  }
});

// ==========================================
// DÉCONNEXION
// ==========================================

if ($('logout')) {
  $('logout').addEventListener('click', async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setStatus(friendlyError(error));
      return;
    }

    activeUser = null;
    activeUserId = null;
    isAdmin = false;showAuthPanel();
    setStatus('Tu es déconnecté.');
  });
}

// ==========================================
// DÉMARRAGE
// ==========================================

if ($('year')) {
  $('year').textContent = new Date().getFullYear();
}

async function startApp() {
  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;

    if (data.session?.user) {
      await initializeUser(data.session.user);
    }
  } catch (error) {
    setStatus(friendlyError(error));
  }
}

supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT') {
    activeUser = null;
    activeUserId = null;
    isAdmin = false;
    showAuthPanel();
  }
});

startApp();
