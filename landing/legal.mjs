// Privacy policy, terms of use (with refunds) and data deletion instructions, in English and French.
// Values come from landing/legal.config.json. Keep these pages in step with what the app actually does:
// if you add analytics, a new payment provider or a new kind of data, update the privacy policy too.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BRAND = JSON.parse(readFileSync(new URL("../app/src/brand.json", import.meta.url), "utf8")).brand;
const cfg = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "legal.config.json"), "utf8"));
export const legalReady = !!(cfg.operator && cfg.contactEmail && cfg.province);

const PROV = {
  "Alberta": ["Alberta", "l’Alberta"], "British Columbia": ["British Columbia", "la Colombie-Britannique"], "Manitoba": ["Manitoba", "le Manitoba"],
  "New Brunswick": ["New Brunswick", "le Nouveau-Brunswick"], "Newfoundland and Labrador": ["Newfoundland and Labrador", "Terre-Neuve-et-Labrador"],
  "Nova Scotia": ["Nova Scotia", "la Nouvelle-Écosse"], "Ontario": ["Ontario", "l’Ontario"], "Prince Edward Island": ["Prince Edward Island", "l’Île-du-Prince-Édouard"],
  "Quebec": ["Quebec", "le Québec"], "Saskatchewan": ["Saskatchewan", "la Saskatchewan"],
};

export const LEGAL = {
  en: { privacy: "/privacy/", terms: "/terms/", deletion: "/data-deletion/", privacyNav: "Privacy", termsNav: "Terms", deletionNav: "Delete your data", updated: "Last updated" },
  fr: { privacy: "/fr/confidentialite/", terms: "/fr/conditions/", deletion: "/fr/suppression-des-donnees/", privacyNav: "Confidentialité", termsNav: "Conditions", deletionNav: "Supprimer vos données", updated: "Dernière mise à jour" },
};

/** Footer links to all three legal pages, in the page's language. Empty until legal.config.json is filled in. */
export const legalLinks = (lang) => !legalReady ? "" : `<a href="${LEGAL[lang].privacy}">${LEGAL[lang].privacyNav}</a><a href="${LEGAL[lang].terms}">${LEGAL[lang].termsNav}</a><a href="${LEGAL[lang].deletion}">${LEGAL[lang].deletionNav}</a>`;

function docs(lang) {
  // The templates add a period after the operator name; keep "Inc." from becoming "Inc.."
  const op = cfg.operator.replace(/\.\s*$/, ""), mail = cfg.contactEmail, days = cfg.refundDays ?? 14;
  const prov = (PROV[cfg.province] ?? [cfg.province, cfg.province])[lang === "fr" ? 1 : 0];
  const m = `<a href="mailto:${mail}">${mail}</a>`;
  const L = LEGAL[lang];
  if (lang === "en") return {
    privacy: ["Privacy policy", [
      ["Who we are", [`True North Pass (the website, the web app and the mobile apps) is operated by ${op}. Questions about your personal information: ${m}. ${op}. is the person responsible for the protection of personal information.`]],
      ["What we collect", [
        "<b>Your account.</b> Your email address. If you sign in with Google or Facebook, we receive your name and email from them, never your password.",
        "<b>Your studying.</b> Your answers, scores, progress, settings, test date and province. This is kept on your device. If you have Premium, it is also saved to our servers so it syncs between your devices.",
        "<b>Purchases.</b> The amount, date, payment method type, transaction number and email. Card and bank details are handled by Stripe, PayPal, Apple or Google. We never see or store them.",
        "<b>Devices.</b> Premium works on up to 3 devices. For that, each device gets a random identifier and a label such as “Chrome · Windows”, with the date it was last used.",
        "<b>AI study coach.</b> The questions you type to the coach are sent to an AI model to write the answer. We count how many questions you ask. We do not keep the conversations.",
        "<b>How you found us.</b> If you arrived through a link with a campaign name (for example ?src=telegram), your browser remembers that name and we save it with your account when you sign up. We use it only to count which places bring us customers.",
        "<b>Technical data.</b> Our servers keep error logs for 30 days. Your IP address is processed by our hosting provider for security and to limit abuse.",
      ]],
      ["What we don’t do", ["We do not show ads, sell or rent personal information, or use advertising trackers or analytics tools that follow you across sites."]],
      ["Cookies and storage on your device", ["We use one small cookie (“app”) to remember that you’ve set up the app, and your browser’s storage to keep your settings, progress and sign-in. Our fonts are served from our own website, so visiting it doesn’t contact Google or any other third party."]],
      ["Why we use it", ["To provide the service and your account, unlock and keep track of Premium, process payments and refunds, sync your progress, prevent account sharing and abuse, answer your messages, and meet our legal and accounting obligations. We use your information only for these purposes."]],
      ["Where it is stored and who processes it", [
        "Our servers and database are on Amazon Web Services in Canada (Montreal region). Your account, progress and purchases are stored there. The one exception is the AI study coach: the question you type, with our study material, is sent to Anthropic in the United States to write the answer. We send no name, email or account number with it, and we do not store the conversation. Anthropic does not use these questions to train its models.",
        "We rely on these service providers, each bound to protect your information: Amazon Web Services (hosting, sign-in), Anthropic (AI study coach), Stripe and PayPal (web payments), Apple, Google and RevenueCat (in-app purchases), and Google and Facebook (if you choose to sign in with them). Some of them may process information outside Canada, for example in the United States, where it may be accessible to authorities under local law.",
      ]],
      ["How long we keep it", ["Account and study data: until you delete your account. Purchase records: 7 years, for tax purposes. Server logs: 30 days. Device entries: removed after 30 days without use. Free trial: if you used it, we keep a one-way coded (hashed) form of your email after your account is deleted, so the trial can't be used twice; it can't be turned back into your email. Backups: up to 35 days."]],
      ["Your rights", [
        `You can access, correct or delete your information, and withdraw your consent, at any time. Delete your account in the app (Settings → Delete account) or see <a href="${L.deletion}">how to delete your data</a>. For anything else, write to ${m}. We answer within 30 days.`,
        "If you are not satisfied with our answer, you can complain to the Office of the Privacy Commissioner of Canada (priv.gc.ca) or, in Quebec, the Commission d’accès à l’information (cai.gouv.qc.ca).",
      ]],
      ["Security", ["Information is encrypted in transit and stored with access restricted to what each part of the service needs. Administrator access requires two-factor authentication. No system is perfectly secure; if a breach puts you at risk, we will tell you and the Privacy Commissioner as the law requires."]],
      ["Children", ["The service is not directed to children under 13."]],
      ["Changes", ["We will post any change on this page with a new date. If a change is significant, we will tell you in the app or by email before it applies."]],
    ]],
    terms: ["Terms of use", [
      ["Agreement", [`By using True North Pass you agree to these terms. The service is operated by ${op}. (“we”). Contact: ${m}.`]],
      ["An independent study tool", ["We are not affiliated with or endorsed by the Government of Canada or Immigration, Refugees and Citizenship Canada (IRCC). Our study notes and questions are our own work, based on the official guide Discover Canada. We cannot guarantee that you will pass the test. For official information, see canada.ca."]],
      ["Your account", ["Give a valid email address and keep your sign-in secure. An account is for one person."]],
      ["Free and Premium", [
        "Part of the service is free. Premium is a one-time payment that gives access for 12 months from the purchase date. It does not renew automatically. If you buy again before it ends, the 12 months are added to your current end date.",
        "Premium can be used on up to 3 devices at a time. You can remove a device in Settings. Prices are in Canadian dollars, as shown before you pay.",
      ]],
      ["Refunds", [
        `If you are not satisfied, write to ${m} within ${days} days of your purchase and we will refund it in full. No questions asked. Premium ends when the refund is made.`,
        "Purchases made in the App Store or Google Play are refunded by Apple or Google, under their own policies.",
      ]],
      ["Acceptable use", ["Don’t share your account, resell access, copy or republish our questions and notes, use automated tools to collect content, try to get around Premium or the device limit, or interfere with the service. We may suspend an account that breaks these rules."]],
      ["AI study coach", ["The coach answers from our lessons and the study guide, but it can make mistakes. Check important points in Discover Canada. The coach does not give legal or immigration advice."]],
      ["Content", ["The app’s text, questions, design and code belong to us or our licensors. Discover Canada is published by IRCC; quotes and facts from it remain theirs."]],
      ["Changes to the service", ["We may improve, change or stop parts of the service. If we stop offering Premium while yours is active, we will refund the unused part."]],
      ["Liability", ["We provide the service as it is. To the extent the law allows, our total liability is limited to the amount you paid us in the last 12 months. Nothing in these terms limits rights you have under consumer protection laws that cannot be waived."]],
      ["Law", [`These terms are governed by the laws of ${prov} and the federal laws of Canada that apply there.`]],
      ["Changes to these terms", ["We will post any change on this page with a new date and tell you in the app if it is significant."]],
    ]],
    deletion: ["How to delete your data", [
      ["In the app", ["Open <b>Settings → Delete account</b> and confirm. This deletes your account and your data right away."]],
      ["By email", [`Or write to ${m} from the email address on your account, with the subject “Delete my data”. We confirm within 30 days.`]],
      ["What is deleted", ["Your account, sign-in links to Google or Facebook, progress, settings, devices and AI coach usage. Purchase records are kept for 7 years because tax law requires it, then deleted."]],
      ["If you signed in with Facebook", ["You can also remove our app from Facebook: Settings & privacy → Settings → Apps and websites → True North Pass → Remove. This stops Facebook sharing your information with us; to delete what we already have, use one of the options above."]],
      ["Purchases in the App Store or Google Play", ["Deleting your account does not cancel or refund a store purchase. Those are managed in your Apple or Google account."]],
    ]],
  };
  return {
    privacy: ["Politique de confidentialité", [
      ["Qui nous sommes", [`True North Pass (le site Web, l’application Web et les applications mobiles) est exploité par ${op}. Pour toute question sur vos renseignements personnels : ${m}. ${op}. est la personne responsable de la protection des renseignements personnels.`]],
      ["Ce que nous recueillons", [
        "<b>Votre compte.</b> Votre adresse courriel. Si vous vous connectez avec Google ou Facebook, nous recevons votre nom et votre courriel, jamais votre mot de passe.",
        "<b>Vos études.</b> Vos réponses, résultats, progrès, réglages, date d’examen et province. Ces données restent sur votre appareil. Si vous avez Premium, elles sont aussi enregistrées sur nos serveurs pour se synchroniser entre vos appareils.",
        "<b>Achats.</b> Le montant, la date, le type de paiement, le numéro de transaction et le courriel. Les données de carte et de compte bancaire sont traitées par Stripe, PayPal, Apple ou Google. Nous ne les voyons ni ne les conservons jamais.",
        "<b>Appareils.</b> Premium fonctionne sur 3 appareils au maximum. Pour cela, chaque appareil reçoit un identifiant aléatoire et un nom comme « Chrome · Windows », avec la date de dernière utilisation.",
        "<b>Assistant d’étude IA.</b> Les questions que vous écrivez à l’assistant sont envoyées à un modèle d’IA pour rédiger la réponse. Nous comptons le nombre de questions posées. Nous ne conservons pas les conversations.",
        "<b>Comment vous nous avez trouvés.</b> Si vous êtes arrivé par un lien portant un nom de campagne (par exemple ?src=telegram), votre navigateur retient ce nom et nous l’enregistrons avec votre compte à l’inscription. Il sert uniquement à compter quels endroits nous amènent des clients.",
        "<b>Données techniques.</b> Nos serveurs conservent les journaux d’erreurs pendant 30 jours. Votre adresse IP est traitée par notre hébergeur pour la sécurité et pour limiter les abus.",
      ]],
      ["Ce que nous ne faisons pas", ["Nous n’affichons pas de publicité, nous ne vendons ni ne louons de renseignements personnels, et nous n’utilisons pas de traceurs publicitaires ni d’outils d’analyse qui vous suivent d’un site à l’autre."]],
      ["Témoins et stockage sur votre appareil", ["Nous utilisons un petit témoin (« app ») pour nous souvenir que vous avez configuré l’application, et le stockage de votre navigateur pour conserver vos réglages, vos progrès et votre connexion. Nos polices de caractères sont servies par notre propre site : le visiter ne contacte ni Google ni aucun autre tiers."]],
      ["Pourquoi nous les utilisons", ["Pour fournir le service et votre compte, activer et suivre Premium, traiter les paiements et remboursements, synchroniser vos progrès, prévenir le partage de comptes et les abus, répondre à vos messages et respecter nos obligations légales et comptables. Nous n’utilisons vos renseignements qu’à ces fins."]],
      ["Où ils sont conservés et qui les traite", [
        "Nos serveurs et notre base de données sont chez Amazon Web Services au Canada (région de Montréal). Votre compte, vos progrès et vos achats y sont conservés. La seule exception est l’assistant d’étude IA : la question que vous écrivez, avec notre matériel d’étude, est envoyée à Anthropic aux États-Unis pour rédiger la réponse. Nous n’y joignons ni nom, ni courriel, ni numéro de compte, et nous ne conservons pas la conversation. Anthropic n’utilise pas ces questions pour entraîner ses modèles.",
        "Nous faisons appel à ces fournisseurs, tenus de protéger vos renseignements : Amazon Web Services (hébergement, connexion), Anthropic (assistant d’étude IA), Stripe et PayPal (paiements Web), Apple, Google et RevenueCat (achats intégrés), ainsi que Google et Facebook (si vous choisissez de vous connecter avec eux). Certains peuvent traiter des renseignements à l’extérieur du Canada, par exemple aux États-Unis, où les autorités peuvent y avoir accès selon les lois locales.",
      ]],
      ["Durée de conservation", ["Compte et données d’étude : jusqu’à la suppression de votre compte. Dossiers d’achat : 7 ans, pour des raisons fiscales. Journaux des serveurs : 30 jours. Appareils : retirés après 30 jours sans utilisation. Essai gratuit : si vous l’avez utilisé, nous gardons une forme codée à sens unique (hachée) de votre courriel après la suppression de votre compte, pour que l’essai ne serve qu’une fois; elle ne permet pas de retrouver votre courriel. Sauvegardes : jusqu’à 35 jours."]],
      ["Vos droits", [
        `Vous pouvez en tout temps accéder à vos renseignements, les faire corriger ou supprimer, et retirer votre consentement. Supprimez votre compte dans l’application (Réglages → Supprimer le compte) ou consultez <a href="${L.deletion}">comment supprimer vos données</a>. Pour toute autre demande, écrivez à ${m}. Nous répondons dans un délai de 30 jours.`,
        "Si notre réponse ne vous satisfait pas, vous pouvez porter plainte auprès du Commissariat à la protection de la vie privée du Canada (priv.gc.ca) ou, au Québec, de la Commission d’accès à l’information (cai.gouv.qc.ca).",
      ]],
      ["Sécurité", ["Les renseignements sont chiffrés pendant leur transmission et conservés avec un accès limité à ce dont chaque partie du service a besoin. L’accès administrateur exige une authentification à deux facteurs. Aucun système n’est parfaitement sûr; si un incident vous expose à un risque, nous vous en informerons, ainsi que le Commissariat, comme la loi l’exige."]],
      ["Enfants", ["Le service ne s’adresse pas aux enfants de moins de 13 ans."]],
      ["Modifications", ["Toute modification sera publiée sur cette page avec une nouvelle date. Si elle est importante, nous vous en informerons dans l’application ou par courriel avant son entrée en vigueur."]],
    ]],
    terms: ["Conditions d’utilisation", [
      ["Acceptation", [`En utilisant True North Pass, vous acceptez ces conditions. Le service est exploité par ${op}. (« nous »). Contact : ${m}.`]],
      ["Un outil d’étude indépendant", ["Nous ne sommes ni affiliés ni approuvés par le gouvernement du Canada ou Immigration, Réfugiés et Citoyenneté Canada (IRCC). Nos notes d’étude et nos questions sont des œuvres originales fondées sur le guide officiel Découvrir le Canada. Nous ne pouvons pas garantir votre réussite à l’examen. Pour l’information officielle, consultez canada.ca."]],
      ["Votre compte", ["Fournissez une adresse courriel valide et protégez votre connexion. Un compte est destiné à une seule personne."]],
      ["Gratuit et Premium", [
        "Une partie du service est gratuite. Premium est un paiement unique qui donne accès pendant 12 mois à compter de la date d’achat. Il ne se renouvelle pas automatiquement. Si vous l’achetez de nouveau avant la fin, les 12 mois s’ajoutent à votre date de fin actuelle.",
        "Premium peut être utilisé sur 3 appareils à la fois au maximum. Vous pouvez retirer un appareil dans les Réglages. Les prix sont en dollars canadiens, tels qu’affichés avant le paiement.",
      ]],
      ["Remboursements", [
        `Si vous n’êtes pas satisfait, écrivez à ${m} dans les ${days} jours suivant votre achat et nous vous rembourserons entièrement, sans poser de questions. Premium prend fin au moment du remboursement.`,
        "Les achats faits dans l’App Store ou Google Play sont remboursés par Apple ou Google, selon leurs propres politiques.",
      ]],
      ["Utilisation acceptable", ["Ne partagez pas votre compte, ne revendez pas l’accès, ne copiez ni ne republiez nos questions et nos notes, n’utilisez pas d’outils automatisés pour recueillir le contenu, n’essayez pas de contourner Premium ou la limite d’appareils et ne nuisez pas au service. Nous pouvons suspendre un compte qui enfreint ces règles."]],
      ["Assistant d’étude IA", ["L’assistant répond à partir de nos leçons et du guide d’étude, mais il peut se tromper. Vérifiez les points importants dans Découvrir le Canada. L’assistant ne donne pas de conseils juridiques ni en immigration."]],
      ["Contenu", ["Les textes, questions, éléments graphiques et le code de l’application nous appartiennent ou appartiennent à nos concédants. Découvrir le Canada est publié par IRCC; les citations et faits qui en proviennent lui appartiennent."]],
      ["Changements au service", ["Nous pouvons améliorer, modifier ou cesser certaines parties du service. Si nous cessons d’offrir Premium pendant que le vôtre est actif, nous rembourserons la partie non utilisée."]],
      ["Responsabilité", ["Nous fournissons le service tel quel. Dans la mesure permise par la loi, notre responsabilité totale se limite au montant que vous nous avez payé au cours des 12 derniers mois. Rien dans ces conditions ne limite les droits que vous accordent les lois sur la protection du consommateur auxquels on ne peut renoncer."]],
      ["Loi applicable", [`Ces conditions sont régies par les lois de ${prov} et par les lois fédérales du Canada qui s’y appliquent.`]],
      ["Modification des conditions", ["Toute modification sera publiée sur cette page avec une nouvelle date, et nous vous en informerons dans l’application si elle est importante."]],
    ]],
    deletion: ["Comment supprimer vos données", [
      ["Dans l’application", ["Ouvrez <b>Réglages → Supprimer le compte</b> et confirmez. Votre compte et vos données sont supprimés immédiatement."]],
      ["Par courriel", [`Ou écrivez à ${m} à partir de l’adresse de votre compte, avec l’objet « Supprimer mes données ». Nous confirmons dans un délai de 30 jours.`]],
      ["Ce qui est supprimé", ["Votre compte, les liens de connexion avec Google ou Facebook, vos progrès, vos réglages, vos appareils et l’utilisation de l’assistant IA. Les dossiers d’achat sont conservés 7 ans parce que la loi fiscale l’exige, puis supprimés."]],
      ["Si vous vous êtes connecté avec Facebook", ["Vous pouvez aussi retirer notre application de Facebook : Paramètres et confidentialité → Paramètres → Applications et sites Web → True North Pass → Supprimer. Facebook cesse alors de nous transmettre vos renseignements; pour supprimer ceux que nous avons déjà, utilisez l’une des options ci-dessus."]],
      ["Achats dans l’App Store ou Google Play", ["Supprimer votre compte n’annule ni ne rembourse un achat fait dans une boutique. Ces achats se gèrent dans votre compte Apple ou Google."]],
    ]],
  };
}

export function legalPages({ S, CSS, esc, leaf, appUrl }) {
  if (!legalReady) return [];
  const out = [];
  for (const lang of ["en", "fr"]) {
    const t = S[lang], L = LEGAL[lang], O = LEGAL[t.other], d = docs(lang);
    for (const key of ["privacy", "terms", "deletion"]) {
      const [title, sections] = d[key];
      const date = new Date(cfg.effective + "T12:00:00").toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric" });
      out.push([L[key], `<!doctype html>
<html lang="${t.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} | ${t.brand}</title>
<link rel="canonical" href="${appUrl}${L[key]}">
<link rel="alternate" hreflang="en-CA" href="${appUrl}${LEGAL.en[key]}">
<link rel="alternate" hreflang="fr-CA" href="${appUrl}${LEGAL.fr[key]}">
<meta name="theme-color" content="#08111F">
<link rel="icon" href="/favicon.ico">
<link rel="preload" href="/landing/fonts/dmsans.woff" as="font" type="font/woff" crossorigin>
<link rel="preload" href="/landing/fonts/archivoblack.woff" as="font" type="font/woff" crossorigin>
<style>${CSS}
.legal{max-width:720px;padding:24px 0 80px}
.legal h1{font-size:clamp(34px,5vw,52px);margin-bottom:8px}
.legal .date{color:var(--slate);margin:0 0 36px}
.legal h2{font-size:22px;letter-spacing:-.01em;margin:36px 0 10px}
.legal p{margin:0 0 12px}
.legal a{color:var(--maple)}
.legal nav{display:flex;gap:18px;flex-wrap:wrap;margin-top:48px;padding-top:20px;border-top:1px solid var(--frost)}
</style>
</head>
<body>
<header><div class="wrap">
  <a class="brand" href="${t.path}">${leaf}<span class="bt"><b>${t.brand}</b><small>${t.tagShort ?? t.tag}</small></span></a>
  <nav><a class="lang" href="${O[key]}" hreflang="${t.other}" lang="${t.other}">${t.otherName}</a></nav>
</div></header>
<main id="main" class="day"><div class="wrap"><article class="legal">
  <h1>${esc(title)}</h1>
  <p class="date">${L.updated} : ${date}</p>
  ${sections.map(([h, ps]) => `<h2>${esc(h)}</h2>${ps.map((p) => `<p>${p}</p>`).join("")}`).join("\n  ")}
  <nav><a href="${L.privacy}">${L.privacyNav}</a><a href="${L.terms}">${L.termsNav}</a><a href="${L.deletion}">${L.deletionNav}</a><a href="${t.path}">${t.home}</a></nav>
</article></div></main>
</body>
</html>
`.replace(`${L.updated} : `, lang === "fr" ? `${L.updated} : ` : `${L.updated}: `)]);
    }
  }
  return out;
}
