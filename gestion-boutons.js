
// ==========================================
// GESTION DES BOUTONS AGENT / CLIENT
// ITEKA KURI TWESE
// ==========================================

(function () {
    "use strict";

    const DEFINITIONS = [

        // ==================================
        // BOUTONS AGENT - MENUS
        // ==================================

        { audience: "AGENT", id: "agent_menu_clients", label: "Menu Clients", selector: '.menu-agent button[data-section="sectionClients"]' },
        { audience: "AGENT", id: "agent_menu_epargnes", label: "Menu Épargne", selector: '.menu-agent button[data-section="sectionEpargnes"]' },
        { audience: "AGENT", id: "agent_menu_credits", label: "Menu Crédits", selector: '.menu-agent button[data-section="sectionCredits"]' },
        { audience: "AGENT", id: "agent_menu_echeances", label: "Menu Échéances", selector: '.menu-agent button[data-section="sectionEcheances"]' },
        { audience: "AGENT", id: "agent_menu_remboursements", label: "Menu Remboursements", selector: '.menu-agent button[data-section="sectionRemboursements"]' },
        { audience: "AGENT", id: "agent_menu_caisse", label: "Menu Ma Caisse", selector: '.menu-agent button[data-section="sectionCaisse"]' },
        { audience: "AGENT", id: "agent_menu_commissions", label: "Menu Mes Commissions", selector: '.menu-agent button[data-section="sectionCommissions"]' },
        { audience: "AGENT", id: "agent_menu_demandes", label: "Menu Demandes Admin", selector: '.menu-agent button[data-section="sectionDemandes"]' },

        // ==================================
        // BOUTONS AGENT - ACTIONS
        // ==================================

        { audience: "AGENT", id: "agent_deconnexion", label: "Déconnexion Agent", selector: '#btnDeconnexion' },
        { audience: "AGENT", id: "agent_voir_echeances", label: "Voir échéances", selector: '#btnVoirEcheances' },
        { audience: "AGENT", id: "agent_ajouter_client", label: "Ajouter client", selector: '#btnAjouterClient' },
        { audience: "AGENT", id: "agent_voir_clients", label: "Voir clients", selector: '#btnVoirClients' },
        { audience: "AGENT", id: "agent_fermer_clients", label: "Fermer clients", selector: '#btnFermerClients' },
        { audience: "AGENT", id: "agent_enregistrer_client", label: "Enregistrer client", selector: '#btnEnregistrerClient' },
        { audience: "AGENT", id: "agent_annuler_client", label: "Annuler client", selector: '#btnAnnulerClient' },
        { audience: "AGENT", id: "agent_enregistrer_epargne", label: "Enregistrer épargne", selector: '#btnEnregistrerEpargne' },
        { audience: "AGENT", id: "agent_afficher_epargnes", label: "Afficher épargnes", selector: '#btnAfficherEpargnes' },
        { audience: "AGENT", id: "agent_enregistrer_credit", label: "Enregistrer crédit", selector: '#btnEnregistrerCredit' },
        { audience: "AGENT", id: "agent_enregistrer_remboursement", label: "Enregistrer remboursement", selector: '#btnEnregistrerRemboursement' },
        { audience: "AGENT", id: "agent_retour_remboursement", label: "Retour remboursement", selector: '#btnRetourRemboursement' },
        { audience: "AGENT", id: "agent_voir_caisse", label: "Voir caisse", selector: '#btnVoirCaisse' },
        { audience: "AGENT", id: "agent_fermer_caisse", label: "Fermer caisse", selector: '#btnFermerCaisse' },
        { audience: "AGENT", id: "agent_voir_demandes", label: "Voir demandes", selector: '#btnVoirDemandes' },

        // Boutons créés dynamiquement dans tableau-agent.js
        { audience: "AGENT", id: "agent_creer_compte_client", label: "Créer compte Client", selector: '[data-gestion-bouton="agent_creer_compte_client"]' },
        { audience: "AGENT", id: "agent_accepter_demande", label: "Accepter demande", selector: '[data-gestion-bouton="agent_accepter_demande"]' },
        { audience: "AGENT", id: "agent_refuser_demande", label: "Refuser demande", selector: '[data-gestion-bouton="agent_refuser_demande"]' },

        // ==================================
        // BOUTONS CLIENT - MENUS
        // ==================================

        { audience: "CLIENT", id: "client_menu_accueil", label: "Menu Accueil", selector: '.client-menu[data-section="accueil"]' },
        { audience: "CLIENT", id: "client_menu_epargnes", label: "Menu Mes Épargnes", selector: '.client-menu[data-section="epargnes"]' },
        { audience: "CLIENT", id: "client_menu_credits", label: "Menu Mes Crédits", selector: '.client-menu[data-section="credits"]' },
        { audience: "CLIENT", id: "client_menu_remboursements", label: "Menu Mes Remboursements", selector: '.client-menu[data-section="remboursements"]' },
        { audience: "CLIENT", id: "client_menu_echeances", label: "Menu Mes Échéances", selector: '.client-menu[data-section="echeances"]' },
        { audience: "CLIENT", id: "client_menu_bonus", label: "Menu Bonus", selector: '.client-menu[data-section="bonus"]' },
        { audience: "CLIENT", id: "client_menu_invitation", label: "Menu Invitation", selector: '.client-menu[data-section="invitation"]' },
        { audience: "CLIENT", id: "client_menu_transfert", label: "Menu Transfert", selector: '.client-menu[data-section="transfert"]' },
        { audience: "CLIENT", id: "client_menu_motdepasse", label: "Menu Mot de passe", selector: '.client-menu[data-section="motdepasse"]' },

        // ==================================
        // BOUTONS CLIENT - ACTIONS
        // ==================================

        { audience: "CLIENT", id: "client_deconnexion", label: "Déconnexion Client", selector: '#btnDeconnexion' },
        { audience: "CLIENT", id: "client_demander_credit", label: "Demander crédit", selector: '#btnDemanderCredit' },
        { audience: "CLIENT", id: "client_envoyer_demande_credit", label: "Envoyer demande crédit", selector: '#btnEnvoyerDemandeCredit' },
        { audience: "CLIENT", id: "client_annuler_demande_credit", label: "Annuler demande crédit", selector: '#btnAnnulerDemandeCredit' },
        { audience: "CLIENT", id: "client_effectuer_transfert", label: "Effectuer transfert", selector: '#btnEffectuerTransfert' },
        { audience: "CLIENT", id: "client_copier_code", label: "Copier code parrainage", selector: '#btnCopierCodeParrainage' },
        { audience: "CLIENT", id: "client_copier_lien", label: "Copier lien invitation", selector: '#btnCopierLienInvitation' },
        { audience: "CLIENT", id: "client_partager_invitation", label: "Partager invitation", selector: '#btnPartagerInvitation' },
        { audience: "CLIENT", id: "client_changer_motdepasse", label: "Changer mot de passe", selector: '#btnChangerMotDePasse' }
    ];

    window.GESTION_BOUTONS_DEFINITIONS = DEFINITIONS;

    let audience = null;
    let etatsBoutons = {};

    function determinerAudience() {
        if (document.querySelector(".menu-agent")) {
            return "AGENT";
        }

        if (document.querySelector(".client-menu")) {
            return "CLIENT";
        }

        return null;
    }

    function appliquerEtat(definition, element) {
        const etat = etatsBoutons[definition.id] || "ACTIF";

        // Garder l'affichage initial pour pouvoir le restaurer
        if (!element.dataset.gestionDisplayInitial) {
            element.dataset.gestionDisplayInitial = element.style.display || "";
        }

        if (etat === "MASQUE") {
            element.style.display = "none";
            element.setAttribute("data-gestion-masque", "true");
            element.classList.remove("gestion-bouton-desactive");
            element.removeAttribute("aria-disabled");
            return;
        }

        // Restaurer l'affichage initial
        element.style.display = element.dataset.gestionDisplayInitial;
        element.removeAttribute("data-gestion-masque");

        if (etat === "DESACTIVE") {
            element.classList.add("gestion-bouton-desactive");
            element.setAttribute("aria-disabled", "true");
            element.setAttribute("data-gestion-desactive", "true");
        } else {
            element.classList.remove("gestion-bouton-desactive");
            element.removeAttribute("aria-disabled");
            element.removeAttribute("data-gestion-desactive");
        }
    }

    function appliquerTousLesEtats() {
        if (!audience) return;

        DEFINITIONS
            .filter(item => item.audience === audience)
            .forEach(function(definition) {
                document.querySelectorAll(definition.selector)
                    .forEach(function(element) {
                        appliquerEtat(definition, element);
                    });
            });
    }

    async function chargerEtatsBoutons() {
        if (!audience) return;

        const { data, error } = await supabaseClient
            .from("gestion_boutons")
            .select("bouton_id, etat")
            .eq("audience", audience);

        if (error) {
            console.error(
                "ERREUR CHARGEMENT GESTION BOUTONS :",
                error
            );
            return;
        }

        etatsBoutons = {};

        (data || []).forEach(function(item) {
            etatsBoutons[item.bouton_id] = item.etat;
        });

        appliquerTousLesEtats();
    }

    // Empêcher l'utilisation des boutons DESACTIVE
    document.addEventListener("click", function(event) {
        const bouton = event.target.closest("button, input[type='button'], input[type='submit']");

        if (!bouton) return;

        if (bouton.getAttribute("data-gestion-desactive") === "true") {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }, true);

    // Style visuel des boutons désactivés
    const style = document.createElement("style");
    style.textContent = `
        .gestion-bouton-desactive {
            opacity: 0.45 !important;
            cursor: not-allowed !important;
        }
    `;
    document.head.appendChild(style);

    function demarrerGestionBoutons() {
        audience = determinerAudience();

        if (!audience) return;

        chargerEtatsBoutons();

        // Appliquer aussi les états aux boutons créés dynamiquement
        const observateur = new MutationObserver(function() {
            appliquerTousLesEtats();
        });

        observateur.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            demarrerGestionBoutons
        );
    } else {
        demarrerGestionBoutons();
    }

})();
