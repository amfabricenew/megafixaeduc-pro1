import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ExternalLink, FileText, List, Mail, Printer, X } from 'lucide-react';

interface SectionDef {
  id: string;
  num: string;
  title: string;
}

const SECTIONS: SectionDef[] = [
  { id: 'objet', num: '01', title: 'Objet et acceptation' },
  { id: 'roles', num: '02', title: 'Utilisateurs et rôles autorisés' },
  { id: 'comptes', num: '03', title: 'Comptes, validation et sécurité' },
  { id: 'abonnements', num: '04', title: 'Abonnements, licences et paiements' },
  { id: 'usage', num: '05', title: 'Règles d’usage et interdictions' },
  { id: 'etablissement', num: '06', title: 'Responsabilités de l’établissement' },
  { id: 'google-tiers', num: '07', title: 'Google Workspace et services tiers' },
  { id: 'messagerie', num: '08', title: 'Messagerie, documents et mineurs' },
  { id: 'propriete', num: '09', title: 'Propriété intellectuelle' },
  { id: 'disponibilite', num: '10', title: 'Disponibilité et sauvegardes' },
  { id: 'resiliation', num: '11', title: 'Responsabilité, suspension et résiliation' },
  { id: 'contact', num: '12', title: 'Modifications, droit applicable et contact' },
];

const USER_ROLES = [
  {
    role: 'Direction et administration',
    scope: 'Configuration de l’établissement, gestion des classes, inscriptions, emplois du temps, évaluations, finances, personnel, validation des comptes et supervision des communications.',
  },
  {
    role: 'Enseignants',
    scope: 'Accès aux classes et matières assignées, saisie des notes et absences, consultation de l’emploi du temps, ressources pédagogiques et messagerie autorisée.',
  },
  {
    role: 'Parents et tuteurs légaux',
    scope: 'Suivi exclusif de l’élève rattaché : emploi du temps de sa classe, notes et résultats publiés, situation de scolarité, demandes de documents autorisés et échanges encadrés avec l’école.',
  },
  {
    role: 'Élèves',
    scope: 'Consultation de leur espace personnel, emploi du temps, ressources éducatives, évaluations et communications autorisées par leur établissement.',
  },
  {
    role: 'Utilisateurs publics et candidats',
    scope: 'Accès sans compte uniquement aux formulaires officiels partagés par un établissement (préinscription, recrutement, suivi de dossier, collecte d’informations enseignants) et à la vérification d’authenticité des documents.',
  },
];

const PROHIBITED_ACTIONS = [
  'Accéder ou tenter d’accéder aux données d’un autre établissement scolaire, d’un autre utilisateur ou d’un module non autorisé par votre rôle.',
  'Partager, céder, prêter ou réutiliser les identifiants, mots de passe, codes OTP ou clés d’abonnement d’un tiers.',
  'Usurper l’identité d’un élève, d’un parent, d’un enseignant, d’un membre de la direction ou d’un représentant de MégafixaEduc Pro.',
  'Introduire des virus, scripts malveillants, tentatives d’injection, attaques par déni de service ou automatisations abusives (scraping, extraction massive).',
  'Utiliser la messagerie interne ou les intégrations Google Workspace connectées pour du spam, du harcèlement, de la diffamation, du contenu illicite ou de la prospection commerciale.',
  'Modifier, falsifier ou contourner les mécanismes de vérification d’authenticité des bulletins, certificats de scolarité, reçus ou cartes scolaires émis via la plateforme.',
  'Reproduire, décompiler, désassembler ou revendre tout ou partie du code source, de l’interface ou des services de MégafixaEduc Pro sans autorisation écrite.',
];

export default function TermsOfService() {
  const [activeId, setActiveId] = useState<string>('objet');
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Conditions d’utilisation — MégafixaEduc Pro';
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
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-slate-900 hover:opacity-85 transition-opacity"
          >
            <img
              src="/LOGO_MEGFIXAEDEUC_PRO.png"
              alt="MégafixaEduc Pro"
              className="h-8 w-auto object-contain"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
            <span className="text-base font-bold tracking-tight text-slate-900">
              Mégafixa<span className="text-[#013efb]">Educ</span> Pro
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm text-slate-600">
            <Link to="/" className="whitespace-nowrap hover:text-slate-900 transition-colors">
              Accueil
            </Link>
            <Link to="/confidentialite" className="whitespace-nowrap hover:text-slate-900 transition-colors">
              Confidentialité
            </Link>
            <button
              type="button"
              onClick={() => handleJump('usage')}
              className="whitespace-nowrap hover:text-slate-900 transition-colors cursor-pointer"
            >
              Règles d’usage
            </button>
            <button
              type="button"
              onClick={() => handleJump('contact')}
              className="whitespace-nowrap hover:text-slate-900 transition-colors cursor-pointer"
            >
              Contact
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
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
              className="inline-flex items-center px-4 py-2 text-sm font-semibold text-white bg-[#013efb] hover:bg-[#0031cc] rounded-lg transition-colors whitespace-nowrap"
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
            MégafixaEduc Pro · Conditions générales d’utilisation · Mise à jour le 24 décembre 2026
          </p>

          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.15]">
            Conditions d’utilisation de la plateforme
          </h1>

          <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed">
            Les présentes conditions générales d’utilisation (CGU) définissent les règles d’accès, de gestion des comptes, d’utilisation responsable, d’abonnement et de responsabilité applicables à tous les utilisateurs et établissements scolaires utilisant MégafixaEduc Pro.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
            <span>Version 2.0</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span>Entrée en vigueur : 24 décembre 2026</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <Link to="/confidentialite" className="text-[#013efb] hover:underline font-medium">
              Politique de confidentialité
            </Link>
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
            <nav aria-label="Sommaire des conditions d’utilisation" className="space-y-2 border-l border-slate-200 pl-4">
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

            <div className="mt-8 pt-6 border-t border-slate-200 space-y-3">
              <Link
                to="/confidentialite"
                className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
              >
                <FileText size={14} />
                <span>Politique de confidentialité</span>
              </Link>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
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
                Objet et acceptation des conditions
              </h2>
              <p>
                <strong>MégafixaEduc Pro</strong> est une plateforme numérique de gestion scolaire et administrative accessible en ligne et sous forme d’application web progressive installable (PWA). Elle permet aux établissements partenaires de gérer leur scolarité, leurs équipes pédagogiques, leur comptabilité, leurs documents officiels, leur bibliothèque et leurs communications internes.
              </p>
              <p>
                En accédant à la plateforme, en soumettant un formulaire public, en activant une clé d’abonnement ou en vous connectant à un compte utilisateur, vous reconnaissez avoir lu, compris et accepté sans réserve les présentes conditions générales d’utilisation ainsi que notre{' '}
                <Link to="/confidentialite" className="text-[#013efb] hover:underline font-medium">
                  Politique de confidentialité
                </Link>.
              </p>
              <p>
                Si vous agissez au nom d’un établissement scolaire, vous garantissez disposer de l’autorité nécessaire pour engager cet établissement au respect des présentes conditions.
              </p>
            </section>

            {/* 02 */}
            <section id="roles" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-5">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">02.</span>
                Utilisateurs et rôles autorisés
              </h2>
              <p>
                L’accès aux fonctionnalités est strictement cloisonné par établissement scolaire et par profil utilisateur. Chaque catégorie d’utilisateur s’engage à agir dans les limites du périmètre défini par la direction de son établissement :
              </p>

              <div className="divide-y divide-slate-200 border-y border-slate-200 text-sm">
                {USER_ROLES.map((item) => (
                  <div key={item.role} className="py-3.5 grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-1 sm:gap-6">
                    <span className="font-semibold text-slate-900">{item.role}</span>
                    <span className="text-slate-600 leading-relaxed">{item.scope}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* 03 */}
            <section id="comptes" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">03.</span>
                Création, validation et sécurité des comptes
              </h2>
              <ul className="space-y-2.5 pl-5 list-disc marker:text-slate-400">
                <li>
                  <strong className="text-slate-900">Exactitude des informations :</strong> vous vous engagez à fournir des renseignements exacts, complets et à jour lors de votre inscription, demande d’ouverture d’école ou soumission de formulaire.
                </li>
                <li>
                  <strong className="text-slate-900">Approbation préalable :</strong> afin de protéger les dossiers des élèves et des équipes, les nouveaux comptes peuvent être soumis à une validation par l’administrateur principal de l’établissement ou à une vérification par code à usage unique (OTP).
                </li>
                <li>
                  <strong className="text-slate-900">Confidentialité des identifiants :</strong> chaque compte est strictement personnel. Vous êtes responsable de la protection de votre mot de passe, de vos codes OTP et de toute activité réalisée depuis votre session authentifiée.
                </li>
                <li>
                  <strong className="text-slate-900">Signalement d’incident :</strong> en cas de perte, de vol ou d’utilisation suspecte de vos accès, vous devez réinitialiser votre mot de passe sans délai et en informer immédiatement la direction de votre établissement ou notre support.
                </li>
              </ul>
            </section>

            {/* 04 */}
            <section id="abonnements" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">04.</span>
                Abonnements, licences et paiements
              </h2>
              <p>
                L’accès complet aux modules de gestion scolaire pour un établissement repose sur une offre d’abonnement (formule choisie, durée, plafonds éventuels d’élèves ou de personnel et fonctionnalités incluses) ou sur une clé de licence active.
              </p>
              <ul className="space-y-2.5 pl-5 list-disc marker:text-slate-400">
                <li>
                  <strong className="text-slate-900">Activation et renouvellement :</strong> les clés d’abonnement sont attribuées à un établissement précis et ne peuvent être revendues ni transférées sans accord écrit. À l’échéance d’un abonnement, certains modules peuvent être restreints jusqu’au renouvellement.
                </li>
                <li>
                  <strong className="text-slate-900">Paiements en ligne sécurisés :</strong> les règlements d’abonnements ou de frais scolaires en ligne transitent par des prestataires de paiement sécurisés (notamment FedaPay). MégafixaEduc Pro ne conserve pas les coordonnées bancaires complètes des payeurs.
                </li>
                <li>
                  <strong className="text-slate-900">Échéances et litiges de scolarité :</strong> les montants, dates limites des tranches de scolarité et conditions de remboursement des frais scolaires relèvent exclusivement de la responsabilité de l’établissement partenaire concerné.
                </li>
                <li>
                  <strong className="text-slate-900">Évolution des tarifs :</strong> MégafixaEduc Pro peut réviser ses offres et tarifs pour les nouveaux cycles ou renouvellements, sous réserve d’une information préalable aux établissements concernés.
                </li>
              </ul>
            </section>

            {/* 05 */}
            <section id="usage" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">05.</span>
                Règles d’usage acceptable et comportements interdits
              </h2>
              <p>
                Vous vous engagez à utiliser MégafixaEduc Pro de manière loyale, licite, respectueuse des personnes et conforme aux finalités éducatives et administratives de votre établissement. Il est strictement interdit de :
              </p>
              <ul className="space-y-2.5 pl-5 list-disc marker:text-slate-400">
                {PROHIBITED_ACTIONS.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
              <p className="text-sm text-slate-600">
                Tout manquement grave ou répété à ces règles peut entraîner la suspension immédiate du compte concerné, la révocation de ses sessions actives et, le cas échéant, le signalement aux autorités compétentes.
              </p>
            </section>

            {/* 06 */}
            <section id="etablissement" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">06.</span>
                Responsabilités de l’établissement et exactitude des données
              </h2>
              <p>
                Chaque établissement partenaire demeure seul responsable :
              </p>
              <ul className="space-y-2.5 pl-5 list-disc marker:text-slate-400">
                <li>De la légalité, de la pertinence et de l’exactitude des données saisies ou importées (identités des élèves, notes, coefficients, absences, décisions de passage, frais et paiements).</li>
                <li>De l’attribution, de la révision régulière et de la révocation des droits d’accès de son personnel administratif, de ses enseignants, des parents et des élèves.</li>
                <li>Des informations préalables et autorisations légales requises auprès des parents ou tuteurs légaux concernant le traitement des données scolaires des élèves mineurs.</li>
                <li>De la validité administrative et pédagogique des documents générés (bulletins, attestations, certificats de scolarité, reçus, cartes scolaires).</li>
              </ul>
            </section>

            {/* 07 */}
            <section id="google-tiers" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">07.</span>
                Intégrations Google Workspace, Gmail et services tiers
              </h2>
              <p>
                Les fonctionnalités Google Workspace (Calendar, Tasks, Docs, Sheets, Drive) et Gmail sont <strong>strictement facultatives</strong>. Leur activation dépend de votre consentement individuel via OAuth 2.0 et du respect des conditions d’utilisation de Google.
              </p>
              <ul className="space-y-2.5 pl-5 list-disc marker:text-slate-400">
                <li>
                  Vous demeurez responsable des messages envoyés, événements planifiés, tâches modifiées et fichiers créés à votre initiative depuis l’interface intégrée.
                </li>
                <li>
                  L’application exige une confirmation explicite avant l’exécution d’opérations sensibles (telles que l’envoi d’e-mails ou la suppression de contenus) et conserve les jetons Google exclusivement en mémoire le temps de la session active.
                </li>
                <li>
                  L’usage des données issues des API Google est encadré par notre{' '}
                  <Link to="/confidentialite#google-api" className="text-[#013efb] hover:underline font-medium">
                    section dédiée à la conformité Google API Services (Limited Use)
                  </Link>
                  . Vous pouvez révoquer l’accès à tout moment depuis les{' '}
                  <a
                    href="https://myaccount.google.com/permissions"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#013efb] hover:underline font-medium inline-flex items-center gap-1"
                  >
                    paramètres de votre compte Google
                    <ExternalLink size={12} />
                  </a>.
                </li>
                <li>
                  Les pannes, limitations de quota ou changements de politique émanant de services tiers (Google, Supabase, FedaPay, prestataires SMTP ou réseau mobile) ne relèvent pas de la responsabilité directe de MégafixaEduc Pro.
                </li>
              </ul>
            </section>

            {/* 08 */}
            <section id="messagerie" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">08.</span>
                Messagerie interne, documents officiels et protection des mineurs
              </h2>
              <p>
                La messagerie interne a pour unique objet de faciliter la communication éducative et administrative au sein de l’établissement. Afin d’assurer un environnement sûr pour les élèves mineurs et les équipes pédagogiques :
              </p>
              <ul className="space-y-2.5 pl-5 list-disc marker:text-slate-400">
                <li>Les échanges doivent demeurer courtois, professionnels et exclusivement liés à la vie scolaire.</li>
                <li>Les communications entre parents et enseignants sont encadrées et peuvent faire l’objet d’une supervision administrative par la direction de l’établissement.</li>
                <li>Les demandes de documents accessibles aux parents sont limitées aux pièces prévues par la politique de l’école (certificat de scolarité, fiche d’inscription, bulletin sur demande et autorisation d’absence).</li>
                <li>Les documents portant un code de vérification permettent à un tiers autorisé de contrôler leur authenticité sans exposer l’ensemble du dossier scolaire.</li>
              </ul>
            </section>

            {/* 09 */}
            <section id="propriete" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">09.</span>
                Propriété intellectuelle et licence d’utilisation
              </h2>
              <p>
                <strong>Droits de MégafixaEduc Pro :</strong> la plateforme, son architecture, son code source, son identité visuelle, ses logos, ses modèles d’interface, sa documentation et ses contenus propres sont la propriété exclusive de MégafixaEduc Pro et sont protégés par les lois relatives à la propriété intellectuelle.
              </p>
              <p>
                Sous réserve du respect des présentes conditions et du paiement des abonnements applicables, nous vous accordons une licence personnelle, non exclusive, non transférable, révocable et limitée à l’usage interne et scolaire de la plateforme.
              </p>
              <p>
                <strong>Droits des établissements et utilisateurs :</strong> chaque établissement et utilisateur conserve l’entière propriété des données, documents, logos scolaires et contenus pédagogiques qu’il importe ou produit sur MégafixaEduc Pro. Vous nous accordez uniquement le droit technique nécessaire pour héberger, sauvegarder, traiter et afficher ces contenus afin d’exécuter le service.
              </p>
            </section>

            {/* 10 */}
            <section id="disponibilite" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">10.</span>
                Disponibilité, maintenance et sauvegardes
              </h2>
              <p>
                MégafixaEduc Pro s’efforce d’assurer une disponibilité continue et fiable de la plateforme, 24 h/24 et 7 j/7, dans le cadre d’une obligation de moyens.
              </p>
              <ul className="space-y-2.5 pl-5 list-disc marker:text-slate-400">
                <li>Des interruptions temporaires peuvent survenir pour des opérations de maintenance corrective ou évolutive, de mise à jour de sécurité ou d’amélioration des performances.</li>
                <li>Des mécanismes de sauvegarde et de résilience technique sont mis en place afin de réduire les risques de perte accidentelle de données ; les établissements sont toutefois encouragés à exporter périodiquement leurs états officiels et archives critiques (bulletins, registres financiers, listes).</li>
                <li>Le mode d’application installable (PWA) met en cache certains éléments techniques pour accélérer la navigation, sans garantir la synchronisation complète de toutes les opérations en l’absence de connexion Internet.</li>
              </ul>
            </section>

            {/* 11 */}
            <section id="resiliation" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">11.</span>
                Limitation de responsabilité, suspension et résiliation
              </h2>
              <p>
                <strong>Limitation de responsabilité :</strong> dans les limites autorisées par la loi applicable, MégafixaEduc Pro ne saurait être tenue responsable des dommages indirects (perte de chance, manque à gagner, atteinte à l’image, interruption d’activité), des erreurs de saisie commises par les utilisateurs, de la compromission d’identifiants imputable à un utilisateur, ni des événements de force majeure ou pannes d’infrastructures tierces hors de son contrôle.
              </p>
              <p>
                <strong>Suspension :</strong> nous nous réservons le droit de suspendre temporairement ou de restreindre l’accès à un compte ou à un établissement en cas de risque de sécurité, de violation grave des présentes conditions, de fraude suspectée ou de défaut de paiement persistant après relance.
              </p>
              <p>
                <strong>Résiliation et suppression de compte :</strong> tout utilisateur ou établissement peut demander la clôture de son accès en contactant l’administrateur de l’école ou en écrivant à{' '}
                <a href="mailto:megafixatecheduc@gmail.com" className="text-[#013efb] hover:underline font-medium">
                  megafixatecheduc@gmail.com
                </a>. Le sort des données après résiliation (export, archivage légal ou suppression) suit les modalités détaillées dans notre{' '}
                <Link to="/confidentialite#conservation" className="text-[#013efb] hover:underline font-medium">
                  Politique de confidentialité
                </Link>.
              </p>
            </section>

            {/* 12 */}
            <section id="contact" className="scroll-mt-24 pt-10 border-t border-slate-200 space-y-5">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                <span className="tabular-nums text-slate-400 font-medium mr-2.5 text-xl">12.</span>
                Modifications, droit applicable et contact
              </h2>
              <p>
                <strong>Évolution des conditions :</strong> MégafixaEduc Pro peut actualiser les présentes CGU afin de refléter l’ajout de fonctionnalités, l’évolution technique des intégrations ou de nouvelles obligations légales. La date de dernière mise à jour figure en tête du document. La poursuite de l’utilisation de la plateforme après publication vaut acceptation des conditions révisées.
              </p>
              <p>
                <strong>Règlement amiable et droit applicable :</strong> en cas de différend relatif à l’interprétation ou à l’exécution des présentes conditions, les parties s’efforcent de trouver une solution amiable avant tout recours. À défaut d’accord, le litige est soumis aux règles légales et juridictions compétentes du siège de l’éditeur, sous réserve des dispositions impératives protectrices applicables à l’utilisateur.
              </p>
              <p>
                <strong>Nullité partielle :</strong> si l’une des stipulations des présentes conditions est déclarée nulle ou inapplicable, les autres clauses conservent pleinement leur validité et leur portée.
              </p>

              <div className="pt-2 space-y-2 text-sm text-slate-800">
                <p className="font-semibold text-slate-900">MégafixaEduc Pro — Support juridique &amp; Administration</p>
                <p className="inline-flex items-center gap-2">
                  <Mail size={15} className="text-slate-400" />
                  <a href="mailto:megafixatecheduc@gmail.com" className="text-[#013efb] hover:underline font-medium">
                    megafixatecheduc@gmail.com
                  </a>
                </p>
                <p className="text-slate-500">
                  Vous pouvez également consulter notre{' '}
                  <Link to="/confidentialite" className="text-[#013efb] hover:underline">
                    Politique de confidentialité
                  </Link>
                  .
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
            <Link to="/confidentialite" className="hover:text-slate-900 transition-colors">Confidentialité</Link>
            <Link to="/login" className="hover:text-slate-900 transition-colors">Connexion</Link>
            <a href="mailto:megafixatecheduc@gmail.com" className="hover:text-slate-900 transition-colors">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
