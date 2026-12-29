import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink, List, Mail, Printer, ShieldCheck, X } from 'lucide-react';

interface SectionDef {
  id: string;
  num: string;
  title: string;
}

const SECTIONS: SectionDef[] = [
  { id: 'objet', num: '01', title: 'Objet et champ d’application' },
  { id: 'donnees', num: '02', title: 'Données collectées' },
  { id: 'finalites', num: '03', title: 'Finalités et bases légales' },
  { id: 'google-api', num: '04', title: 'Données Google & conformité API' },
  { id: 'securite', num: '05', title: 'Sécurité et cloisonnement des accès' },
  { id: 'mineurs', num: '06', title: 'Parents, élèves et mineurs' },
  { id: 'sous-traitants', num: '07', title: 'Sous-traitants et services tiers' },
  { id: 'conservation', num: '08', title: 'Conservation et suppression' },
  { id: 'droits', num: '09', title: 'Vos droits et exercice' },
  { id: 'cookies', num: '10', title: 'Cookies, stockage local et PWA' },
  { id: 'contact', num: '11', title: 'Modifications et contact' },
];

const DATA_CATEGORIES = [
  {
    category: 'Comptes et identité',
    examples: 'Nom, prénom, adresse e-mail, numéro de téléphone, rôle (direction, personnel, enseignant, parent, élève), identifiant d’établissement, mot de passe chiffré.',
    source: 'Inscription, administration de l’école ou connexion Google.',
  },
  {
    category: 'Scolarité et évaluations',
    examples: 'Inscriptions, classes, matières, emplois du temps, notes, moyennes, bulletins, examens, présences, absences et demandes de documents officiels.',
    source: 'Saisie par l’établissement et les enseignants habilités.',
  },
  {
    category: 'Ressources humaines et recrutement',
    examples: 'Candidatures, dossiers enseignants collectés via formulaires publics sécurisés, contrats et historique de rémunération.',
    source: 'Candidats, enseignants et direction administrative.',
  },
  {
    category: 'Paiements et scolarité financière',
    examples: 'Tranches de scolarité, montants, dates limites, références de transaction, reçus et statuts de paiement.',
    source: 'Administration financière et prestataire de paiement FedaPay (aucun numéro de carte bancaire n’est stocké sur nos serveurs).',
  },
  {
    category: 'Messagerie interne et notifications',
    examples: 'Messages échangés entre direction, enseignants et parents, alertes administratives et pièces jointes scolaires.',
    source: 'Utilisateurs authentifiés dans le cadre du suivi éducatif.',
  },
  {
    category: 'Données techniques et journalisation',
    examples: 'Adresse IP, type de navigateur, horodatage de connexion, sessions actives et journaux d’audit des actions sensibles.',
    source: 'Générés automatiquement pour assurer la sécurité et la traçabilité.',
  },
  {
    category: 'Données Google Workspace (optionnel)',
    examples: 'Profil Google de base, e-mails Gmail, événements Agenda, tâches Google Tasks, documents Google Docs et tableurs Google Sheets créés ou consultés à votre demande.',
    source: 'API Google après consentement explicite de l’utilisateur via OAuth 2.0.',
  },
];

const GOOGLE_SCOPES = [
  {
    scope: 'openid, userinfo.email, userinfo.profile',
    usage: 'Identifier votre compte Google et afficher votre nom, adresse e-mail et photo de profil dans la session active.',
  },
  {
    scope: 'https://mail.google.com/, gmail.readonly, gmail.modify, gmail.labels',
    usage: 'Consulter vos messages Gmail, organiser vos libellés, marquer comme lu ou non lu et archiver vos courriels scolaires depuis l’interface intégrée.',
  },
  {
    scope: 'gmail.send, gmail.compose',
    usage: 'Rédiger des brouillons et envoyer des e-mails uniquement lorsque vous déclenchez et confirmez explicitement l’envoi.',
  },
  {
    scope: 'calendar, calendar.events',
    usage: 'Afficher, créer, modifier ou supprimer les événements de votre agenda scolaire Google Calendar selon vos actions.',
  },
  {
    scope: 'tasks',
    usage: 'Lire, créer, mettre à jour, cocher ou supprimer vos listes de tâches et rappels dans Google Tasks.',
  },
  {
    scope: 'documents, spreadsheets, drive.file',
    usage: 'Créer, lire et mettre à jour uniquement les documents Google Docs et tableurs Google Sheets créés ou ouverts par l’application.',
  },
];

const RETENTION_ROWS = [
  {
    type: 'Comptes utilisateurs actifs',
    duration: 'Pendant toute la durée de la relation contractuelle ou scolaire avec l’établissement.',
  },
  {
    type: 'Dossiers scolaires, notes et bulletins',
    duration: 'Durée légale et pédagogique applicable à l’établissement partenaire, sauf demande d’archivage ou de suppression par la direction.',
  },
  {
    type: 'Pièces et transactions financières',
    duration: 'Conformément aux obligations comptables et fiscales applicables (généralement jusqu’à 10 ans).',
  },
  {
    type: 'Journaux d’audit et de sécurité',
    duration: 'Conservés pour une durée limitée strictement nécessaire à la détection d’incidents et à la conformité.',
  },
  {
    type: 'Jetons d’accès Google Workspace / Gmail',
    duration: 'Conservés exclusivement en mémoire vive le temps de la session active. Effacés immédiatement à la déconnexion ou à la fermeture de l’onglet.',
  },
  {
    type: 'Candidatures non retenues',
    duration: 'Supprimées à l’issue de la campagne de recrutement ou sur simple demande du candidat.',
  },
];

const SUBPROCESSORS = [
  {
    name: 'Supabase',
    role: 'Authentification OAuth Google et services de gestion des identités et sessions.',
    location: 'Infrastructure cloud sécurisée (chiffrement TLS et contrôles d’accès stricts).',
  },
  {
    name: 'Google Cloud / Workspace APIs & Firebase Auth',
    role: 'Connexion Google de secours (Firebase Authentication) et accès autorisé par l’utilisateur à Gmail, Calendar, Tasks, Docs, Sheets et Drive.',
    location: 'Infrastructure Google soumise aux engagements contractuels et de confidentialité Google.',
  },
  {
    name: 'FedaPay',
    role: 'Traitement sécurisé des paiements en ligne de frais de scolarité et d’abonnements.',
    location: 'Prestataire de paiement certifié ; aucune donnée de paiement brute n’est stockée par MégafixaEduc Pro.',
  },
  {
    name: 'Brevo / passerelle SMTP transactionnelle',
    role: 'Acheminement des e-mails transactionnels (codes OTP, notifications de compte, confirmations de paiement et alertes scolaires).',
    location: 'Infrastructure d’envoi sécurisée.',
  },
  {
    name: 'Render',
    role: 'Hébergement de l’application web et de l’API serveur en HTTPS/TLS.',
    location: 'Centres de données cloud à haute disponibilité.',
  },
];

export default function PrivacyPolicy() {
  const [activeId, setActiveId] = useState<string>('objet');
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Politique de confidentialité — MégafixaEduc Pro';
    if (window.location.hash) {
      const targetId = window.location.hash.replace('#', '');
      window.setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          setActiveId(targetId);
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 120);
    }
    return () => {
      document.title = previousTitle;
    };
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: 0.01 }
    );

    SECTIONS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const handleJump = (id: string) => {
    setActiveId(id);
    setMobileTocOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans antialiased print:bg-white print:text-black">
      {/* Top Bar — 3 balanced zones */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200 print:hidden">
        <div className="max-w-6xl mx-auto px-3 sm:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <Link
            to="/"
            className="flex items-center gap-2 min-w-0 shrink text-slate-900 hover:opacity-85 transition-opacity"
          >
            <img
              src="/LOGO_MEGFIXAEDEUC_PRO.png"
              alt="MégafixaEduc Pro"
              className="h-7 sm:h-8 w-auto object-contain shrink-0"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
            <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900 truncate">
              Mégafixa<span className="text-[#013efb]">Educ</span> Pro
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm text-slate-600">
            <Link to="/" className="whitespace-nowrap hover:text-slate-900 transition-colors">
              Accueil
            </Link>
            <button
              type="button"
              onClick={() => handleJump('google-api')}
              className="whitespace-nowrap hover:text-slate-900 transition-colors cursor-pointer"
            >
              Google &amp; API
            </button>
            <button
              type="button"
              onClick={() => handleJump('droits')}
              className="whitespace-nowrap hover:text-slate-900 transition-colors cursor-pointer"
            >
              Vos droits
            </button>
            <button
              type="button"
              onClick={() => handleJump('contact')}
              className="whitespace-nowrap hover:text-slate-900 transition-colors cursor-pointer"
            >
              Contact
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 border border-slate-200 hover:border-slate-300 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              title="Imprimer ou enregistrer en PDF"
            >
              <Printer size={15} />
              <span>Imprimer</span>
            </button>
            <Link
              to="/login"
              className="inline-flex items-center px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#013efb] hover:bg-[#0031cc] rounded-lg transition-colors whitespace-nowrap"
            >
              Connexion
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-5 sm:px-8 pt-10 pb-20 sm:pt-14 sm:pb-24">
        {/* Document Header */}
        <div className="max-w-3xl pb-10 border-b border-slate-200">
          <div className="mb-5 print:hidden">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition-colors"
            >
              <ArrowLeft size={15} />
              <span>Retour à l’accueil</span>
            </Link>
          </div>

          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 mb-3">
            MégafixaEduc Pro · Politique de confidentialité · Mise à jour le 24 décembre 2026
          </p>

          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.15]">
            Politique et règles de confidentialité
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed">
            Ce document détaille de manière transparente la façon dont MégafixaEduc Pro collecte, utilise, protège et supprime les données personnelles des établissements scolaires, personnels, enseignants, parents et élèves, ainsi que les données issues des services Google Workspace et Gmail lorsque vous choisissez de les connecter.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
            <span>Version 2.0</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span>Entrée en vigueur : 24 décembre 2026</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <a
              href="mailto:megafixatecheduc@gmail.com"
              className="text-[#013efb] hover:underline font-medium"
            >
              megafixatecheduc@gmail.com
            </a>
          </div>
        </div>

        {/* Mobile TOC trigger */}
        <div className="lg:hidden sticky top-16 z-30 -mx-5 sm:-mx-8 px-5 sm:px-8 py-3 bg-white/95 backdrop-blur-sm border-b border-slate-200 print:hidden">
          <button
            type="button"
            onClick={() => setMobileTocOpen((v) => !v)}
            className="w-full flex items-center justify-between text-sm font-medium text-slate-800 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <List size={16} className="text-slate-500" />
              <span>Sommaire ({SECTIONS.find((s) => s.id === activeId)?.num}. {SECTIONS.find((s) => s.id === activeId)?.title})</span>
            </span>
            {mobileTocOpen ? <X size={16} /> : <span className="text-xs text-[#013efb]">Afficher</span>}
          </button>
          {mobileTocOpen && (
            <nav className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-1.5 pb-1">
              {SECTIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleJump(s.id)}
                  className={`text-left py-1.5 text-sm transition-colors cursor-pointer ${
                    activeId === s.id ? 'text-[#013efb] font-semibold' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="tabular-nums mr-2 text-slate-400">{s.num}.</span>
                  {s.title}
                </button>
              ))}
            </nav>
          )}
        </div>

        {/* Asymmetric Reading Layout */}
        <div className="mt-10 lg:mt-12 grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-10 lg:gap-16 items-start">
          {/* Sticky Desktop TOC */}
          <aside className="hidden lg:block sticky top-24 print:hidden">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-4">
              Sommaire
            </p>
            <nav aria-label="Sommaire de la politique de confidentialité" className="space-y-2 border-l border-slate-200 pl-4">
              {SECTIONS.map((s) => {
                const isActive = activeId === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleJump(s.id)}
                    className={`w-full text-left text-[13px] leading-snug py-0.5 transition-colors cursor-pointer ${
                      isActive
                        ? 'text-[#013efb] font-semibold'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <span className="tabular-nums mr-1.5 text-slate-400 font-normal">{s.num}.</span>
                    {s.title}
                  </button>
                );
              })}
            </nav>

            <div className="mt-8 pt-6 border-t border-slate-200">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <Printer size={14} />
                <span>Télécharger / Imprimer en PDF</span>
              </button>
            </div>
          </aside>

          {/* Editorial Content Column */}
          <article className="max-w-3xl space-y-12 text-[15px] leading-[1.75] text-slate-700">
            {/* 01 */}
            <section id="objet" className="scroll-mt-24 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">01.</span>
                Objet et champ d’application
              </h2>
              <p>
                La présente politique de confidentialité s’applique à l’ensemble de la plateforme <strong>MégafixaEduc Pro</strong> (application web, version installable PWA, portails publics d’inscription, de recrutement et de vérification de documents, ainsi que les intégrations optionnelles Google Workspace et Gmail).
              </p>
              <p>
                Dans le cadre de la gestion scolaire, chaque établissement partenaire agit généralement en qualité de responsable de traitement des dossiers de ses élèves, parents et personnels, tandis que MégafixaEduc Pro agit en qualité de sous-traitant technique fournissant l’infrastructure logicielle sécurisée. Pour la gestion des comptes administrateurs SaaS, des demandes de création d’école, de la sécurité de la plateforme et des connexions optionnelles à Google, MégafixaEduc Pro applique les règles décrites dans le présent document.
              </p>
              <p>
                <strong>Engagement fondamental :</strong> MégafixaEduc Pro ne vend, ne loue et ne monétise jamais vos données personnelles, scolaires ou Google à des tiers publicitaires ou commerciaux.
              </p>
            </section>

            {/* 02 */}
            <section id="donnees" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-5">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">02.</span>
                Données collectées
              </h2>
              <p>
                Nous collectons uniquement les données strictement nécessaires au fonctionnement de la gestion scolaire, à la communication interne, à la sécurité des comptes et aux fonctionnalités que vous activez volontairement.
              </p>

              <div className="overflow-x-auto border-y border-slate-200">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70">
                      <th className="py-3 pr-4 pl-2 font-semibold text-slate-900 align-top whitespace-nowrap">Catégorie</th>
                      <th className="py-3 px-4 font-semibold text-slate-900 align-top">Exemples de données</th>
                      <th className="py-3 pl-4 pr-2 font-semibold text-slate-900 align-top">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {DATA_CATEGORIES.map((row) => (
                      <tr key={row.category}>
                        <td className="py-3.5 pr-4 pl-2 font-medium text-slate-900 align-top sm:w-44">{row.category}</td>
                        <td className="py-3.5 px-4 text-slate-600 align-top leading-relaxed">{row.examples}</td>
                        <td className="py-3.5 pl-4 pr-2 text-slate-600 align-top leading-relaxed sm:w-48">{row.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 03 */}
            <section id="finalites" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">03.</span>
                Finalités et bases légales du traitement
              </h2>
              <p>Vos données sont traitées exclusivement pour les finalités légitimes suivantes :</p>
              <ul className="space-y-2.5 pl-5 list-disc marker:text-slate-400">
                <li>
                  <strong className="text-slate-900">Exécution du contrat scolaire et de service :</strong> gestion des inscriptions, emplois du temps, évaluations, bulletins, examens, certificats, bibliothèque et suivi financier.
                </li>
                <li>
                  <strong className="text-slate-900">Authentification et contrôle d’accès :</strong> ouverture de session sécurisée (e-mail/mot de passe, code OTP ou connexion Google), attribution des permissions par rôle et validation des nouveaux comptes par la direction.
                </li>
                <li>
                  <strong className="text-slate-900">Communication éducative :</strong> notifications système, messagerie encadrée entre administration, enseignants et parents, et envoi de documents officiels.
                </li>
                <li>
                  <strong className="text-slate-900">Consentement explicite :</strong> connexion facultative de votre compte Google Workspace et Gmail pour gérer vos courriels, agendas, tâches, documents et tableurs depuis votre espace de travail.
                </li>
                <li>
                  <strong className="text-slate-900">Obligations légales et sécurité :</strong> conservation des pièces comptables, vérification d’authenticité des documents générés, prévention de la fraude et journalisation d’audit.
                </li>
              </ul>
            </section>

            {/* 04 — Google API Limited Use Disclosure */}
            <section id="google-api" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-5">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">04.</span>
                Données Google et conformité Google API Services
              </h2>
              <p>
                L’intégration de Google Workspace et Gmail est entièrement <strong>optionnelle</strong>. Lorsque vous connectez votre compte Google, MégafixaEduc Pro sollicite uniquement les autorisations (scopes OAuth 2.0) nécessaires aux fonctionnalités affichées dans votre espace de travail.
              </p>

              <div className="overflow-x-auto border-y border-slate-200">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70">
                      <th className="py-3 pr-4 pl-2 font-semibold text-slate-900 align-top">Portée (scope Google OAuth)</th>
                      <th className="py-3 pl-4 pr-2 font-semibold text-slate-900 align-top">Usage strict dans MégafixaEduc Pro</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {GOOGLE_SCOPES.map((item) => (
                      <tr key={item.scope}>
                        <td className="py-3.5 pr-4 pl-2 font-mono text-xs text-slate-800 align-top break-all sm:w-64">{item.scope}</td>
                        <td className="py-3.5 pl-4 pr-2 text-slate-600 align-top leading-relaxed">{item.usage}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 pt-2">
                <h3 className="text-lg font-semibold text-slate-900">
                  Règles strictes de traitement des jetons et des actions Google
                </h3>
                <ul className="space-y-2 pl-5 list-disc marker:text-slate-400">
                  <li>
                    <strong className="text-slate-900">Stockage strictement en mémoire :</strong> vos jetons d’accès Google (<code>access_token</code> / <code>provider_token</code>) ne sont jamais enregistrés dans le stockage local du navigateur (<code>localStorage</code> ou <code>sessionStorage</code>) ni dans notre base de données. Ils sont retirés immédiatement de l’URL après retour OAuth et détruits dès la déconnexion ou l’expiration de la session.
                  </li>
                  <li>
                    <strong className="text-slate-900">Confirmation explicite avant action sensible :</strong> l’application affiche une confirmation avant d’exécuter des actions d’envoi d’e-mail ou de suppression d’éléments (messages, événements d’agenda, tâches).
                  </li>
                  <li>
                    <strong className="text-slate-900">Aucune publicité, aucune revente, aucun entraînement d’IA :</strong> nous n’utilisons jamais vos données Gmail, Calendar, Tasks, Docs, Sheets ou Drive pour de la publicité ciblée, de la prospection, du profilage, de la revente ou l’entraînement de modèles d’intelligence artificielle généralistes ou tiers.
                  </li>
                  <li>
                    <strong className="text-slate-900">Accès humain interdit :</strong> aucun membre de notre équipe ne consulte vos contenus Google Workspace privés, sauf si vous nous en donnez l’autorisation expresse pour le support technique, si cela est requis pour des raisons de sécurité ou de conformité légale.
                  </li>
                </ul>
              </div>

              <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck size={18} className="text-emerald-700 shrink-0 mt-0.5" />
                  <p className="text-sm font-semibold text-slate-900">
                    Déclaration d’utilisation limitée (Google API Services User Data Policy)
                  </p>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  L’utilisation et le transfert vers toute autre application par MégafixaEduc Pro des informations reçues des API Google respectent la{' '}
                  <a
                    href="https://developers.google.com/terms/api-services-user-data-policy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#013efb] hover:underline font-medium inline-flex items-center gap-1"
                  >
                    Politique relative aux données utilisateur des services API Google
                    <ExternalLink size={12} />
                  </a>
                  , y compris les exigences d’utilisation limitée (<em>Limited Use requirements</em>).
                </p>
                <p className="text-xs text-slate-500 leading-relaxed italic">
                  English notice: MégafixaEduc Pro’s use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.
                </p>
                <p className="text-sm text-slate-700 leading-relaxed pt-1">
                  Vous pouvez révoquer l’accès de MégafixaEduc Pro à votre compte Google à tout moment depuis les{' '}
                  <a
                    href="https://myaccount.google.com/permissions"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#013efb] hover:underline font-medium inline-flex items-center gap-1"
                  >
                    autorisations de votre compte Google
                    <ExternalLink size={12} />
                  </a>
                  .
                </p>
              </div>
            </section>

            {/* 05 */}
            <section id="securite" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">05.</span>
                Sécurité, authentification et cloisonnement des accès
              </h2>
              <p>
                Nous mettons en œuvre des mesures techniques et organisationnelles rigoureuses pour préserver la confidentialité, l’intégrité et la disponibilité des données :
              </p>
              <ul className="space-y-2.5 pl-5 list-disc marker:text-slate-400">
                <li>
                  <strong className="text-slate-900">Cloisonnement strict entre établissements :</strong> chaque requête et chaque enregistrement est isolé par identifiant d’établissement (<code>school_id</code>), garantissant qu’aucune école ne peut consulter les données d’une autre.
                </li>
                <li>
                  <strong className="text-slate-900">Contrôle d’accès basé sur les rôles (RBAC) :</strong> les droits sont strictement segmentés entre Super Admin, Direction et personnel administratif (secrétariat, comptabilité, censeur, etc.), Enseignants, Parents et Élèves.
                </li>
                <li>
                  <strong className="text-slate-900">Chiffrement et hachage :</strong> toutes les communications transitent par HTTPS/TLS. Les mots de passe sont stockés sous forme de hachages sécurisés (<code>bcryptjs</code>), jamais en clair, et les sessions API sont protégées par jetons signés (JWT) avec vérification d’expiration.
                </li>
                <li>
                  <strong className="text-slate-900">Authentification OAuth sécurisée :</strong> la connexion Google s’effectue via <strong>Supabase Auth</strong> (ou Firebase Authentication en secours), sans exposer de secrets côté navigateur.
                </li>
                <li>
                  <strong className="text-slate-900">Traçabilité et contrôle des sessions :</strong> journalisation d’audit des opérations administratives sensibles, validation préalable des nouveaux comptes et possibilité pour la direction de superviser ou révoquer les sessions actives.
                </li>
              </ul>
              <p className="text-sm text-slate-600">
                Chaque utilisateur demeure responsable de la confidentialité de ses identifiants (e-mail, mot de passe, code OTP). En cas de suspicion d’accès non autorisé, veuillez modifier immédiatement votre mot de passe et avertir l’administration de votre établissement ou notre équipe à{' '}
                <a href="mailto:megafixatecheduc@gmail.com" className="text-[#013efb] hover:underline">
                  megafixatecheduc@gmail.com
                </a>.
              </p>
            </section>

            {/* 06 */}
            <section id="mineurs" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">06.</span>
                Comptes parents, élèves et protection des mineurs
              </h2>
              <p>
                Parce que MégafixaEduc Pro traite des données scolaires pouvant concerner des élèves mineurs, des protections renforcées sont appliquées par conception :
              </p>
              <ul className="space-y-2.5 pl-5 list-disc marker:text-slate-400">
                <li>
                  Les comptes élèves et parents ne sont ouverts et rattachés que sous le contrôle de l’établissement scolaire partenaire (validation administrative ou code d’accès dédié).
                </li>
                <li>
                  L’espace parent donne strictement accès aux informations de l’élève qui lui est rattaché : emploi du temps de sa classe uniquement, notes et résultats publiés, et suivi de sa scolarité.
                </li>
                <li>
                  Les demandes de documents officiels accessibles aux parents sont limitées aux pièces prévues par l’établissement (certificat de scolarité, fiche d’inscription, bulletin de notes sur demande et autorisation d’absence).
                </li>
                <li>
                  La messagerie entre parents et enseignants est encadrée dans un cadre scolaire officiel et soumise à la supervision de la direction afin de protéger les mineurs et l’équipe pédagogique.
                </li>
                <li>
                  Aucune publicité, aucun suivi comportemental et aucune exposition publique des données personnelles des mineurs ne sont réalisés sur la plateforme.
                </li>
              </ul>
            </section>

            {/* 07 */}
            <section id="sous-traitants" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-5">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">07.</span>
                Sous-traitants et services tiers
              </h2>
              <p>
                Nous ne partageons vos données qu’avec des prestataires techniques essentiels au fonctionnement du service, sélectionnés pour leur niveau de sécurité et liés par des obligations strictes de confidentialité :
              </p>

              <div className="overflow-x-auto border-y border-slate-200">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70">
                      <th className="py-3 pr-4 pl-2 font-semibold text-slate-900 align-top">Prestataire</th>
                      <th className="py-3 px-4 font-semibold text-slate-900 align-top">Rôle</th>
                      <th className="py-3 pl-4 pr-2 font-semibold text-slate-900 align-top">Environnement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {SUBPROCESSORS.map((sp) => (
                      <tr key={sp.name}>
                        <td className="py-3.5 pr-4 pl-2 font-medium text-slate-900 align-top sm:w-44">{sp.name}</td>
                        <td className="py-3.5 px-4 text-slate-600 align-top leading-relaxed">{sp.role}</td>
                        <td className="py-3.5 pl-4 pr-2 text-slate-600 align-top leading-relaxed sm:w-52">{sp.location}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-sm text-slate-600">
                En dehors de ces prestataires et des cas où la loi ou une autorité judiciaire compétente l’exige, aucune donnée personnelle n’est communiquée à des tiers.
              </p>
            </section>

            {/* 08 */}
            <section id="conservation" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-5">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">08.</span>
                Conservation et suppression des données
              </h2>
              <p>
                Les données sont conservées uniquement pendant la durée nécessaire à la réalisation des finalités pour lesquelles elles ont été collectées, ou pour satisfaire à une obligation légale :
              </p>

              <div className="divide-y divide-slate-200 border-y border-slate-200 text-sm">
                {RETENTION_ROWS.map((row) => (
                  <div key={row.type} className="py-3.5 grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-1 sm:gap-6">
                    <span className="font-medium text-slate-900">{row.type}</span>
                    <span className="text-slate-600 leading-relaxed">{row.duration}</span>
                  </div>
                ))}
              </div>

              <p>
                Pour demander la suppression anticipée de votre compte ou de données personnelles, vous pouvez contacter l’administrateur de votre établissement scolaire ou écrire directement à{' '}
                <a href="mailto:megafixatecheduc@gmail.com" className="text-[#013efb] hover:underline font-medium">
                  megafixatecheduc@gmail.com
                </a>{' '}
                en précisant l’adresse e-mail associée au compte et le nom de l’établissement. Après vérification d’identité, la suppression effective est réalisée dans un délai maximal de 30 jours, sous réserve des obligations légales de conservation.
              </p>
            </section>

            {/* 09 */}
            <section id="droits" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">09.</span>
                Vos droits et comment les exercer
              </h2>
              <p>
                Conformément aux réglementations applicables en matière de protection des données personnelles (notamment le RGPD et les lois nationales équivalentes), vous disposez des droits suivants :
              </p>
              <ul className="space-y-2 pl-5 list-disc marker:text-slate-400">
                <li><strong className="text-slate-900">Droit d’accès :</strong> obtenir confirmation du traitement et une copie de vos données personnelles.</li>
                <li><strong className="text-slate-900">Droit de rectification :</strong> corriger toute donnée inexacte ou incomplète.</li>
                <li><strong className="text-slate-900">Droit à l’effacement :</strong> demander la suppression de vos données dans les limites légales et contractuelles.</li>
                <li><strong className="text-slate-900">Droit à la limitation et d’opposition :</strong> restreindre ou vous opposer à un traitement fondé sur un intérêt légitime.</li>
                <li><strong className="text-slate-900">Droit à la portabilité :</strong> recevoir les données que vous avez fournies dans un format structuré et lisible.</li>
                <li><strong className="text-slate-900">Retrait du consentement :</strong> retirer à tout moment votre consentement à une intégration optionnelle (comme Google Workspace ou Gmail), sans affecter la licéité des traitements antérieurs.</li>
              </ul>
              <p>
                Nous répondons à toute demande vérifiée dans un délai maximal de <strong>30 jours</strong>. Pour les dossiers scolaires gérés par votre établissement (notes, absences, inscriptions), nous pouvons vous inviter à solliciter directement la direction de l’école, responsable du dossier pédagogique.
              </p>
            </section>

            {/* 10 */}
            <section id="cookies" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">10.</span>
                Cookies, stockage local et mode hors-ligne (PWA)
              </h2>
              <p>
                MégafixaEduc Pro utilise exclusivement des mécanismes de stockage technique strictement nécessaires au fonctionnement du service. <strong>Aucun cookie publicitaire, traceur marketing ou outil de pistage inter-sites n’est utilisé.</strong>
              </p>
              <ul className="space-y-2 pl-5 list-disc marker:text-slate-400">
                <li>
                  <strong className="text-slate-900">Session et préférences :</strong> maintien de votre session authentifiée, choix de langue et préférence d’affichage (thème clair ou sombre).
                </li>
                <li>
                  <strong className="text-slate-900">Cache d’application progressive (PWA) :</strong> mise en cache technique de fichiers statiques pour accélérer le chargement et permettre l’installation sur mobile ou ordinateur.
                </li>
                <li>
                  <strong className="text-slate-900">Exception Google Workspace :</strong> les jetons d’accès Google ne sont jamais stockés dans les cookies, <code>localStorage</code> ni <code>sessionStorage</code> ; ils restent uniquement en mémoire vive durant la session.
                </li>
              </ul>
              <p className="text-sm text-slate-600">
                Vous pouvez à tout moment effacer ces données locales depuis les paramètres de votre navigateur ou en vous déconnectant de l’application.
              </p>
            </section>

            {/* 11 */}
            <section id="contact" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-5">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">11.</span>
                Modifications de la politique et contact
              </h2>
              <p>
                MégafixaEduc Pro peut mettre à jour la présente politique afin de refléter l’évolution des fonctionnalités, des intégrations techniques ou des exigences légales et de sécurité. En cas de modification substantielle, la date de mise à jour en haut de page sera modifiée et les utilisateurs concernés seront informés via l’application ou par e-mail.
              </p>
              <p>
                Pour toute question relative à cette politique de confidentialité, à l’usage de vos données Google ou à l’exercice de vos droits, veuillez nous contacter :
              </p>

              <div className="pt-2 space-y-2 text-sm text-slate-800">
                <p className="font-semibold text-slate-900">MégafixaEduc Pro — Délégué à la protection des données &amp; Support</p>
                <p className="inline-flex items-center gap-2">
                  <Mail size={15} className="text-slate-400" />
                  <a href="mailto:megafixatecheduc@gmail.com" className="text-[#013efb] hover:underline font-medium">
                    megafixatecheduc@gmail.com
                  </a>
                </p>
                <p className="text-slate-500">
                  Délai indicatif de réponse : sous 30 jours calendaires maximum.
                </p>
              </div>
            </section>
          </article>
        </div>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-slate-50/60 print:bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} MégafixaEduc Pro. Tous droits réservés.</p>
          <div className="flex flex-wrap items-center gap-5 print:hidden">
            <Link to="/" className="hover:text-slate-900 transition-colors">Accueil</Link>
            <Link to="/conditions" className="hover:text-slate-900 transition-colors">Conditions d’utilisation</Link>
            <Link to="/login" className="hover:text-slate-900 transition-colors">Connexion</Link>
            <a href="mailto:megafixatecheduc@gmail.com" className="hover:text-slate-900 transition-colors">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
