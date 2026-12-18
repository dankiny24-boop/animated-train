let language = "fr";
const langBtn = document.getElementById("langBtn");
langBtn.addEventListener("click", () => {
  language = language === "fr" ? "en" : "fr";
  document.documentElement.lang = language;
  document.querySelectorAll("[data-fr][data-en]").forEach(el => {
    el.textContent = el.dataset[language];
  });
  langBtn.textContent = language === "fr" ? "FR / EN" : "EN / FR";
});
document.querySelectorAll("[data-plan]").forEach(button => {
  button.addEventListener("click", () => {
    alert(language === "fr"
      ? `Tu as sélectionné ${button.dataset.plan}. Le paiement sera activé dans une prochaine version.`
      : `You selected ${button.dataset.plan}. Payments will be enabled in a future version.`);
  });
});
document.getElementById("interestForm").addEventListener("submit", event => {
  event.preventDefault();
  document.getElementById("message").textContent = language === "fr"
    ? "Merci ! Ce formulaire est une démonstration : aucune adresse n'est encore enregistrée."
    : "Thank you! This is a demo form: no email address has been stored yet.";
});
document.getElementById("year").textContent = new Date().getFullYear();
