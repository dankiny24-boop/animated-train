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

// À CONFIGURER AVANT LES PREMIERS PAIEMENTS
const AIRTEL_RECEIVING_NUMBER = 'NUMERO_AIRTEL_DDK_A_CONFIGURER';

const PLANS = {
  starter: { name: 'STARTER', amount: 5 },
  business: { name: 'BUSINESS', amount: 10 },
  vip: { name: 'VIP', amount: 20 }
};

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
    if ($('progress-text')) $('progress-text').textContent = '0%';
    if ($('course-progress')) $('course-progress').value = 0;
    return;
  }
  const percentage = Math.round(
    getCheckedLessons().length / boxes.length * 100
  );
  if ($('progress-text')) $('progress-text').textContent = `${percentage}%`;
  if ($('course-progress')) $('course-progress').value = percentage;
}

function applyProgress(completed) {
  document.querySelectorAll('.lesson-check').forEach((box, index) => {
    box.checked = completed.includes(index);
  });
  updateProgress();
}

async function saveProgress() {
  const completed = getCheckedLessons();
  localStorage.setItem(progressStorageKey(), JSON.stringify(completed));
  updateProgress();

  if (!activeUserId) return;

  const { error } = await supabase
    .from('course_progress')
    .upsert({
      user_id: activeUserId,
      course_id: COURSE_ID,
      completed_lessons: completed,
      updated_at: new Date().toISOString()
    }, { onConflict: 'user_id,course_id' });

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
  localStorage.setItem(progressStorageKey(), JSON.stringify(saved));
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

// OUTIL POUR CRÉER DES ÉLÉMENTS
function createElement(tag, text, parent) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (parent) parent.append(element);
  return element;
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

  const heading = createElement('h2', 'ADMINISTRATION DDK BUSINESS');
  heading.style.color = '#d6b45b';

  createElement('p', 'Bienvenue dans ton espace administrateur.', panel);
  createElement('p', 'Accès permanent aux formations.', panel);
  createElement('p', `Compte officiel : ${ADMIN_EMAIL}`, panel);

  panel.append(heading);

  const divider = document.createElement('hr');
  divider.style.borderColor = '#b89545';

  const membersHeading = createElement('h2', 'GESTION DES MEMBRES');
  membersHeading.style.color = '#d6b45b';

  const count = createElement('p', 'Nombre de membres : chargement...');
  count.id = 'admin-member-count';

  const refresh = createElement('button', 'Actualiser la liste');
  refresh.type = 'button';
  refresh.style.margin = '10px 0';

  const result = document.createElement('div');
  result.id = 'admin-members-list';

  refresh.addEventListener('click', () => {
    void loadAdminMembers();
  });

  panel.append(
    divider, membersHeading, count, refresh, result
  );

  const paymentDivider = document.createElement('hr');
  paymentDivider.style.borderColor = '#b89545';
  paymentDivider.style.marginTop = '25px';

  const paymentHeading = createElement('h2', 'PAIEMENTS À VÉRIFIER');
  paymentHeading.style.color = '#d6b45b';

  const paymentCount = createElement('p', 'Chargement des paiements...');
  paymentCount.id = 'admin-payment-count';

  const paymentRefresh = createElement('button', 'Actualiser les paiements');
  paymentRefresh.type = 'button';
  paymentRefresh.style.margin = '10px 0';

  const paymentResult = document.createElement('div');
  paymentResult.id = 'admin-payments-list';

  paymentRefresh.addEventListener('click', () => {
    void loadAdminPayments();
  });

  panel.append(
    paymentDivider,
    paymentHeading,
    paymentCount,
    paymentRefresh,
    paymentResult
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

    const title = createElement(
      'h3',
      member.full_name || `Membre ${index + 1}`
    );
    const email = createElement(
      'p',
      member.email || 'E-mail non renseigné'
    );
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

    const editTitle = createElement('h4', 'GESTION DE L’ABONNEMENT');
    editTitle.style.color = '#d6b45b';

    const planLabel = createElement('label', 'Choisir une formule : ');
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

    const statusLabel = createElement('label', 'Choisir le statut : ');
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

    const saveButton = createElement(
      'button',
      'Enregistrer les modifications'
    );
    saveButton.type = 'button';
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
      title, email, planText, statusText, date, separator,
      editTitle, planLabel, statusLabel, saveButton, feedback
    );

    result.append(card);
  });
}

// CHARGEMENT DES PAIEMENTS POUR L'ADMINISTRATEUR
async function loadAdminPayments() {
  if (!isAdmin || !activeUserId) return;

  const count = $('admin-payment-count');
  const result = $('admin-payments-list');
  if (!count || !result) return;

  count.textContent = 'Chargement des paiements...';
  result.replaceChildren();

  const { data: payments, error } = await supabase
    .from('payment_requests')
    .select(
      'id,user_id,plan,amount,sender_phone,transaction_reference,status,created_at'
    )
    .eq('status', 'pending')
    .order('created_at', { ascending: false });

  if (error) {
    count.textContent = 'Impossible de charger les paiements.';
    createElement('p', error.message, result);
    return;
  }

  count.textContent = `Paiements en attente : ${(payments || []).length}`;

  if (!payments || !payments.length) {
    result.textContent = 'Aucun paiement en attente de vérification.';
    return;
  }

  const userIds = [...new Set(payments.map(item => item.user_id))];

  const { data: profiles, error: profileError } = await supabase
    .from('profiles')
    .select('id,full_name,email')
    .in('id', userIds);

  if (profileError) {
    result.textContent = 'Erreur lors du chargement des membres : ' +
      profileError.message;
    return;
  }

  const profileMap = new Map(
    (profiles || []).map(profile => [profile.id, profile])
  );

  for (const payment of payments) {
    const profile = profileMap.get(payment.user_id);
    const card = document.createElement('article');

    card.style.cssText =
      'margin:12px 0;padding:16px;border:1px solid #b89545;border-radius:10px;background:#191919;color:white;overflow-wrap:anywhere;';

    createElement(
      'h3',
      profile?.full_name || 'Membre DDK Business',
      card
    );
    createElement('p', `E-mail : ${profile?.email || 'Non renseigné'}`, card);
    createElement('p', `Formule : ${payment.plan.toUpperCase()}`, card);
    createElement('p', `Montant déclaré : ${payment.amount} $`, card);
    createElement('p', `Téléphone expéditeur : ${payment.sender_phone}`, card);
    createElement(
      'p',
      `Référence de transaction : ${payment.transaction_reference}`,
      card
    );
    createElement(
      'p',
      `Date de demande : ${new Date(payment.created_at).toLocaleString('fr-FR')}`,
      card
    );

    const warning = createElement(
      'p',
      'Vérifie d’abord que l’argent est réellement arrivé sur ton compte Airtel Money.',
      card
    );
    warning.style.color = '#e8c76b';

    const feedback = document.createElement('p');
    feedback.setAttribute('role', 'status');

    const approve = createElement('button', 'APPROUVER LE PAIEMENT');
    approve.type = 'button';
    approve.style.cssText =
      'width:100%;padding:12px;margin:6px 0;background:#b89545;color:#111;border:0;border-radius:7px;font-weight:bold;';

    const reject = createElement('button', 'REFUSER LE PAIEMENT');
    reject.type = 'button';
    reject.style.cssText =
      'width:100%;padding:12px;margin:6px 0;background:#333;color:white;border:1px solid #777;border-radius:7px;';

    async function reviewPayment(decision) {
      approve.disabled = true;
      reject.disabled = true;
      feedback.textContent = 'Traitement en cours...';

      const { data, error } = await supabase.rpc(
        'review_ddk_payment',
        {
          payment_id: payment.id,
          decision
        }
      );

      approve.disabled = false;
      reject.disabled = false;

      if (error) {
        feedback.textContent = 'Erreur : ' + error.message;
        return;
      }

      if (data !== decision) {
        feedback.textContent = 'La réponse du serveur est inattendue.';
        return;
      }

      feedback.textContent = decision === 'approved'
        ? 'Paiement approuvé. Abonnement activé.'
        : 'Paiement refusé.';

      card.remove();
      await loadAdminPayments();
      await loadAdminMembers();
    }

    approve.addEventListener('click', () => {
      void reviewPayment('approved');
    });

    reject.addEventListener('click', () => {
      void reviewPayment('rejected');
    });

    card.append(approve, reject, feedback);
    result.append(card);
  }
}

// ESPACE ADMINISTRATEUR
async function showAdminPanel() {
  createAdminPanel();

  const subscriptionPanel = $('subscription-info');
  if (subscriptionPanel) {
    subscriptionPanel.textContent =
      'Accès administrateur permanent. Aucun abonnement requis.';
    subscriptionPanel.hidden = false;
  }

  await loadAdminMembers();
  await loadAdminPayments();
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

  const endDate = data.trial_ends_at
    ? new Date(data.trial_ends_at)
    : null;

  const remaining = endDate ? endDate.getTime() - Date.now() : 0;

  if (data.status === 'trialing' && remaining > 0) {
    const hours = Math.floor(remaining / 3600000);
    const minutes = Math.floor((remaining % 3600000) / 60000);

    panel.replaceChildren();
    createElement('h3', 'Ton essai gratuit est actif', panel);
    createElement('p', `Forfait : ${names[data.plan] || data.plan}`, panel);
    createElement('p', `Temps restant : ${hours} h ${minutes} min`, panel);
    createElement(
      'p',
      `Fin de l'essai : ${endDate.toLocaleString('fr-FR')}`,
      panel
    );
    createElement(
      'p',
      'Aucun paiement automatique ne sera effectué.',
      panel
    );
    return true;
  }

  if (data.status === 'active') {
    panel.replaceChildren();
    createElement('h3', 'Ton abonnement est actif', panel);
    c
