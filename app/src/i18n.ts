// UI strings. Content (questions/lessons) is stored as { en, fr, ... } and edited in the admin panel.
//
// Language selection (best → fallback):
//   1. the user's explicit choice in Settings (stored on the device)
//   2. the phone / browser language list (expo-localization → iOS/Android settings, navigator.languages on web)
//   3. English
// Adding a language = add its strings below + add the code to ENABLED_LANGS + translate content in the admin panel.
import { getLocales } from "expo-localization";

export type Lang = "en" | "fr" | "uk";
export const ENABLED_LANGS: Lang[] = ["en", "fr"];   // "uk" strings exist but are not offered yet
export type Localized = Partial<Record<Lang, string>>;

const strings = {
  en: {
    home: "Home", learn: "Learn", tests: "Tests", progress: "Progress", settings: "Settings",
    hello: "Get ready for your citizenship test", daysLeft: "days to your test", setDate: "Set your test date",
    freeTests: "Free practice tests", freeNote: "3 full tests · 20 questions each · no sign-up",
    start: "Start", continue: "Continue", next: "Next", finish: "Finish", check: "Check answer",
    question: "Question", of: "of", correct: "Correct", incorrect: "Incorrect", passed: "You passed!", failed: "Not yet — keep going",
    score: "Score", review: "Review answers", tryAgain: "Try again", backHome: "Back to home",
    premium: "Premium", unlock: "Unlock everything", oneTime: "one-time payment · lifetime access",
    locked: "Premium", mockTest: "Exam simulator", mockDesc: "20 random questions, 45-minute timer, just like the real test",
    chapterPractice: "Practice by chapter", mistakes: "Review my mistakes", mistakesDesc: "Questions you got wrong",
    marathon: "All questions", marathonDesc: "Work through the full question bank",
    lessons: "lessons", listen: "Listen", stop: "Stop", markDone: "Mark as done", done: "Done", practiceChapter: "Practice this chapter",
    progressLocked: "Track your progress with Premium", progressLockedDesc: "Your free test results aren't saved. Premium saves every attempt, shows your weak chapters and builds tests from your mistakes.",
    readiness: "Test readiness", attempts: "Attempts", avgScore: "Average score", passedTests: "Passed",
    language: "Language", auto: "Automatic", theme: "Appearance", system: "System", light: "Light", dark: "Dark",
    testDate: "Test date", reminders: "Daily study reminder", account: "Account", signIn: "Sign in / create account", signOut: "Sign out",
    restore: "Restore purchases", deleteAccount: "Delete account", glossary: "Glossary", officialGuide: "Official Discover Canada guide",
    disclaimer: "Independent study app. Not affiliated with or endorsed by the Government of Canada.",
    payCard: "Pay with card", payPaypal: "Pay with PayPal", buy: "Buy", signInToBuy: "Sign in to buy — your purchase works on web, iPhone and Android.",
    thanks: "Welcome to Premium!", processing: "Confirming your payment…",
    explanation: "Why", timeLeft: "left", off: "off", endsOn: "Ends", haveCode: "Have a discount code?", apply: "Apply", codeApplied: "Code applied", codeInvalid: "This code is not valid or has expired", regularPrice: "Regular price", unlockNow: "Get the offer", exitQuiz: "Exit test?", exitQuizMsg: "Your answers in this test will be lost.",
  },
  fr: {
    home: "Accueil", learn: "Étudier", tests: "Tests", progress: "Progrès", settings: "Réglages",
    hello: "Préparez votre examen de citoyenneté", daysLeft: "jours avant l'examen", setDate: "Indiquez la date de l'examen",
    freeTests: "Tests gratuits", freeNote: "3 tests complets · 20 questions · sans inscription",
    start: "Commencer", continue: "Continuer", next: "Suivant", finish: "Terminer", check: "Vérifier",
    question: "Question", of: "sur", correct: "Bonne réponse", incorrect: "Mauvaise réponse", passed: "Réussi !", failed: "Pas encore — continuez",
    score: "Score", review: "Revoir les réponses", tryAgain: "Réessayer", backHome: "Retour à l'accueil",
    premium: "Premium", unlock: "Tout débloquer", oneTime: "paiement unique · accès à vie",
    locked: "Premium", mockTest: "Simulateur d'examen", mockDesc: "20 questions aléatoires, 45 minutes, comme le vrai test",
    chapterPractice: "Pratique par chapitre", mistakes: "Revoir mes erreurs", mistakesDesc: "Questions manquées",
    marathon: "Toutes les questions", marathonDesc: "Parcourez toute la banque de questions",
    lessons: "leçons", listen: "Écouter", stop: "Arrêter", markDone: "Marquer comme lu", done: "Lu", practiceChapter: "Pratiquer ce chapitre",
    progressLocked: "Suivez vos progrès avec Premium", progressLockedDesc: "Les résultats des tests gratuits ne sont pas enregistrés. Premium enregistre chaque tentative et cible vos points faibles.",
    readiness: "Préparation", attempts: "Tentatives", avgScore: "Score moyen", passedTests: "Réussis",
    language: "Langue", auto: "Automatique", theme: "Apparence", system: "Système", light: "Clair", dark: "Sombre",
    testDate: "Date de l'examen", reminders: "Rappel quotidien", account: "Compte", signIn: "Se connecter / créer un compte", signOut: "Se déconnecter",
    restore: "Restaurer les achats", deleteAccount: "Supprimer le compte", glossary: "Glossaire", officialGuide: "Guide officiel Découvrir le Canada",
    disclaimer: "Application d'étude indépendante, non affiliée au gouvernement du Canada.",
    payCard: "Payer par carte", payPaypal: "Payer avec PayPal", buy: "Acheter", signInToBuy: "Connectez-vous pour acheter — votre achat fonctionne sur le Web, iPhone et Android.",
    thanks: "Bienvenue dans Premium !", processing: "Confirmation du paiement…",
    explanation: "Pourquoi", timeLeft: "restantes", off: "de rabais", endsOn: "Se termine le", haveCode: "Vous avez un code promo ?", apply: "Appliquer", codeApplied: "Code appliqué", codeInvalid: "Ce code n'est pas valide ou a expiré", regularPrice: "Prix régulier", unlockNow: "Profiter de l'offre", exitQuiz: "Quitter le test ?", exitQuizMsg: "Vos réponses seront perdues.",
  },
  uk: {
    home: "Головна", learn: "Навчання", tests: "Тести", progress: "Прогрес", settings: "Налаштування",
    hello: "Підготуйтеся до тесту на громадянство", daysLeft: "днів до тесту", setDate: "Вкажіть дату тесту",
    freeTests: "Безкоштовні тести", freeNote: "3 повні тести · по 20 питань · без реєстрації",
    start: "Почати", continue: "Продовжити", next: "Далі", finish: "Завершити", check: "Перевірити",
    question: "Питання", of: "з", correct: "Правильно", incorrect: "Неправильно", passed: "Ви склали!", failed: "Ще не склали — продовжуйте",
    score: "Результат", review: "Переглянути відповіді", tryAgain: "Спробувати ще", backHome: "На головну",
    premium: "Преміум", unlock: "Відкрити все", oneTime: "одноразова оплата · доступ назавжди",
    locked: "Преміум", mockTest: "Симулятор іспиту", mockDesc: "20 випадкових питань, 45 хвилин — як на справжньому тесті",
    chapterPractice: "Практика за розділами", mistakes: "Мої помилки", mistakesDesc: "Питання, на які ви відповіли неправильно",
    marathon: "Усі питання", marathonDesc: "Пройдіть увесь банк питань",
    lessons: "уроків", listen: "Слухати", stop: "Стоп", markDone: "Позначити як прочитане", done: "Прочитано", practiceChapter: "Практикувати цей розділ",
    progressLocked: "Відстежуйте прогрес із Преміум", progressLockedDesc: "Результати безкоштовних тестів не зберігаються. Преміум зберігає кожну спробу, показує слабкі розділи та створює тести з ваших помилок.",
    readiness: "Готовність", attempts: "Спроби", avgScore: "Середній бал", passedTests: "Складено",
    language: "Мова", auto: "Автоматично", theme: "Вигляд", system: "Системний", light: "Світлий", dark: "Темний",
    testDate: "Дата тесту", reminders: "Щоденне нагадування", account: "Обліковий запис", signIn: "Увійти / зареєструватися", signOut: "Вийти",
    restore: "Відновити покупки", deleteAccount: "Видалити обліковий запис", glossary: "Словник", officialGuide: "Офіційний посібник Discover Canada",
    disclaimer: "Незалежний навчальний застосунок. Не пов'язаний з урядом Канади.",
    payCard: "Оплатити карткою", payPaypal: "Оплатити через PayPal", buy: "Купити", signInToBuy: "Увійдіть, щоб купити — покупка працює на вебі, iPhone та Android.",
    thanks: "Ласкаво просимо до Преміум!", processing: "Підтверджуємо оплату…",
    explanation: "Чому", timeLeft: "залишилось", off: "знижка", endsOn: "До", haveCode: "Маєте промокод?", apply: "Застосувати", codeApplied: "Код застосовано", codeInvalid: "Код недійсний або прострочений", regularPrice: "Звичайна ціна", unlockNow: "Скористатися", exitQuiz: "Вийти з тесту?", exitQuizMsg: "Ваші відповіді буде втрачено.",
  },
} as const;

export type Key = keyof typeof strings.en;

export function translate(lang: Lang, key: Key): string {
  return (strings as any)[lang]?.[key] ?? strings.en[key];
}

/** Pick the user's language from localized content, falling back to English. */
export function L(v: Localized | undefined, lang: Lang): string {
  if (!v) return "";
  return v[lang] || v.en || "";
}

const LABELS: Record<Lang, string> = { en: "English", fr: "Français", uk: "Українська" };
export const languages = ENABLED_LANGS.map((code) => ({ code, label: LABELS[code] }));

/** First device language we support (device order = user's preference order), else English. */
export function detectLang(locales = safeLocales()): Lang {
  for (const l of locales) {
    const code = (l.languageCode ?? l.languageTag?.split("-")[0] ?? "").toLowerCase() as Lang;
    if (ENABLED_LANGS.includes(code)) return code;
  }
  return "en";
}
function safeLocales() { try { return getLocales(); } catch { return []; } }

/** BCP-47 tag for dates, numbers, speech and payment pages — Canadian variants. */
export const localeTag = (lang: Lang) => `${lang}-CA`;
