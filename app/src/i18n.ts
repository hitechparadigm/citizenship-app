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
    premium: "Premium", unlock: "Unlock everything", oneTime: "one-time payment · 12 months of access, no auto-renewal",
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
    payCard: "Pay with card", payPaypal: "Pay with PayPal", payComingSoon: "Online payment opens very soon. A discount code from us still works above.", copyLink: "Copy link", linkCopied: "Link copied", saveImage: "Save image", saveImageHint: "Instagram or Snapchat: save the image and post it, or use Share my result on your phone.", signedInAs: "Signed in as", signInWhy: "Sign in to buy Premium and keep your progress on all your devices.", quizCardTitle: "How Canadian are you?", quizCardSub: "A fun 10-question quiz to share with friends", shareResult: "Share my result", shareInvite: "Nice work! Share your result and help a friend get ready too.", sharePassed: "I passed a practice Canadian citizenship test: {n}/20 🇨🇦", sharePrivacy: "Only your score is shared, never your name or email.", textSize: "Text size", textSizeNative: "The app follows your phone’s text size (Settings → Display → Text size).", chapterWord: "Chapter", helpTitle: "Help and official sources", emailUs: "Email us", faqLink: "Frequently asked questions", officialSources: "Official sources", testInfo: "The citizenship test (IRCC)", resetProgress: "Reset my progress", resetConfirm: "This clears your answers, scores, lessons read and flashcards on every device. Your Premium stays active.", goodMorning: "Good morning", goodAfternoon: "Good afternoon", goodEvening: "Good evening", dayStreak: "day streak", readyNeed: "You need 75% to be safely ready.", weakestIs: "Weakest chapter:", statAnswered: "questions answered", statLessons: "lessons read", statExams: "practice exams", statAccuracy: "answers right", yourTest: "Your test", daysLeftShort: "days left", perDay: "Answer about {n} new questions a day to see every question once before your test.", allSeen: "You’ve seen every question. Keep reviewing your mistakes.", noDatePlan: "Set your test date to get a daily plan.", changeDate: "Change date", setDateBtn: "Set the date", minutesEst: "about {n} minutes", lastExam: "Last exam", passedW: "passed", notPassedW: "not passed", examPitch: "20 questions in 45 minutes, like the real test. Pass it three times in a row and you’re ready.", startExam: "Start an exam", chaptersTitle: "Chapters", notStarted: "not started", milestones: "Milestones", mFirstExam: "First exam passed", mChapter: "Chapter mastered", mReady: "Ready for the test", mReadyHint: "Reach 75% readiness", mStreak: "7-day study streak", mHalf: "Half the questions answered", shareW: "Share", trackTeaser: "See your readiness, chapter by chapter, and a daily plan for your test date with Premium.", practise10: "Practise 10 questions", allChapters: "All chapters", sideMore: "More", privacy: "Privacy", terms: "Terms of use", premiumUntil: "Premium until", premiumEnded: "Your Premium ended on", renewNote: "Renew now and the 12 months are added to your current end date.", devices: "Your devices", devicesIntro: "Premium works on up to 3 devices at a time. Devices you haven't used for 30 days are removed automatically.", deviceLimitTitle: "Premium is active on 3 other devices", deviceLimitMsg: "Remove one of them to use Premium here. The device you remove keeps the free version.", thisDevice: "This device", remove: "Remove", lastUsed: "last used", removeDeviceConfirm: "Premium will stop working on that device. You can add it back later if there's room.", manageDevices: "Manage devices", renew: "Renew Premium", trialCta: "Try Premium free for {n} days", trialNote: "No card needed. When the trial ends you keep the free version, and you can buy anytime.", trialSignIn: "New here? Sign in to try Premium free for {n} days, no card needed.", trialOn: "Your free trial is on", trialUntil: "Free trial until", trialBuy: "Keep Premium for 12 months", trialBuyNote: "Buying now starts your 12 months today.", buy: "Buy", signInToBuy: "Sign in to buy — your purchase works on web, iPhone and Android.",
    thanks: "Welcome to Premium!", processing: "Confirming your payment…",
    explanation: "Why", timeLeft: "left", off: "off", endsOn: "Ends", haveCode: "Have a discount code?", apply: "Apply", codeApplied: "Code applied", codeInvalid: "This code is not valid or has expired", regularPrice: "Regular price", unlockNow: "Get the offer",
    payCancelled: "Payment cancelled.", genericError: "Something went wrong. Please try again.", fQuestions: "practice questions with explanations", fExam: "Unlimited exam simulations (20 questions, 45 min)", fLessons: "lessons across every chapter, with audio", fProgress: "Progress tracking & test-readiness score", fMistakes: "Smart review of your mistakes", fOffline: "Offline mode · dark mode · reminders", fDevices: "Use it on up to 3 devices: web, iPhone and Android", demoPay: "Payments are disabled in demo mode.", secureCheckout: "Secure checkout by Stripe or PayPal. Apple Pay and Google Pay are available at checkout.", history: "History", cancel: "Cancel", off2: "Off", demoMode: "Demo mode — backend not configured.", freePlan: "Free plan", originalWork: "Study notes and questions are original works based on the official guide “Discover Canada” (IRCC).", deleteConfirm: "This permanently deletes your account and progress. Purchases made through Apple or Google are managed in your store account.", noMistakes: "No mistakes to review yet — great job!", noQuestions: "No questions available.", needed: "75% (15/20) needed to pass", answered: "answered", free: "FREE", almost: "Almost there", notConfirmed: "We couldn't confirm your payment yet. If you were charged, it will appear shortly — refresh this page or contact support.", termsPremium: "more terms with Premium", search: "Search…", exitQuiz: "Exit test?", exitQuizMsg: "Your answers in this test will be lost.",
    story: "The story", readStory: "Read the story", readLesson: "Read the lesson", storyLocked: "Continue the story with Premium",
    storyLockedDesc: "You’ve read this test’s free stories. Premium unlocks every story.",
    yourAnswer: "Your answer", rightAnswer: "Right answer", practiceNote: "You see the answer and its story after each question.",
    skip: "Skip", back: "Back", skipToTest: "Skip — take me to a free test", startStudying: "Start studying", notSure: "I don’t know yet",
    obLangQ: "Which language do you want to study in?", obLangNote: "The real test is offered in English or French. You can switch at any time.",
    obProvinceQ: "Where do you live?", obProvinceNote: "We’ll show who represents you — the test can ask about your province or territory.",
    obDateQ: "When is your test?", obDateNote: "Optional. We’ll count down the days with you.", obReminderQ: "Remind me to study every day",
    dateHint: "YYYY-MM-DD", in1w: "In about a week", in1m: "In about a month", in3m: "In 2–3 months",
    qotd: "Question of the day", streak: "day streak", streak1: "day streak", comeBack: "Come back tomorrow for a new question.",
    studyNext: "Study this next", weakChapter: "Your weakest chapter", startHere: "Start here", passLine: "Pass line 75%",
    smartTest: "Smart test", smartDesc: "20 questions: 70% from your weakest chapters, 30% review",
    notEnoughData: "Answer at least 10 questions first, so the smart test can find your weak spots.",
    freeQuiz: "free quiz", allQuestions: "all", questionsWord: "questions",
    whosWho: "Who’s who", whosWhoDesc: "The test can ask who holds these offices. Names change after elections and appointments; we keep them up to date.",
    federal: "Federal government", yourProvince: "Your province or territory", premier: "Premier", ltGov: "Lieutenant Governor", commissioner: "Commissioner",
    findMp: "Find your Member of Parliament by postal code", asOf: "Updated", chooseProvince: "Choose your province or territory", change: "Change",
    flashcards: "Flashcards", flashDesc: "Glossary terms and the questions you missed", tapToFlip: "Tap to see the answer",
    knewIt: "I knew it", again: "Review again", cardsDue: "cards to review", allCaughtUp: "All caught up! Come back tomorrow.",
    allTopics: "All", ask: "Ask the coach", fStories: "Stories behind the answers, from the official guide", coach: "Study coach", coachIntro: "Ask anything about the study guide. Answers come only from Discover Canada and our lessons.",
    coachSignIn: "Sign in to ask the coach. Free accounts get 3 questions.", coachLeftFree: "free questions left", coachLeftDay: "questions left today",
    coachLimitFree: "You’ve used your free coach questions. Premium gives you up to 50 a day.", coachLimitDay: "You’ve reached today’s limit. Come back tomorrow.",
    coachPlaceholder: "Ask a question…", send: "Send", coachThinking: "Thinking…", coachUnavailable: "The coach isn’t available right now. Please try again later.",
    coachDisclaimer: "The coach can make mistakes. Check important facts in the official guide. For your own application, see canada.ca (IRCC).",
    askAboutThis: "Ask the coach about this question", coachAboutQ: "Why is this the right answer? Help me remember it.",
    coachS1: "What are the three parts of Parliament?", coachS2: "Explain responsible government in simple words.", coachS3: "Give me a trick to remember the provinces and capitals.", retryMistakes: "Review my mistakes", retryFreeNote: "Free: retry up to", retryFreeNote2: "of the questions you missed. Premium reviews every mistake across all your tests.",
  },
  fr: {
    home: "Accueil", learn: "Étudier", tests: "Tests", progress: "Progrès", settings: "Réglages",
    hello: "Préparez votre examen de citoyenneté", daysLeft: "jours avant l'examen", setDate: "Indiquez la date de l'examen",
    freeTests: "Tests gratuits", freeNote: "3 tests complets · 20 questions · sans inscription",
    start: "Commencer", continue: "Continuer", next: "Suivant", finish: "Terminer", check: "Vérifier",
    question: "Question", of: "sur", correct: "Bonne réponse", incorrect: "Mauvaise réponse", passed: "Réussi !", failed: "Pas encore — continuez",
    score: "Score", review: "Revoir les réponses", tryAgain: "Réessayer", backHome: "Retour à l'accueil",
    premium: "Premium", unlock: "Tout débloquer", oneTime: "paiement unique · 12 mois d’accès, sans renouvellement automatique",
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
    payCard: "Payer par carte", payPaypal: "Payer avec PayPal", payComingSoon: "Le paiement en ligne ouvre très bientôt. Un code de réduction de notre part fonctionne déjà ci-dessus.", copyLink: "Copier le lien", linkCopied: "Lien copié", saveImage: "Enregistrer l’image", saveImageHint: "Instagram ou Snapchat : enregistrez l’image et publiez-la, ou utilisez Partager mon résultat sur votre téléphone.", signedInAs: "Connecté en tant que", signInWhy: "Connectez-vous pour acheter Premium et retrouver vos progrès sur tous vos appareils.", quizCardTitle: "À quel point êtes-vous canadien ?", quizCardSub: "Un quiz amusant de 10 questions à partager avec vos amis", shareResult: "Partager mon résultat", shareInvite: "Bravo ! Partagez votre résultat et aidez un ami à se préparer.", sharePassed: "J’ai réussi un examen blanc de citoyenneté canadienne : {n}/20 🇨🇦", sharePrivacy: "Seul votre résultat est partagé, jamais votre nom ni votre courriel.", textSize: "Taille du texte", textSizeNative: "L’application suit la taille du texte de votre téléphone (Réglages → Affichage → Taille du texte).", chapterWord: "Chapitre", helpTitle: "Aide et sources officielles", emailUs: "Nous écrire", faqLink: "Questions fréquentes", officialSources: "Sources officielles", testInfo: "L’examen de citoyenneté (IRCC)", resetProgress: "Réinitialiser mes progrès", resetConfirm: "Cette action efface vos réponses, résultats, leçons lues et cartes mémoire sur tous vos appareils. Votre Premium reste actif.", goodMorning: "Bonjour", goodAfternoon: "Bon après-midi", goodEvening: "Bonsoir", dayStreak: "jours de suite", readyNeed: "Il faut 75 % pour être prêt en toute confiance.", weakestIs: "Chapitre le plus faible :", statAnswered: "questions répondues", statLessons: "leçons lues", statExams: "examens blancs", statAccuracy: "bonnes réponses", yourTest: "Votre examen", daysLeftShort: "jours restants", perDay: "Répondez à environ {n} nouvelles questions par jour pour voir chaque question avant votre examen.", allSeen: "Vous avez vu toutes les questions. Continuez à revoir vos erreurs.", noDatePlan: "Indiquez la date de votre examen pour obtenir un plan quotidien.", changeDate: "Modifier la date", setDateBtn: "Indiquer la date", minutesEst: "environ {n} minutes", lastExam: "Dernier examen", passedW: "réussi", notPassedW: "non réussi", examPitch: "20 questions en 45 minutes, comme le vrai examen. Réussissez-le trois fois de suite et vous êtes prêt.", startExam: "Commencer un examen", chaptersTitle: "Chapitres", notStarted: "pas commencé", milestones: "Étapes", mFirstExam: "Premier examen réussi", mChapter: "Chapitre maîtrisé", mReady: "Prêt pour l’examen", mReadyHint: "Atteignez 75 % de préparation", mStreak: "7 jours d’étude de suite", mHalf: "La moitié des questions répondues", shareW: "Partager", trackTeaser: "Suivez votre préparation, chapitre par chapitre, avec un plan quotidien jusqu’à votre examen, grâce à Premium.", practise10: "10 questions d’entraînement", allChapters: "Tous les chapitres", sideMore: "Plus", privacy: "Confidentialité", terms: "Conditions d’utilisation", premiumUntil: "Premium jusqu’au", premiumEnded: "Votre Premium a pris fin le", renewNote: "Renouvelez maintenant : les 12 mois s’ajoutent à votre date de fin actuelle.", devices: "Vos appareils", devicesIntro: "Premium fonctionne sur 3 appareils à la fois au maximum. Les appareils inutilisés depuis 30 jours sont retirés automatiquement.", deviceLimitTitle: "Premium est déjà actif sur 3 autres appareils", deviceLimitMsg: "Retirez-en un pour utiliser Premium ici. L’appareil retiré garde la version gratuite.", thisDevice: "Cet appareil", remove: "Retirer", lastUsed: "dernière utilisation", removeDeviceConfirm: "Premium cessera de fonctionner sur cet appareil. Vous pourrez l’ajouter de nouveau plus tard s’il reste de la place.", manageDevices: "Gérer les appareils", renew: "Renouveler Premium", trialCta: "Essayer Premium gratuitement pendant {n} jours", trialNote: "Aucune carte requise. À la fin de l’essai, vous gardez la version gratuite et pouvez acheter quand vous voulez.", trialSignIn: "Nouveau ? Connectez-vous pour essayer Premium gratuitement pendant {n} jours, sans carte.", trialOn: "Votre essai gratuit est en cours", trialUntil: "Essai gratuit jusqu’au", trialBuy: "Garder Premium pendant 12 mois", trialBuyNote: "En achetant maintenant, vos 12 mois commencent aujourd’hui.", buy: "Acheter", signInToBuy: "Connectez-vous pour acheter — votre achat fonctionne sur le Web, iPhone et Android.",
    thanks: "Bienvenue dans Premium !", processing: "Confirmation du paiement…",
    explanation: "Pourquoi", timeLeft: "restantes", off: "de rabais", endsOn: "Se termine le", haveCode: "Vous avez un code promo ?", apply: "Appliquer", codeApplied: "Code appliqué", codeInvalid: "Ce code n'est pas valide ou a expiré", regularPrice: "Prix régulier", unlockNow: "Profiter de l'offre",
    payCancelled: "Paiement annulé.", genericError: "Une erreur s'est produite. Veuillez réessayer.", fQuestions: "questions d'entraînement avec explications", fExam: "Simulations d'examen illimitées (20 questions, 45 min)", fLessons: "leçons couvrant tous les chapitres, avec audio", fProgress: "Suivi des progrès et indice de préparation", fMistakes: "Révision intelligente de vos erreurs", fOffline: "Mode hors ligne · mode sombre · rappels", fDevices: "Jusqu’à 3 appareils : Web, iPhone et Android", demoPay: "Les paiements sont désactivés en mode démo.", secureCheckout: "Paiement sécurisé par Stripe ou PayPal. Apple Pay et Google Pay sont offerts au moment du paiement.", history: "Historique", cancel: "Annuler", off2: "Désactivé", demoMode: "Mode démo — serveur non configuré.", freePlan: "Forfait gratuit", originalWork: "Les notes d'étude et les questions sont des œuvres originales fondées sur le guide officiel « Découvrir le Canada » (IRCC).", deleteConfirm: "Cette action supprime définitivement votre compte et vos progrès. Les achats faits par Apple ou Google se gèrent dans votre compte de la boutique.", noMistakes: "Aucune erreur à revoir pour l'instant — bravo!", noQuestions: "Aucune question disponible.", needed: "75 % (15/20) requis pour réussir", answered: "répondues", free: "GRATUIT", almost: "Presque terminé", notConfirmed: "Nous n'avons pas encore pu confirmer votre paiement. Si vous avez été débité, il apparaîtra sous peu — actualisez la page ou contactez le soutien.", termsPremium: "autres termes avec Premium", search: "Rechercher…", exitQuiz: "Quitter le test ?", exitQuizMsg: "Vos réponses seront perdues.",
    story: "L’histoire", readStory: "Lire l’histoire", readLesson: "Lire la leçon", storyLocked: "Lire la suite avec Premium",
    storyLockedDesc: "Vous avez lu les histoires gratuites de ce test. Premium débloque toutes les histoires.",
    yourAnswer: "Votre réponse", rightAnswer: "Bonne réponse", practiceNote: "La réponse et son histoire s’affichent après chaque question.",
    skip: "Passer", back: "Retour", skipToTest: "Passer — aller à un test gratuit", startStudying: "Commencer à étudier", notSure: "Je ne sais pas encore",
    obLangQ: "Dans quelle langue voulez-vous étudier?", obLangNote: "Le vrai examen est offert en français ou en anglais. Vous pouvez changer en tout temps.",
    obProvinceQ: "Où habitez-vous?", obProvinceNote: "Nous vous montrerons qui vous représente : l’examen peut porter sur votre province ou territoire.",
    obDateQ: "Quand passez-vous l’examen?", obDateNote: "Facultatif. Nous compterons les jours avec vous.", obReminderQ: "Me rappeler d’étudier chaque jour",
    dateHint: "AAAA-MM-JJ", in1w: "Dans environ une semaine", in1m: "Dans environ un mois", in3m: "Dans 2 ou 3 mois",
    qotd: "Question du jour", streak: "jours de suite", streak1: "jour de suite", comeBack: "Revenez demain pour une nouvelle question.",
    studyNext: "À étudier ensuite", weakChapter: "Votre chapitre le plus faible", startHere: "Commencer ici", passLine: "Seuil de réussite 75 %",
    smartTest: "Test intelligent", smartDesc: "20 questions : 70 % de vos chapitres faibles, 30 % de révision",
    notEnoughData: "Répondez d’abord à au moins 10 questions pour que le test intelligent repère vos points faibles.",
    freeQuiz: "quiz gratuit", allQuestions: "toutes", questionsWord: "questions",
    whosWho: "Qui est qui", whosWhoDesc: "L’examen peut demander qui occupe ces fonctions. Les noms changent après les élections et les nominations; nous les tenons à jour.",
    federal: "Gouvernement fédéral", yourProvince: "Votre province ou territoire", premier: "Premier ministre", ltGov: "Lieutenant-gouverneur", commissioner: "Commissaire",
    findMp: "Trouver votre député avec votre code postal", asOf: "Mis à jour", chooseProvince: "Choisissez votre province ou territoire", change: "Changer",
    flashcards: "Cartes mémoire", flashDesc: "Termes du glossaire et questions manquées", tapToFlip: "Touchez pour voir la réponse",
    knewIt: "Je savais", again: "À revoir", cardsDue: "cartes à revoir", allCaughtUp: "Tout est à jour! Revenez demain.",
    allTopics: "Tout", ask: "Demander à l’assistant", fStories: "Les histoires derrière les réponses, tirées du guide officiel", coach: "Assistant d’étude", coachIntro: "Posez vos questions sur le guide d’étude. Les réponses viennent uniquement de Découvrir le Canada et de nos leçons.",
    coachSignIn: "Connectez-vous pour poser une question à l’assistant. Les comptes gratuits ont droit à 3 questions.", coachLeftFree: "questions gratuites restantes", coachLeftDay: "questions restantes aujourd’hui",
    coachLimitFree: "Vous avez utilisé vos questions gratuites. Premium vous en offre jusqu’à 50 par jour.", coachLimitDay: "Vous avez atteint la limite d’aujourd’hui. Revenez demain.",
    coachPlaceholder: "Posez une question…", send: "Envoyer", coachThinking: "Réflexion…", coachUnavailable: "L’assistant n’est pas disponible pour le moment. Réessayez plus tard.",
    coachDisclaimer: "L’assistant peut se tromper. Vérifiez les faits importants dans le guide officiel. Pour votre propre demande, consultez canada.ca (IRCC).",
    askAboutThis: "Demander à l’assistant", coachAboutQ: "Pourquoi est-ce la bonne réponse? Aidez-moi à la retenir.",
    coachS1: "Quelles sont les trois composantes du Parlement?", coachS2: "Expliquez le gouvernement responsable en mots simples.", coachS3: "Donnez-moi un truc pour retenir les provinces et leurs capitales.", retryMistakes: "Revoir mes erreurs", retryFreeNote: "Gratuit : reprenez jusqu’à", retryFreeNote2: "des questions manquées. Premium révise toutes vos erreurs, dans tous vos tests.",
  },
  uk: {
    home: "Головна", learn: "Навчання", tests: "Тести", progress: "Прогрес", settings: "Налаштування",
    hello: "Підготуйтеся до тесту на громадянство", daysLeft: "днів до тесту", setDate: "Вкажіть дату тесту",
    freeTests: "Безкоштовні тести", freeNote: "3 повні тести · по 20 питань · без реєстрації",
    start: "Почати", continue: "Продовжити", next: "Далі", finish: "Завершити", check: "Перевірити",
    question: "Питання", of: "з", correct: "Правильно", incorrect: "Неправильно", passed: "Ви склали!", failed: "Ще не склали — продовжуйте",
    score: "Результат", review: "Переглянути відповіді", tryAgain: "Спробувати ще", backHome: "На головну",
    premium: "Преміум", unlock: "Відкрити все", oneTime: "одноразова оплата · 12 місяців доступу, без автоподовження",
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
    payCard: "Оплатити карткою", payPaypal: "Оплатити через PayPal", payComingSoon: "Онлайн-оплата відкриється найближчим часом. Код знижки від нас уже працює вище.", copyLink: "Скопіювати посилання", linkCopied: "Посилання скопійовано", signedInAs: "Ви увійшли як", shareResult: "Поділитися результатом", textSize: "Розмір тексту", chapterWord: "Розділ", helpTitle: "Довідка та офіційні джерела", emailUs: "Написати нам", resetProgress: "Скинути прогрес", goodMorning: "Доброго ранку", goodAfternoon: "Доброго дня", goodEvening: "Доброго вечора", dayStreak: "днів поспіль", yourTest: "Ваш тест", daysLeftShort: "днів лишилося", chaptersTitle: "Розділи", milestones: "Досягнення", shareW: "Поділитися", startExam: "Почати іспит", practise10: "10 питань для практики", allChapters: "Усі розділи", sideMore: "Більше", privacy: "Конфіденційність", terms: "Умови використання", fDevices: "До 3 пристроїв: веб, iPhone і Android", premiumUntil: "Преміум до", premiumEnded: "Ваш Преміум закінчився", renewNote: "Подовжте зараз — 12 місяців додадуться до поточної дати завершення.", devices: "Ваші пристрої", devicesIntro: "Преміум працює щонайбільше на 3 пристроях одночасно. Пристрої, якими не користувалися 30 днів, видаляються автоматично.", deviceLimitTitle: "Преміум уже активний на 3 інших пристроях", deviceLimitMsg: "Видаліть один із них, щоб користуватися Преміум тут. Видалений пристрій залишиться з безкоштовною версією.", thisDevice: "Цей пристрій", remove: "Видалити", lastUsed: "востаннє", removeDeviceConfirm: "Преміум перестане працювати на тому пристрої. Ви зможете додати його знову пізніше, якщо буде місце.", manageDevices: "Керувати пристроями", renew: "Подовжити Преміум", buy: "Купити", signInToBuy: "Увійдіть, щоб купити — покупка працює на вебі, iPhone та Android.",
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
