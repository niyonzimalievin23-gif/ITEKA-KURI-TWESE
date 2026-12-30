
const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
        auth: {
            storage: window.sessionStorage,
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true
        }
    }
);

// ==========================================
// DECONNEXION AUTOMATIQUE APRES INACTIVITE
// PARAMETRE DEFINI PAR ADMIN
// ==========================================

let DELAI_INACTIVITE = 5 * 60 * 1000;
let minuterieInactivite;

async function chargerDelaiInactivite() {

    const { data, error } = await supabaseClient
        .from("parametres")
        .select("periode_inactivite")
        .eq("id", 1)
        .single();

    if (!error && data &&
        Number.isInteger(Number(data.periode_inactivite)) &&
        Number(data.periode_inactivite) >= 1) {

        DELAI_INACTIVITE =
            Number(data.periode_inactivite) * 60 * 1000;
    }

    demarrerSurveillanceInactivite();
}

function reinitialiserMinuterieInactivite() {

    sessionStorage.setItem(
        "iteka_derniere_activite",
        Date.now().toString()
    );

    clearTimeout(minuterieInactivite);

    minuterieInactivite = setTimeout(async function() {

        await supabaseClient.auth.signOut();

        sessionStorage.removeItem("iteka_derniere_activite");

        alert("Votre session a expiré après une période d'inactivité.");

        window.location.href = "index.html";

    }, DELAI_INACTIVITE);
}

function demarrerSurveillanceInactivite() {

    const derniereActivite = Number(
        sessionStorage.getItem("iteka_derniere_activite")
    );

    if (
        derniereActivite &&
        Date.now() - derniereActivite >= DELAI_INACTIVITE
    ) {
        supabaseClient.auth.signOut().then(function() {
            sessionStorage.removeItem("iteka_derniere_activite");
            window.location.href = "index.html";
        });

        return;
    }

    reinitialiserMinuterieInactivite();

    [
        "mousemove",
        "mousedown",
        "keydown",
        "scroll",
        "touchstart",
        "click"
    ].forEach(function(evenement) {

        window.addEventListener(
            evenement,
            reinitialiserMinuterieInactivite
        );

    });
}

chargerDelaiInactivite();

// ======================================
// KUGENZURA KO CLIENT YINJIYE
// ======================================

async function verifierClient() {

    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !userData.user) {
        window.location.href = "index.html";
        return;
    }

    const user = userData.user;

    if (user.user_metadata?.role !== "client") {
        alert("Accès réservé aux Clients.");
        await supabaseClient.auth.signOut();
        window.location.href = "index.html";
        return;
    }

    const { data: client, error: clientError } =
        await supabaseClient
            .from("clients")
            .select("id, code_client, nom_complet, telephone, code_parrainage")
            .eq("auth_user_id", user.id)
            .maybeSingle();

    if (clientError || !client) {
        alert("Profil Client introuvable.");
        return;
    }
window.clientConnecte = client;
    document.getElementById("messageClient").textContent =
        "Bienvenue " + client.nom_complet +
        " | Code Client : " + client.code_client +
        " | Téléphone : " + client.telephone;
    await chargerEpargnes(client.id);
await chargerCredits(client.id);
await chargerEcheances(client.id);
await chargerRemboursements(client.id);
console.log("CLIENT ID POUR BONUS :", client.id);
await chargerBonusClient(client.id);
await chargerMesDemandesCredit();
    await chargerBonusClient(client.id);
await chargerInvitationClient(client);
await chargerMesDemandesCredit();
console.log("CHARGEMENT BONUS TERMINÉ");

console.log("APPEL REMBOURSEMENTS EFFECTUÉ");

if (navigator.onLine) {
    await synchroniserTransfertsClientsEnAttente();
}
}

// ======================================
// DECONNEXION
// ======================================

document.getElementById("btnDeconnexion")
    .addEventListener("click", async function() {

        const { error } = await supabaseClient.auth.signOut();

        if (error) {
            alert("Erreur de déconnexion : " + error.message);
            return;
        }

        window.location.href = "index.html";
    });

verifierClient();

// ======================================
// CHARGER LES EPARGNES DU CLIENT
// ======================================

async function chargerEpargnes(clientId) {

    const zone = document.getElementById("listeEpargnes");
    const totalZone = document.getElementById("totalEpargnes");

    zone.textContent = "Chargement des épargnes...";

    const { data: epargnes, error } = await supabaseClient
        .from("epargnes")
        .select("type_operation, montant, date_operation, observation")
        .eq("client_id", clientId)
        .order("date_operation", { ascending: false });

    if (error) {
   console.error("ERREUR EPARGNES :", error);
    zone.textContent = "Erreur : " + error.message;
    return;
}

    let total = 0;

    (epargnes || []).forEach(function(operation) {
        const montant = Number(operation.montant) || 0;

        if (operation.type_operation?.toLowerCase() === "depot") {
            total += montant;
        } else if (operation.type_operation?.toLowerCase() === "retrait") {
            total -= montant;
        }
    });

    totalZone.textContent =
        total.toLocaleString("fr-FR") + " BIF";

    if (!epargnes || epargnes.length === 0) {
        zone.textContent = "Aucune opération d'épargne.";
        return;
    }

    zone.innerHTML = "";

    epargnes.forEach(function(operation) {

        const ligne = document.createElement("div");

        ligne.style.padding = "12px";
        ligne.style.borderBottom = "1px solid #ddd";

        ligne.textContent =
            operation.type_operation + " | " +
            Number(operation.montant).toLocaleString("fr-FR") +
            " BIF | " +
            new Date(operation.date_operation).toLocaleDateString("fr-FR");

        zone.appendChild(ligne);
    });
}

// ======================================
// CHARGER LES CREDITS DU CLIENT
// ======================================

async function chargerCredits(clientId) {

    const zone = document.getElementById("listeCredits");

    zone.textContent = "Chargement des crédits...";

    const { data: credits, error } = await supabaseClient
        .from("credits")
        .select(`
            montant_credit,
            taux_interet,
            montant_total,
            date_credit,
            date_echeance,
            statut,
            duree
        `)
        .eq("client_id", clientId)
        .order("date_credit", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    if (!credits || credits.length === 0) {
        zone.textContent = "Aucun crédit trouvé.";
        return;
    }

    zone.innerHTML = "";

    credits.forEach(function(credit) {

        const carte = document.createElement("div");

        carte.style.padding = "15px";
        carte.style.marginBottom = "15px";
        carte.style.border = "1px solid #ddd";
        carte.style.borderRadius = "8px";

        const montant = Number(credit.montant_credit || 0);
        const total = Number(credit.montant_total || 0);

        carte.innerHTML = `
            <h3>Crédit - ${credit.statut || ""}</h3>
            <p>Montant du crédit : ${montant.toLocaleString("fr-FR")} BIF</p>
            <p>Taux d'intérêt : ${Number(credit.taux_interet || 0)} %</p>
            <p>Montant total à rembourser : ${total.toLocaleString("fr-FR")} BIF</p>
            <p>Durée : ${credit.duree || 0} mois</p>
            <p>Date du crédit : ${credit.date_credit || ""}</p>
            <p>Date d'échéance : ${credit.date_echeance || ""}</p>
        `;

        zone.appendChild(carte);
    });
}
// ======================================
// CHARGER LES ECHEANCES DU CLIENT
// ======================================

async function chargerEcheances(clientId) {

    const zone = document.getElementById("listeEcheances");

    zone.textContent = "Chargement des échéances...";

    const { data: echeances, error } = await supabaseClient
        .from("echeances")
        .select(`
            numero_echeance,
            date_echeance,
            capital_prevu,
            interet_prevu,
            montant_prevu,
            montant_paye,
            montant_amende,
            statut,
            credit_id
        `)
        .in(
            "credit_id",
            (await supabaseClient
                .from("credits")
                .select("id")
                .eq("client_id", clientId)
            ).data?.map(c => c.id) || []
        )
        .order("date_echeance", { ascending: true });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    if (!echeances || echeances.length === 0) {
        zone.textContent = "Aucune échéance trouvée.";
        return;
    }

    zone.innerHTML = "";

    echeances.forEach(function(e) {

        const carte = document.createElement("div");

        carte.style.padding = "15px";
        carte.style.marginBottom = "15px";
        carte.style.border = "1px solid #ddd";
        carte.style.borderRadius = "8px";

        carte.innerHTML = `
            <h3>Échéance N° ${e.numero_echeance}</h3>
            <p>Date : ${e.date_echeance || ""}</p>
            <p>Capital : ${Number(e.capital_prevu || 0).toLocaleString("fr-FR")} BIF</p>
            <p>Intérêts : ${Number(e.interet_prevu || 0).toLocaleString("fr-FR")} BIF</p>
            <p>Montant prévu : ${Number(e.montant_prevu || 0).toLocaleString("fr-FR")} BIF</p>
            <p>Montant payé : ${Number(e.montant_paye || 0).toLocaleString("fr-FR")} BIF</p>
            <p>Amende : ${Number(e.montant_amende || 0).toLocaleString("fr-FR")} BIF</p>
            <p>Statut : ${e.statut || ""}</p>
        `;

        zone.appendChild(carte);
    });
}
// ======================================
// CHARGER LES REMBOURSEMENTS DU CLIENT
// ======================================

async function chargerRemboursements(clientId) {

    const zone = document.getElementById("listeRemboursements");

    zone.textContent = "Chargement des remboursements...";

    const { data: remboursements, error } = await supabaseClient
        .from("remboursements")
        .select(`
            montant_rembourse,
            date_remboursement,
            capital_paye,
            interet_paye,
            amende_payee,
            interet_retard_paye,
            observation
        `)
        .eq("client_id", clientId)
        .order("date_remboursement", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    if (!remboursements || remboursements.length === 0) {
        zone.textContent = "Aucun remboursement trouvé.";
        return;
    }

    zone.innerHTML = "";

    remboursements.forEach(function(r) {

        const carte = document.createElement("div");

        carte.style.padding = "15px";
        carte.style.marginBottom = "15px";
        carte.style.border = "1px solid #ddd";
        carte.style.borderRadius = "8px";

        carte.innerHTML = `
            <h3>Remboursement</h3>
            <p>Date : ${r.date_remboursement || ""}</p>
            <p>Montant remboursé : ${Number(r.montant_rembourse || 0).toLocaleString("fr-FR")} BIF</p>
            <p>Capital payé : ${Number(r.capital_paye || 0).toLocaleString("fr-FR")} BIF</p>
            <p>Intérêt payé : ${Number(r.interet_paye || 0).toLocaleString("fr-FR")} BIF</p>
            <p>Amende payée : ${Number(r.amende_payee || 0).toLocaleString("fr-FR")} BIF</p>
            <p>Intérêt de retard payé : ${Number(r.interet_retard_paye || 0).toLocaleString("fr-FR")} BIF</p>
            <p>Observation : ${r.observation || ""}</p>
        `;

        zone.appendChild(carte);
    });
}
// ======================================
// NAVIGATION DES MENUS CLIENT
// ======================================

const boutonsMenus = document.querySelectorAll(".client-menu");
const sectionsClient = document.querySelectorAll(".client-section");

boutonsMenus.forEach(function(bouton) {

    bouton.addEventListener("click", function() {

        const sectionChoisie = bouton.dataset.section;

        sectionsClient.forEach(function(section) {
            section.hidden = true;
        });

        document.getElementById(sectionChoisie).hidden = false;

        boutonsMenus.forEach(function(btn) {
            btn.classList.remove("active");
        });

        bouton.classList.add("active");
    });

});



// ======================================
// CLIENT UNIQUE POUR VERIFICATION MOT DE PASSE
// ======================================

let clientVerificationMotDePasse = null;

function obtenirClientVerificationMotDePasse() {

    if (!clientVerificationMotDePasse) {

        clientVerificationMotDePasse = window.supabase.createClient(
            SUPABASE_URL,
            SUPABASE_ANON_KEY,
            {
                auth: {
                    persistSession: false,
                    autoRefreshToken: false,
                    detectSessionInUrl: false,
                    storageKey: "iteka-verification-mot-de-passe"
                }
            }
        );
    }

    return clientVerificationMotDePasse;
}


// ======================================
// VERIFICATION MOT DE PASSE CLIENT
// ======================================

async function verifierMotDePasseClient(motDePasse) {

    if (!motDePasse) {
        return false;
    }

    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !userData.user || !userData.user.email) {
        alert("Session invalide. Veuillez vous reconnecter.");
        return false;
    }

    const utilisateurActuel = userData.user;

    try {

        const clientVerification =
            obtenirClientVerificationMotDePasse();

        const { data, error } =
            await clientVerification.auth.signInWithPassword({
                email: utilisateurActuel.email,
                password: motDePasse
            });

        if (
            error ||
            !data.user ||
            !data.session ||
            data.user.id !== utilisateurActuel.id
        ) {
            return false;
        }

        const { data: sessionData, error: sessionError } =
            await supabaseClient.auth.setSession({
                access_token: data.session.access_token,
                refresh_token: data.session.refresh_token
            });

        if (
            sessionError ||
            !sessionData.session ||
            !sessionData.user ||
            sessionData.user.id !== utilisateurActuel.id
        ) {
            console.error(
                "ERREUR MISE A JOUR SESSION :",
                sessionError
            );
            return false;
        }

        console.log("MOT DE PASSE VERIFIE ET SESSION ACTUALISEE.");

        return true;

    } catch (e) {

        console.error("ERREUR VERIFICATION MOT DE PASSE:", e);
        return false;

    }
}

// ======================================
// EFFECTUER UN TRANSFERT CLIENT
// ======================================

const btnTransfert = document.getElementById(
    "btnEffectuerTransfert"
);

if (btnTransfert) {

    btnTransfert.addEventListener("click", async function() {

        const code = document.getElementById(
            "codeDestinataire"
        ).value.trim();

        const montant = Number(
            document.getElementById("montantTransfert").value
        );

        const message = document.getElementById(
            "messageTransfert"
        );

        if (!code) {
            message.textContent = "Veuillez saisir le code du destinataire.";
            return;
        }

        if (!Number.isInteger(montant) || montant <= 0) {
            message.textContent = "Montant invalide.";
            return;
        }

        if (!window.clientConnecte || !window.clientConnecte.id) {
            message.textContent = "Profil client introuvable.";
            return;
        }

        if (!confirm(
            "Confirmez-vous ce transfert de " +
            montant.toLocaleString("fr-FR") + " BIF ?"
        )) {
            return;
        }

        btnTransfert.disabled = true;

        try {

            // ==================================
            // MODE HORS LIGNE
            // ==================================

            if (!navigator.onLine) {

                const operationId = crypto.randomUUID();

                if (
                    !window.ItekaOffline ||
                    !window.ItekaOffline.sauvegarderTransfertClientOffline
                ) {
                    throw new Error("Module de stockage hors ligne indisponible.");
                }

                await window.ItekaOffline.sauvegarderTransfertClientOffline(
                    window.clientConnecte.id,
                    code,
                    montant,
                    operationId
                );

                message.textContent =
                    "Demande de transfert enregistrée hors ligne. " +
                    "Elle sera envoyée lorsque la connexion Internet reviendra. " +
                    "Le transfert n'est pas encore effectué.";

                document.getElementById("codeDestinataire").value = "";
                document.getElementById("montantTransfert").value = "";

                return;
            }

            // ==================================
            // MODE EN LIGNE : VERIFICATION
            // ==================================

            const motDePasse = prompt(
                "Veuillez saisir votre mot de passe pour confirmer le transfert :"
            );

            if (motDePasse === null || motDePasse === "") {
                message.textContent =
                    "Transfert annulé : mot de passe requis.";
                return;
            }

            message.textContent = "Vérification du mot de passe...";

            const motDePasseValide =
                await verifierMotDePasseClient(motDePasse);

            if (!motDePasseValide) {
                message.textContent =
                    "Mot de passe incorrect. Transfert refusé.";
                alert("Mot de passe incorrect. Aucun transfert effectué.");
                return;
            }

            // ==================================
            // EXECUTION AVEC IDENTIFIANT UNIQUE
            // ==================================

            const operationId = crypto.randomUUID();

            message.textContent = "Transfert en cours...";

            const { data, error } = await supabaseClient.rpc(
                "effectuer_transfert_client_offline",
                {
                    p_operation_id: operationId,
                    p_code_destinataire: code,
                    p_montant: montant
                }
            );

            if (error) {
                message.textContent = "Erreur : " + error.message;
                return;
            }

            if (!data || !data.success) {
                message.textContent = "Transfert non effectué.";
                return;
            }

            message.textContent =
                "Transfert effectué avec succès ! " +
                "Destinataire : " + data.destinataire +
                " | Montant : " +
                Number(data.montant).toLocaleString("fr-FR") +
                " BIF | Frais : " +
                Number(data.frais).toLocaleString("fr-FR") +
                " BIF";

            document.getElementById("codeDestinataire").value = "";
            document.getElementById("montantTransfert").value = "";

            await verifierClient();

        } catch (error) {

            message.textContent =
                "Erreur : " + error.message;

        } finally {

            btnTransfert.disabled = false;

        }

    });

}

// ======================================
// CHANGER LE MOT DE PASSE DU CLIENT
// ======================================

const btnChangerMotDePasse = document.getElementById(
    "btnChangerMotDePasse"
);

if (btnChangerMotDePasse) {

    btnChangerMotDePasse.addEventListener("click", async function() {

        const ancien = document.getElementById("ancienMotDePasse").value;
        const nouveau = document.getElementById("nouveauMotDePasse").value;
        const confirmation = document.getElementById("confirmerMotDePasse").value;
        const message = document.getElementById("messageMotDePasse");

        if (!ancien || !nouveau || !confirmation) {
            message.textContent = "Veuillez remplir tous les champs.";
            return;
        }

        if (nouveau.length < 8) {
            message.textContent = "Le nouveau mot de passe doit contenir au moins 8 caractères.";
            return;
        }

        if (nouveau !== confirmation) {
            message.textContent = "Les deux nouveaux mots de passe ne correspondent pas.";
            return;
        }

        const { data: userData, error: userError } =
            await supabaseClient.auth.getUser();

        if (userError || !userData.user || !userData.user.email) {
            message.textContent = "Impossible de vérifier votre compte.";
            return;
        }

        const { error: connexionError } =
            await supabaseClient.auth.signInWithPassword({
                email: userData.user.email,
                password: ancien
            });

        if (connexionError) {
            message.textContent = "Ancien mot de passe incorrect.";
            return;
        }

        const { error } = await supabaseClient.auth.updateUser({
            password: nouveau
        });

        if (error) {
            message.textContent = "Erreur : " + error.message;
            return;
        }

        message.textContent = "Mot de passe modifié avec succès.";

        document.getElementById("ancienMotDePasse").value = "";
        document.getElementById("nouveauMotDePasse").value = "";
        document.getElementById("confirmerMotDePasse").value = "";
    });
}

// ======================================
// BONUS ZANJE - CLIENT
// BONUS TRANSFERT + BONUS CREDIT
// ======================================

async function chargerBonusClient(clientId) {

    const totalGagnes = document.getElementById("monTotalBonusGagnes");
    const bonusAttente = document.getElementById("monBonusAttente");
    const bonusPayes = document.getElementById("monBonusPayes");
    const historique = document.getElementById("historiqueMesBonus");

    historique.textContent = "Chargement des bonus...";
console.log("FONCTION BONUS CLIENT YATANGUYE :", clientId);
    // 1. BONUS ZA TRANSFERT
    const { data: bonusTransfert, error: erreurTransfert } =
        await supabaseClient
            .from("historique_bonus_clients")
            .select("role_bonus, montant_transfert, pourcentage, montant_bonus, statut, date_bonus, date_paiement")
            .eq("client_id", clientId)
            .order("date_bonus", { ascending: false });

    if (erreurTransfert) {
        historique.textContent = "Erreur de chargement des bonus transfert.";
        console.error(erreurTransfert);
        return;
    }

  // 2. BONUS ZO KWISHURA CREDIT
const { data: bonusCredit, error: erreurCredit } =
    await supabaseClient
        .from("historique_bonus_credits")
        .select("credit_id, montant_interet, pourcentage, montant_bonus, date_bonus")
        .eq("client_id", clientId)
        .order("date_bonus", { ascending: false });

console.log("BONUS CREDIT DATA :", bonusCredit);
console.log("ERREUR BONUS CREDIT :", erreurCredit);

if (erreurCredit) {
    historique.textContent = "Erreur de chargement des bonus crédit.";
    console.error(erreurCredit);
    return;
} 

    const transferts = bonusTransfert || [];
    const credits = bonusCredit || [];

    const totalTransfert = transferts.reduce(
        (s, b) => s + Number(b.montant_bonus || 0), 0
    );

    const totalCredit = credits.reduce(
        (s, b) => s + Number(b.montant_bonus || 0), 0
    );

    const total = totalTransfert + totalCredit;

    const attente = transferts
        .filter(b => b.statut === "EN_ATTENTE")
        .reduce((s, b) => s + Number(b.montant_bonus || 0), 0);

    const payes = transferts
        .filter(b => b.statut === "PAYE")
        .reduce((s, b) => s + Number(b.montant_bonus || 0), 0)
        + totalCredit;

    totalGagnes.textContent = total.toLocaleString("fr-FR") + " BIF";
    bonusAttente.textContent = attente.toLocaleString("fr-FR") + " BIF";
    bonusPayes.textContent = payes.toLocaleString("fr-FR") + " BIF";
console.log("TOTAL BONUS GAGNES :", total);
console.log("BONUS EN ATTENTE :", attente);
console.log("BONUS PAYES :", payes);
    // 3. GUSHIRA BONUS ZOSE HAMWE MU HISTORIQUE
    const liste = [
        ...transferts.map(b => ({
            type: "Bonus transfert",
            description: b.role_bonus === "EXPEDITEUR"
                ? "Expéditeur"
                : "Bénéficiaire",
            montant: b.montant_bonus,
            pourcentage: b.pourcentage,
            base: b.montant_transfert,
            statut: b.statut === "PAYE" ? "Payé" : "En attente",
            date: b.date_bonus
        })),

        ...credits.map(b => ({
            type: "Bonus remboursement crédit",
            description: "Crédit terminé",
            montant: b.montant_bonus,
            pourcentage: b.pourcentage,
            base: b.montant_interet,
            statut: "Ajouté à l'épargne",
            date: b.date_bonus
        }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date));

    if (liste.length === 0) {
        historique.textContent = "Aucun bonus pour le moment.";
        return;
    }

    historique.innerHTML = liste.map(b => `
        <div class="bonus-item">
            <p>Type : ${b.type}</p>
            <p>${b.description}</p>
            <p>Base de calcul : ${Number(b.base).toLocaleString("fr-FR")} BIF</p>
            <p>Bonus : ${Number(b.montant).toLocaleString("fr-FR")} BIF (${b.pourcentage}%)</p>
            <p>Statut : ${b.statut}</p>
            <p>Date : ${new Date(b.date).toLocaleDateString("fr-FR")}</p>
        </div>
    `).join("");
}
// ======================================
// DEMANDE DE CREDIT - CLIENT
// ======================================

document.getElementById("btnDemanderCredit")
.addEventListener("click", function() {

    document.getElementById("formulaireDemandeCredit").hidden = false;

});

document.getElementById("btnAnnulerDemandeCredit")
.addEventListener("click", function() {

    document.getElementById("formulaireDemandeCredit").hidden = true;

});


// ======================================
// ENVOYER UNE DEMANDE DE CREDIT
// ======================================

document.getElementById("btnEnvoyerDemandeCredit")
.addEventListener("click", async function() {

    const montant = Number(
        document.getElementById("montantDemandeCredit").value
    );

    const duree = Number(
        document.getElementById("dureeDemandeCredit").value
    );

    const observation =
        document.getElementById("observationDemandeCredit").value;

    const message =
        document.getElementById("messageDemandeCredit");

    if (!montant || montant <= 0 ||
        !Number.isInteger(duree) || duree <= 0) {

        message.textContent =
            "Veuillez saisir un montant et une durée valides.";
        return;
    }

    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !userData.user) {
        message.textContent =
            "Session invalide. Veuillez vous reconnecter.";
        return;
    }

    const { data: client, error: clientError } =
        await supabaseClient
            .from("clients")
            .select("id")
            .eq("auth_user_id", userData.user.id)
            .maybeSingle();

    if (clientError || !client) {
        message.textContent = "Profil client introuvable.";
        return;
    }

    message.textContent = "Envoi de la demande en cours...";

    const { error } = await supabaseClient
        .from("demandes_credits")
        .insert({
            client_id: client.id,
            montant: montant,
            duree: duree,
            observation: observation || null
        });

    if (error) {
        console.error("ERREUR DEMANDE CREDIT :", error);
        message.textContent =
            "Erreur : " + error.message;
        return;
    }

    message.textContent =
        "Votre demande de crédit a été envoyée avec succès.";

    document.getElementById("montantDemandeCredit").value = "";
    document.getElementById("dureeDemandeCredit").value = "";
    document.getElementById("observationDemandeCredit").value = "";

    document.getElementById("formulaireDemandeCredit").hidden = true;

    await chargerMesDemandesCredit();
});


// ======================================
// CHARGER MES DEMANDES DE CREDIT
// ======================================

async function chargerMesDemandesCredit() {

    const zone =
        document.getElementById("listeDemandesCredit");

    zone.textContent = "Chargement de vos demandes...";

    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !userData.user) {
        zone.textContent = "Session invalide.";
        return;
    }

    const { data: client, error: clientError } =
        await supabaseClient
            .from("clients")
            .select("id")
            .eq("auth_user_id", userData.user.id)
            .maybeSingle();

    if (clientError || !client) {
        zone.textContent = "Profil client introuvable.";
        return;
    }

    const { data, error } = await supabaseClient
        .from("demandes_credits")
        .select("*")
        .eq("client_id", client.id)
        .order("date_demande", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    if (!data || data.length === 0) {
        zone.textContent = "Vous n'avez pas encore de demande de crédit.";
        return;
    }

    zone.innerHTML = "";

    data.forEach(function(demande) {

        const bloc = document.createElement("div");

        bloc.style.border = "1px solid #ccc";
        bloc.style.padding = "12px";
        bloc.style.marginBottom = "10px";
        bloc.style.borderRadius = "8px";

        let statut = demande.statut;

        if (statut === "EN_ATTENTE") {
            statut = "EN ATTENTE";
        } else if (statut === "APPROUVEE") {
            statut = "APPROUVÉE";
        } else if (statut === "REFUSEE") {
            statut = "REFUSÉE";
        }

        bloc.innerHTML = `
            <strong>Montant demandé :</strong>
            ${Number(demande.montant).toLocaleString("fr-FR")} BIF
            <br>
            <strong>Durée :</strong> ${demande.duree} mois
            <br>
            <strong>Statut :</strong> ${statut}
            <br>
            <strong>Date :</strong>
            ${new Date(demande.date_demande).toLocaleDateString("fr-FR")}
            ${
                demande.motif_refus
                ? "<br><strong>Motif du refus :</strong> " +
                  demande.motif_refus
                : ""
            }
        `;

        zone.appendChild(bloc);
    });
}
// ======================================
// INVITATION / PARRAINAGE - CLIENT
// ======================================

async function chargerInvitationClient(client) {

    const zoneCode = document.getElementById("monCodeParrainage");
    const zoneLien = document.getElementById("monLienInvitation");
    const zoneFilleuls = document.getElementById("listeMesFilleuls");

    if (!zoneCode || !zoneLien || !zoneFilleuls) {
        return;
    }

    const code = client.code_parrainage;

    if (!code) {
        zoneCode.textContent = "Code de parrainage indisponible.";
        zoneLien.value = "";
        zoneFilleuls.textContent = "Aucune information disponible.";
        return;
    }

    // Kwerekana code
    zoneCode.textContent = code;

    // Gukora lien y'invitation
    const urlInvitation = new URL("index.html", window.location.href);
    urlInvitation.searchParams.set("parrain", code);

    zoneLien.value = urlInvitation.href;

    // Charger les filleuls
    zoneFilleuls.textContent = "Chargement...";

    const { data, error } = await supabaseClient
        .from("historique_parrainage")
        .select("montant_bonus, statut, date_creation, date_paiement")
        .eq("parrain_id", client.id)
        .order("date_creation", { ascending: false });

    if (error) {
        console.error("ERREUR INVITATIONS :", error);
        zoneFilleuls.textContent =
            "Erreur de chargement : " + error.message;
        return;
    }

    if (!data || data.length === 0) {
        zoneFilleuls.textContent =
            "Vous n'avez encore invité personne.";
        return;
    }

    zoneFilleuls.innerHTML = "";

    data.forEach(function(invitation) {

        const bloc = document.createElement("div");

        bloc.style.padding = "12px";
        bloc.style.marginBottom = "10px";
        bloc.style.border = "1px solid #ddd";
        bloc.style.borderRadius = "8px";

        bloc.innerHTML = `
            <p>Bonus : ${
                Number(invitation.montant_bonus).toLocaleString("fr-FR")
            } BIF</p>

            <p>Statut : ${
                invitation.statut === "PAYE"
                ? "PAYÉ"
                : "EN ATTENTE"
            }</p>

            <p>Date : ${
                new Date(invitation.date_creation).toLocaleDateString("fr-FR")
            }</p>
        `;

        zoneFilleuls.appendChild(bloc);
    });
}


// ======================================
// COPIER LE CODE D'INVITATION
// ======================================

document.getElementById("btnCopierCodeParrainage")
    ?.addEventListener("click", async function() {

        const code = document.getElementById(
            "monCodeParrainage"
        ).textContent;

        try {
            await navigator.clipboard.writeText(code);
            alert("Code copié avec succès !");
        } catch (e) {
            alert("Impossible de copier le code.");
        }
    });


// ======================================
// COPIER LE LIEN D'INVITATION
// ======================================

document.getElementById("btnCopierLienInvitation")
    ?.addEventListener("click", async function() {

        const lien = document.getElementById(
            "monLienInvitation"
        ).value;

        try {
            await navigator.clipboard.writeText(lien);
            alert("Lien copié avec succès !");
        } catch (e) {
            alert("Impossible de copier le lien.");
        }
    });


// ======================================
// PARTAGER SUR WHATSAPP
// ======================================

document.getElementById("btnPartagerInvitation")
    ?.addEventListener("click", function() {

        const code = document.getElementById(
            "monCodeParrainage"
        ).textContent;

        const lien = document.getElementById(
            "monLienInvitation"
        ).value;

        const message =
            "Rejoignez ITEKA KURI TWESE avec mon code d'invitation : " +
            code +
            "\n\nOuvrez ce lien : " +
            lien;

        const whatsapp =
            "https://wa.me/?text=" + encodeURIComponent(message);

        window.open(whatsapp, "_blank");
    });

// ==========================================
// SYNCHRONISER LES TRANSFERTS CLIENTS
// ==========================================

let synchronisationTransfertsClientsEnCours = false;

async function synchroniserTransfertsClientsEnAttente() {

    if (!navigator.onLine) return;

    if (!window.clientConnecte || !window.clientConnecte.id) return;

    if (synchronisationTransfertsClientsEnCours) return;

    synchronisationTransfertsClientsEnCours = true;

    try {

        const operations =
            await window.ItekaOffline.lireTransfertsClientsEnAttente(
                window.clientConnecte.id
            );

        if (!operations || operations.length === 0) {
            console.log("Aucun transfert en attente.");
            return;
        }

        // Demander le mot de passe avant synchronisation
        const motDePasse = prompt(
            "Des transferts sont en attente. Veuillez saisir votre mot de passe pour les confirmer :"
        );

        if (!motDePasse) {
            console.log("Synchronisation annulée. Demandes conservées.");
            return;
        }

        const motDePasseValide =
            await verifierMotDePasseClient(motDePasse);

        if (!motDePasseValide) {
            alert("Mot de passe incorrect. Les transferts restent en attente.");
            return;
        }

        for (const operation of operations) {

            if (!navigator.onLine) break;

            const { data, error } = await supabaseClient.rpc(
                "effectuer_transfert_client_offline",
                {
                    p_operation_id: operation.operation_id,
                    p_code_destinataire: operation.donnees.code_destinataire,
                    p_montant: operation.donnees.montant
                }
            );

            if (error) {
                console.error(
                    "ERREUR TRANSFERT :",
                    operation.operation_id,
                    error
                );
                continue;
            }

            if (!data || !data.success) {
                console.error(
                    "TRANSFERT NON CONFIRMÉ :",
                    operation.operation_id
                );
                continue;
            }

            await window.ItekaOffline.supprimerTransfertClientSynchronise(
                operation.operation_id
            );

            console.log(
                "TRANSFERT SYNCHRONISÉ :",
                operation.operation_id
            );
        }

        await chargerEpargnes(window.clientConnecte.id);

    } catch (error) {

        console.error("ERREUR SYNCHRONISATION :", error);

    } finally {

        synchronisationTransfertsClientsEnCours = false;

    }
}


// Détecter le retour d'Internet
window.addEventListener("online", function() {
    synchroniserTransfertsClientsEnAttente();
});
