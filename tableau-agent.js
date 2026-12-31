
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

    if (navigator.onLine) {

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

            sessionStorage.setItem(
                "iteka_periode_inactivite_minutes",
                String(data.periode_inactivite)
            );
        }

    } else {

        const periodeSauvegardee = Number(
            sessionStorage.getItem(
                "iteka_periode_inactivite_minutes"
            )
        );

        if (Number.isInteger(periodeSauvegardee) &&
            periodeSauvegardee >= 1) {

            DELAI_INACTIVITE =
                periodeSauvegardee * 60 * 1000;
        }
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

        alert(
            "Votre session a expiré après une période d'inactivité."
        );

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

let agentConnecte = null;
async function verifierAgent() {

    // KUGENZURA INTERNET
    if (!navigator.onLine) {

        const agentSauvegarde =
            await window.ItekaOffline.lireDonneesOffline(
                "agentConnecte"
            );

        if (!agentSauvegarde || !agentSauvegarde.id) {
            alert("Aucun profil Agent sauvegardé sur cet appareil.");
            window.location.href = "index.html";
            return;
        }

        agentConnecte = agentSauvegarde;

        document.querySelector("main h3").textContent =
            "Bienvenue Agent : " + agentConnecte.nom_complet;

        return;
    }

    // KUGENZURA AGENT KURI SUPABASE
    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !userData.user) {
        window.location.href = "index.html";
        return;
    }

    const user = userData.user;

    const { data: agent, error: agentError } =
        await supabaseClient
            .from("agents")
            .select("id, nom_complet, actif")
            .eq("auth_user_id", user.id)
            .eq("actif", true)
            .maybeSingle();

    if (agentError || !agent) {
        alert("Accès réservé à un Agent actif.");
        await supabaseClient.auth.signOut();
        window.location.href = "index.html";
        return;
    }

    agentConnecte = agent;

    await window.ItekaOffline.sauvegarderDonneesOffline(
        "agentConnecte",
        agent
    );
await synchroniserOperationsEnAttente();
    document.querySelector("main h3").textContent =
        "Bienvenue Agent : " + agent.nom_complet;
}

verifierAgent();
document.getElementById("btnDeconnexion").addEventListener("click", async function() {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        alert("Erreur de déconnexion : " + error.message);
        return;
    }

    window.location.replace("index.html");
});

document.getElementById("btnAjouterClient").addEventListener("click", function() {
    document.getElementById("formulaireClient").style.display = "block";
});

document.getElementById("btnAnnulerClient").addEventListener("click", function() {
    document.getElementById("formulaireClient").style.display = "none";
});

document.getElementById("btnEnregistrerClient").addEventListener("click", async function() {

    const code = document.getElementById("codeClient").value.trim();
    const nom = document.getElementById("nomClient").value.trim();
    const telephone = document.getElementById("telephoneClient").value.trim();
    const telephoneParrain = document.getElementById("telephoneParrainClient").value.trim();
    const adresse = document.getElementById("adresseClient").value.trim();
    const numeroPiece = document.getElementById("numeroPieceClient").value.trim();
    const dateInscription = document.getElementById("dateInscriptionClient").value;

    if (
    !code ||
    !nom ||
    !telephone ||
    !telephoneParrain ||
    !dateInscription
) {
    alert("Veuillez remplir tous les champs obligatoires, y compris le téléphone du parrain.");
    return;
}

    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !userData.user) {
        alert("Veuillez vous reconnecter.");
        return;
    }

    const { data: agent, error: agentError } = await supabaseClient
        .from("agents")
        .select("id")
        .eq("auth_user_id", userData.user.id)
        .eq("actif", true)
        .maybeSingle();

    if (agentError || !agent) {
        alert("Profil Agent introuvable.");
        return;
    }

    const { data, error } = await supabaseClient.rpc(
    "enregistrer_nouveau_client",
    {
        p_code_client: code,
        p_nom_complet: nom,
        p_telephone: telephone,
        p_telephone_parrain: telephoneParrain,
        p_adresse: adresse,
        p_numero_piece: numeroPiece,
        p_date_inscription: dateInscription
    }
);

if (error) {
    alert("Erreur : " + error.message);
    return;
}

alert("Client enregistré avec succès !");

    if (error) {
        alert("Erreur : " + error.message);
        return;
    }

    alert("Client enregistré avec succès !");

    document.getElementById("codeClient").value = "";
document.getElementById("nomClient").value = "";
document.getElementById("telephoneClient").value = "";
document.getElementById("adresseClient").value = "";
document.getElementById("numeroPieceClient").value = "";
document.getElementById("dateInscriptionClient").value = "";
    document.getElementById("formulaireClient").style.display = "none";

    document.getElementById("btnVoirClients").click();
});

document.getElementById("btnVoirClients").addEventListener("click", async function() {

    const zone = document.getElementById("listeClients");
    zone.textContent = "Chargement des Clients...";

    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !userData.user) {
        zone.textContent = "Veuillez vous reconnecter.";
        return;
    }

    const { data: agent, error: agentError } = await supabaseClient
        .from("agents")
        .select("id")
        .eq("auth_user_id", userData.user.id)
        .eq("actif", true)
        .maybeSingle();

    if (agentError || !agent) {
        zone.textContent = "Profil Agent introuvable.";
        return;
    }

   const { data: clients, error } = await supabaseClient
    .from("clients")
    .select("id, code_client, nom_complet, telephone, adresse, numero_piece, date_inscription, auth_user_id")
    .eq("agent_id", agent.id)
    .order("nom_complet", { ascending: true });

if (error) {
    zone.textContent = "Erreur : " + error.message;
    return;
}

if (!clients || clients.length === 0) {
    zone.textContent = "Aucun Client trouvé.";
    return;
}

const tableau = document.createElement("table");
const entete = tableau.insertRow();

[
    "Code Client",
    "Nom complet",
    "Téléphone",
    "Adresse",
    "Numéro pièce",
    "Date inscription",
    "Compte Client"
].forEach(function(titre) {
    const cellule = document.createElement("th");
    cellule.textContent = titre;
    entete.appendChild(cellule);
});

clients.forEach(function(client) {
    const ligne = tableau.insertRow();

    [
        client.code_client,
        client.nom_complet,
        client.telephone,
        client.adresse,
        client.numero_piece,
        client.date_inscription
    ].forEach(function(valeur) {
        const cellule = ligne.insertCell();
        cellule.textContent = valeur ?? "";
    });

    const celluleAction = ligne.insertCell();

    const bouton = document.createElement("button");
    bouton.type = "button";

    if (client.auth_user_id) {
        bouton.textContent = "Compte déjà créé";
        bouton.disabled = true;
    } else {
        bouton.textContent = "Créer compte Client";
bouton.dataset.gestionBouton = "agent_creer_compte_client";
        bouton.addEventListener("click", async function() {

            const confirmation = confirm(
                "Créer un compte pour " + client.nom_complet + " ?"
            );

            if (!confirmation) return;

            bouton.disabled = true;
            bouton.textContent = "Création en cours...";

            const { data, error } =
                await supabaseClient.functions.invoke(
                    "creer-compte-client",
                    {
                        body: {
                            client_id: client.id
                        }
                    }
                );

            if (error || !data || !data.success) {
                alert(
                    "Erreur : " +
                    (data?.error || error?.message || "Création impossible.")
                );

                bouton.disabled = false;
                bouton.textContent = "Créer compte Client";
                return;
            }

            alert(data.message);
            document.getElementById("btnVoirClients").click();
        });
    }

    celluleAction.appendChild(bouton);
});

zone.replaceChildren(tableau);
});
document.getElementById("rechercheClient").addEventListener("input", function() {

    const recherche = this.value.toLowerCase();
    const tableau = document.querySelector("#listeClients table");

    if (!tableau) {
        return;
    }

    const lignes = tableau.querySelectorAll("tr");

    lignes.forEach(function(ligne, index) {

        if (index === 0) {
            return;
        }

        const code = ligne.cells[0].textContent.toLowerCase();
        const nom = ligne.cells[1].textContent.toLowerCase();

        ligne.style.display =
            code.includes(recherche) || nom.includes(recherche)
                ? ""
                : "none";
    });
});
// ======================================
// CHARGER LES CLIENTS POUR EPARGNE
// ======================================

async function chargerClientsEpargne() {

    const select = document.getElementById("clientEpargne");

    select.innerHTML = '<option value="">Chargement des Clients...</option>';

    let clients = [];

    // MODE SANS INTERNET
    if (!navigator.onLine) {

        const agentSauvegarde =
            await window.ItekaOffline.lireDonneesOffline(
                "agentConnecte"
            );

        if (!agentSauvegarde || !agentSauvegarde.id) {
            select.innerHTML = '<option value="">Agent introuvable</option>';
            return;
        }

        const clientsSauvegardes =
            await window.ItekaOffline.lireDonneesOffline(
                "clientsEpargne"
            );

        if (!clientsSauvegardes) {
            select.innerHTML = '<option value="">Clients non disponibles hors ligne</option>';
            return;
        }

        clients = clientsSauvegardes;

    } else {

        // MODE AVEC INTERNET
        const { data: userData, error: userError } =
            await supabaseClient.auth.getUser();

        if (userError || !userData.user) {
            select.innerHTML = '<option value="">Utilisateur non connecté</option>';
            return;
        }

        const { data: agent, error: agentError } =
            await supabaseClient
                .from("agents")
                .select("id")
                .eq("auth_user_id", userData.user.id)
                .eq("actif", true)
                .maybeSingle();

        if (agentError || !agent) {
            select.innerHTML = '<option value="">Agent introuvable</option>';
            return;
        }

        const { data: donneesClients, error } =
            await supabaseClient
                .from("clients")
                .select("id, nom_complet")
                .eq("agent_id", agent.id)
                .eq("actif", true)
                .order("nom_complet", { ascending: true });

        if (error) {
            select.innerHTML = '<option value="">Erreur de chargement</option>';
            alert("Erreur Clients : " + error.message);
            return;
        }

        clients = donneesClients || [];

        await window.ItekaOffline.sauvegarderDonneesOffline(
            "clientsEpargne",
            clients
        );
    }

    // AFFICHER LES CLIENTS
    select.innerHTML = '<option value="">Sélectionner un Client</option>';

    clients.forEach(function(client) {
        const option = document.createElement("option");
        option.value = client.id;
        option.textContent = client.nom_complet;
        select.appendChild(option);
    });
}

chargerClientsEpargne();
 // ======================================
// VERIFICATION MOT DE PASSE AGENT
// ======================================

async function verifierMotDePasseAgent(motDePasse) {

    if (!motDePasse || !navigator.onLine) {
        return false;
    }

    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !userData.user || !userData.user.email) {
        alert("Session invalide. Veuillez vous reconnecter.");
        return false;
    }

    const clientVerification = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_ANON_KEY,
        {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false
            }
        }
    );

    try {
        const { data, error } =
            await clientVerification.auth.signInWithPassword({
                email: userData.user.email,
                password: motDePasse
            });

        return !error && !!data.user;

    } catch (e) {
        console.error("ERREUR VERIFICATION MOT DE PASSE AGENT:", e);
        return false;
    }
}
// ======================================
// ENREGISTRER UNE OPERATION EPARGNE
// ======================================

let enregistrementEpargneEnCours = false;
let operationEpargneIdEnCours = null;
document.getElementById("btnEnregistrerEpargne")
.addEventListener("click", async function() {

    if (enregistrementEpargneEnCours) {
        alert("Une opération est déjà en cours.");
        return;
    }

    enregistrementEpargneEnCours = true;

    const bouton = this;
    bouton.disabled = true;
try {
    const clientId = document.getElementById("clientEpargne").value;
    const typeOperation = document.getElementById("typeOperationEpargne").value;
    const montant = Number(document.getElementById("montantEpargne").value);
    const dateOperation = new Date(
    document.getElementById("dateEpargne").value + "T" +
    new Date().toTimeString().slice(0, 8)
).toISOString();
    const observation = document.getElementById("observationEpargne").value;
if (!operationEpargneIdEnCours) {
    operationEpargneIdEnCours = crypto.randomUUID();
}

const operationId = operationEpargneIdEnCours;
    if (!clientId || !typeOperation || !montant || montant <= 0 || !dateOperation) {
        alert("Veuillez remplir tous les champs obligatoires.");
        return;
    }
if (!agentConnecte || !agentConnecte.id) {
    alert("Profil Agent introuvable. Veuillez vous reconnecter.");
    return;
}
    if (!["DEPOT", "RETRAIT"].includes(typeOperation)) {
        alert("Type d'opération invalide.");
        return;
    }

    // ======================================
// CONFIRMATION MOT DE PASSE AGENT
// ======================================

if (!navigator.onLine) {
    alert("Connexion Internet requise pour vérifier votre mot de passe. Opération refusée.");
    return;
}

const motDePasse = prompt(
    "Veuillez saisir votre mot de passe pour confirmer le " +
    typeOperation + " :"
);

if (motDePasse === null || motDePasse === "") {
    alert("Opération annulée : mot de passe requis.");
    return;
}

const motDePasseValide =
    await verifierMotDePasseAgent(motDePasse);

if (!motDePasseValide) {
    alert("Mot de passe incorrect. Opération refusée.");
    return;
}

  // Banza ubike igikorwa muri telefone
await window.ItekaOffline.sauvegarderOperationEnAttente(
    agentConnecte.id,
    "EPARGNE",
    {
        client_id: clientId,
        type_operation: typeOperation,
        montant: montant,
        date_operation: dateOperation,
        observation: observation || null
    },
    operationId
);

// Nimba internet ihari, tangura synchronization
if (navigator.onLine) {

    await synchroniserOperationsEnAttente();

    const operationsRestantes =
        await window.ItekaOffline.lireOperationsEnAttente(
            agentConnecte.id
        );

    const operationEncoreEnAttente =
        operationsRestantes.some(
            op => op.operation_id === operationId
        );

    if (operationEncoreEnAttente) {
        alert("Igikorwa ntikirarangira. Ntugasubire kugikora. Kizogeragezwa kandi.");
        return;
    }

} else {

    alert("Igikorwa cabitswe muri telefone. Kizorungikwa internet igarutse.");
operationEpargneIdEnCours = null;
}

// Gusukura formulaire
document.getElementById("montantEpargne").value = "";
document.getElementById("dateEpargne").value = "";
document.getElementById("observationEpargne").value = "";
document.getElementById("typeOperationEpargne").value = "";
document.getElementById("clientEpargne").value = "";
} finally {
    enregistrementEpargneEnCours = false;
    bouton.disabled = false;
}
});

// ======================================
// AFFICHER HISTORIQUE DES EPARGNES
// ======================================

document.getElementById("btnAfficherEpargnes")
.addEventListener("click", async function() {

    const zone = document.getElementById("listeEpargnes");

    zone.textContent = "Chargement des opérations...";

    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !userData.user) {
        zone.textContent = "Veuillez vous reconnecter.";
        return;
    }

    const { data: agent, error: agentError } = await supabaseClient
        .from("agents")
        .select("id")
        .eq("auth_user_id", userData.user.id)
        .eq("actif", true)
        .maybeSingle();

    if (agentError || !agent) {
        zone.textContent = "Agent introuvable.";
        return;
    }

    const { data: operations, error } = await supabaseClient
        .from("epargnes")
        .select("type_operation, montant, date_operation, observation, clients(nom_complet)")
        .eq("agent_id", agent.id)
        .order("date_operation", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    zone.textContent = "";

    if (!operations || operations.length === 0) {
        zone.textContent = "Aucune opération trouvée.";
        return;
    }

    let solde = 0;

    const tableau = document.createElement("table");
    const entete = tableau.insertRow();

    ["Client", "Type", "Montant", "Date"].forEach(function(titre) {
        const th = document.createElement("th");
        th.textContent = titre;
        entete.appendChild(th);
    });

    operations.forEach(function(op) {

        const ligne = tableau.insertRow();

        ligne.insertCell().textContent =
            op.clients?.nom_complet || "";

        ligne.insertCell().textContent = op.type_operation;

        ligne.insertCell().textContent =
            Number(op.montant).toLocaleString("fr-FR") + " BIF";

        ligne.insertCell().textContent =
            new Date(op.date_operation).toLocaleDateString("fr-FR");

        if (op.type_operation === "DEPOT") {
            solde += Number(op.montant);
        } else if (op.type_operation === "RETRAIT") {
            solde -= Number(op.montant);
        }
    });

    zone.appendChild(tableau);

    const resultat = document.createElement("h3");
    resultat.textContent =
        "Solde total : " + solde.toLocaleString("fr-FR") + " BIF";

    zone.appendChild(resultat);
});
// ======================================
// CHARGER LES CLIENTS POUR CREDIT
// ======================================

async function chargerClientsCredit() {

    const select = document.getElementById("clientCredit");

    select.innerHTML =
        '<option value="">Chargement des Clients...</option>';

    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !userData.user) {
        select.innerHTML =
            '<option value="">Utilisateur non connecté</option>';
        return;
    }

    const { data: agent, error: agentError } =
        await supabaseClient
            .from("agents")
            .select("id")
            .eq("auth_user_id", userData.user.id)
            .eq("actif", true)
            .maybeSingle();

    if (agentError || !agent) {
        select.innerHTML =
            '<option value="">Agent introuvable</option>';
        return;
    }

    const { data: clients, error } =
        await supabaseClient
            .from("clients")
            .select("id, nom_complet")
            .eq("agent_id", agent.id)
            .eq("actif", true)
            .order("nom_complet", { ascending: true });

    if (error) {
        select.innerHTML =
            '<option value="">Erreur de chargement</option>';

        alert("Erreur Clients : " + error.message);
        return;
    }

    select.innerHTML =
        '<option value="">Sélectionner un Client</option>';

    (clients || []).forEach(function(client) {

        const option = document.createElement("option");

        option.value = client.id;
        option.textContent = client.nom_complet;

        select.appendChild(option);
    });
}

chargerClientsCredit();
// ======================================
// ENREGISTRER UN CREDIT AVEC ECHEANCES
// ======================================

document.getElementById("btnEnregistrerCredit")
.addEventListener("click", async function() {

    const clientId =
        document.getElementById("clientCredit").value;

    const montant =
        Number(document.getElementById("montantCredit").value);

    const dateCredit =
        document.getElementById("dateCredit").value;

    const duree =
        Number(document.getElementById("dureeCredit").value);

    const observation =
        document.getElementById("observationCredit").value;

    const message =
        document.getElementById("messageCredit");

    if (!clientId || montant <= 0 || !dateCredit ||
        duree <= 0 || !Number.isInteger(duree)) {

        message.textContent =
            "Veuillez remplir correctement tous les champs obligatoires.";

        return;
    }

    // INTERNET OBLIGATOIRE
    if (!navigator.onLine) {
        message.textContent =
            "Connexion Internet requise pour vérifier votre mot de passe.";
        return;
    }

    // DEMANDE MOT DE PASSE
    const motDePasse = prompt(
        "Veuillez saisir votre mot de passe pour confirmer la création du crédit :"
    );

    if (motDePasse === null || motDePasse === "") {
        message.textContent =
            "Création du crédit annulée : mot de passe requis.";
        return;
    }

    // VERIFICATION MOT DE PASSE AGENT
    const motDePasseValide =
        await verifierMotDePasseAgent(motDePasse);

    if (!motDePasseValide) {
        message.textContent =
            "Mot de passe incorrect. Création du crédit refusée.";

        alert("Mot de passe incorrect. Aucun crédit créé.");
        return;
    }

    message.textContent = "Enregistrement du crédit en cours...";

    const { data, error } = await supabaseClient.rpc(
        "creer_credit_avec_echeances",
        {
            p_client_id: clientId,
            p_montant: montant,
            p_date_credit: dateCredit,
            p_duree: duree,
            p_observation: observation
        }
    );

    if (error) {
        console.error("ERREUR CREATION CREDIT :", error);

        message.textContent =
            "Erreur lors de la création du crédit : " +
            error.message;

        return;
    }

    message.textContent =
        "Crédit enregistré avec succès ! Les échéances ont été créées.";

    document.getElementById("clientCredit").value = "";
    document.getElementById("montantCredit").value = "";
    document.getElementById("dateCredit").value = "";
    document.getElementById("dureeCredit").value = "";
    document.getElementById("observationCredit").value = "";

});
// ======================================
// GESTION DES REMBOURSEMENTS
// CHARGER LES CLIENTS
// ======================================

async function chargerClientsRemboursement() {

    const select = document.getElementById("clientRemboursement");

    select.innerHTML =
        '<option value="">Chargement des Clients...</option>';

    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !userData.user) {
        select.innerHTML =
            '<option value="">Utilisateur non connecté</option>';
        return;
    }

    const { data: agent, error: agentError } = await supabaseClient
        .from("agents")
        .select("id")
        .eq("auth_user_id", userData.user.id)
        .eq("actif", true)
        .maybeSingle();

    if (agentError || !agent) {
        select.innerHTML =
            '<option value="">Agent introuvable</option>';
        return;
    }

    const { data: clients, error } = await supabaseClient
        .from("clients")
        .select("id, nom_complet")
        .eq("agent_id", agent.id)
        .eq("actif", true)
        .order("nom_complet", { ascending: true });

    if (error) {
        select.innerHTML =
            '<option value="">Erreur de chargement</option>';
        alert("Erreur Clients : " + error.message);
        return;
    }

    select.innerHTML =
        '<option value="">Sélectionner un Client</option>';

    (clients || []).forEach(function(client) {

        const option = document.createElement("option");

        option.value = client.id;
        option.textContent = client.nom_complet;

        select.appendChild(option);
    });
}

chargerClientsRemboursement();

// ======================================
// CHARGER LES CREDITS DU CLIENT
// ======================================

document.getElementById("clientRemboursement")
.addEventListener("change", async function() {

    const clientId = this.value;
    const selectCredit =
        document.getElementById("creditRemboursement");

    selectCredit.innerHTML =
        '<option value="">Chargement des Crédits...</option>';

    if (!clientId) {
        selectCredit.innerHTML =
            '<option value="">Sélectionner un Crédit</option>';
        return;
    }

    const { data: credits, error } = await supabaseClient
        .from("credits")
        .select("id, montant_credit, date_credit, statut")
        .eq("client_id", clientId)
        .eq("statut", "EN COURS")
        .order("date_credit", { ascending: false });

    if (error) {
        selectCredit.innerHTML =
            '<option value="">Erreur de chargement</option>';
        alert("Erreur Crédits : " + error.message);
        return;
    }

    selectCredit.innerHTML =
        '<option value="">Sélectionner un Crédit</option>';

    (credits || []).forEach(function(credit) {

        const option = document.createElement("option");

        option.value = credit.id;

        option.textContent =
            Number(credit.montant_credit).toLocaleString("fr-FR")
            + " BIF - "
            + credit.date_credit;

        selectCredit.appendChild(option);
    });

    if (!credits || credits.length === 0) {
        selectCredit.innerHTML =
            '<option value="">Aucun Crédit en cours</option>';
    }
});

// ======================================
// AFFICHER LE RESTE A REMBOURSER
// ======================================

document.getElementById("creditRemboursement")
.addEventListener("change", async function() {

    const creditId = this.value;
  const zone = document.getElementById("detailsDetteRemboursement");

if (!zone) {
    alert("Erreur : detailsDetteRemboursement introuvable !");
    return;
}

    zone.innerHTML = "";

    if (!creditId) {
        return;
    }

    zone.textContent = "Chargement de la situation du crédit...";

    // Charger les échéances
    const { data: echeances, error: erreurEcheances } =
        await supabaseClient
            .from("echeances")
            .select(`
                id,
                numero_echeance,
                date_echeance,
                capital_prevu,
                interet_prevu,
                montant_amende,
                montant_interet_retard
            `)
            .eq("credit_id", creditId)
            .order("date_echeance", { ascending: true });

    if (erreurEcheances) {
        zone.textContent =
            "Erreur : " + erreurEcheances.message;
        return;
    }

    if (!echeances || echeances.length === 0) {
        zone.textContent = "Aucune échéance trouvée.";
        return;
    }

    const idsEcheances = echeances.map(e => e.id);

    // Charger les remboursements déjà effectués
    const { data: paiements, error: erreurPaiements } =
        await supabaseClient
            .from("remboursements")
            .select(`
                echeance_id,
                capital_paye,
                interet_paye,
                amende_payee,
                interet_retard_paye
            `)
            .in("echeance_id", idsEcheances);

    if (erreurPaiements) {
        zone.textContent =
            "Erreur : " + erreurPaiements.message;
        return;
    }

    let totalCapital = 0;
    let totalInteret = 0;
    let totalAmende = 0;
    let totalInteretRetard = 0;

    const tableau = document.createElement("table");

    const entete = tableau.insertRow();

    [
        "Échéance",
        "Capital restant",
        "Intérêt normal",
        "Amende",
        "Intérêt retard"
    ].forEach(function(titre) {
        const th = document.createElement("th");
        th.textContent = titre;
        entete.appendChild(th);
    });

    echeances.forEach(function(echeance) {

        const paiementsEcheance = (paiements || [])
            .filter(p => p.echeance_id === echeance.id);

        const capitalPaye = paiementsEcheance.reduce(
            (s, p) => s + Number(p.capital_paye || 0), 0
        );

        const interetPaye = paiementsEcheance.reduce(
            (s, p) => s + Number(p.interet_paye || 0), 0
        );

        const amendePayee = paiementsEcheance.reduce(
            (s, p) => s + Number(p.amende_payee || 0), 0
        );

        const interetRetardPaye = paiementsEcheance.reduce(
            (s, p) => s + Number(p.interet_retard_paye || 0), 0
        );

        const capitalRestant = Math.max(
            0,
            Number(echeance.capital_prevu || 0) - capitalPaye
        );

        const interetRestant = Math.max(
            0,
            Number(echeance.interet_prevu || 0) - interetPaye
        );

        const amendeRestante = Math.max(
            0,
            Number(echeance.montant_amende || 0) - amendePayee
        );

        const interetRetardRestant = Math.max(
            0,
            Number(echeance.montant_interet_retard || 0)
                - interetRetardPaye
        );

        totalCapital += capitalRestant;
        totalInteret += interetRestant;
        totalAmende += amendeRestante;
        totalInteretRetard += interetRetardRestant;

        const ligne = tableau.insertRow();

        [
            echeance.numero_echeance,
            capitalRestant,
            interetRestant,
            amendeRestante,
            interetRetardRestant
        ].forEach(function(valeur, index) {

            const cellule = ligne.insertCell();

            cellule.textContent = index === 0
                ? valeur
                : Number(valeur).toLocaleString("fr-FR") + " BIF";
        });
    });

    const totalGeneral =
        totalCapital +
        totalInteret +
        totalAmende +
        totalInteretRetard;

    zone.innerHTML = "";

    const titre = document.createElement("h4");
    titre.textContent = "Situation du crédit";
    zone.appendChild(titre);

    zone.appendChild(tableau);

    const resume = document.createElement("div");

    resume.innerHTML = `
        <p><strong>Capital restant :</strong>
        ${totalCapital.toLocaleString("fr-FR")} BIF</p>

        <p><strong>Intérêt normal restant :</strong>
        ${totalInteret.toLocaleString("fr-FR")} BIF</p>

        <p><strong>Amende restante :</strong>
        ${totalAmende.toLocaleString("fr-FR")} BIF</p>

        <p><strong>Intérêt de retard restant :</strong>
        ${totalInteretRetard.toLocaleString("fr-FR")} BIF</p>

        <h3>Total restant à payer :
        ${totalGeneral.toLocaleString("fr-FR")} BIF</h3>
    `;

    zone.appendChild(resume);
});

// ======================================
// ENREGISTRER UN REMBOURSEMENT
// ======================================

document.getElementById("btnEnregistrerRemboursement")
.addEventListener("click", async function() {

    const creditId =
        document.getElementById("creditRemboursement").value;

    const montant = Number(
        document.getElementById("montantRemboursement").value
    );

    const date = document.getElementById("dateRemboursement").value;

    const observation =
        document.getElementById("observationRemboursement").value;

    const message =
        document.getElementById("messageRemboursement");

    if (!creditId || montant <= 0 || !date) {
        message.textContent =
            "Veuillez remplir tous les champs obligatoires.";
        return;
    }

    // INTERNET OBLIGATOIRE
    if (!navigator.onLine) {
        message.textContent =
            "Connexion Internet requise pour vérifier votre mot de passe.";
        return;
    }

    // DEMANDE MOT DE PASSE
    const motDePasse = prompt(
        "Veuillez saisir votre mot de passe pour confirmer le remboursement :"
    );

    if (motDePasse === null || motDePasse === "") {
        message.textContent =
            "Remboursement annulé : mot de passe requis.";
        return;
    }

    // VERIFICATION MOT DE PASSE AGENT
    const motDePasseValide =
        await verifierMotDePasseAgent(motDePasse);

    if (!motDePasseValide) {
        message.textContent =
            "Mot de passe incorrect. Remboursement refusé.";

        alert("Mot de passe incorrect. Aucun remboursement effectué.");
        return;
    }

    message.textContent = "Enregistrement en cours...";

    const { data, error } = await supabaseClient.rpc(
        "enregistrer_remboursement",
        {
            p_credit_id: creditId,
            p_montant: montant,
            p_date: date,
            p_observation: observation || null
        }
    );

    if (error) {
        message.textContent =
            "Erreur : " + error.message;
        return;
    }

    message.textContent =
        "Remboursement enregistré avec succès !";

    document.getElementById("montantRemboursement").value = "";
    document.getElementById("dateRemboursement").value = "";
    document.getElementById("observationRemboursement").value = "";

    document.getElementById("creditRemboursement").value = "";
    document.getElementById("clientRemboursement").value = "";

    document.getElementById("creditRemboursement").innerHTML =
        '<option value="">Sélectionner un Crédit</option>';

    chargerClientsRemboursement();
});
// ======================================
// BOUTON RETOUR AU TABLEAU DE BORD
// ======================================

document.getElementById("btnRetourRemboursement")
.addEventListener("click", function() {
    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
});

// ======================================
// GESTION DE CAISSE - AGENT
// ======================================

document.getElementById("btnVoirCaisse")
.addEventListener("click", async function() {

    const zone = document.getElementById("listeCaisse");
    const soldeZone = document.getElementById("soldeCaisse");

    zone.textContent = "Chargement des opérations...";

    const { data: operations, error } = await supabaseClient
        .from("caisse_operations")
        .select("*")
        .order("date_operation", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    let totalEntrees = 0;
    let totalSorties = 0;

    (operations || []).forEach(function(op) {

        if (op.type_operation === "ENTREE") {
            totalEntrees += Number(op.montant);
        } else if (op.type_operation === "SORTIE") {
            totalSorties += Number(op.montant);
        }
    });

    const solde = totalEntrees - totalSorties;

    soldeZone.textContent =
        solde.toLocaleString("fr-FR") + " BIF";

    zone.innerHTML = "";

    const resume = document.createElement("div");

    resume.innerHTML = `
        <h4>Total Entrées : ${totalEntrees.toLocaleString("fr-FR")} BIF</h4>
        <h4>Total Sorties : ${totalSorties.toLocaleString("fr-FR")} BIF</h4>
        <h4>Solde : ${solde.toLocaleString("fr-FR")} BIF</h4>
    `;

    zone.appendChild(resume);

    const tableau = document.createElement("table");

    tableau.innerHTML = `
        <thead>
            <tr>
                <th>Date</th>
                <th>Opération</th>
                <th>Type</th>
                <th>Montant</th>
            </tr>
        </thead>
        <tbody></tbody>
    `;

    const tbody = tableau.querySelector("tbody");

    (operations || []).forEach(function(op) {

        const ligne = tbody.insertRow();

        ligne.insertCell().textContent = op.date_operation;

        ligne.insertCell().textContent = op.source_type;

        ligne.insertCell().textContent = op.type_operation;

        ligne.insertCell().textContent =
            Number(op.montant).toLocaleString("fr-FR") + " BIF";
    });

    if (!operations || operations.length === 0) {
        zone.textContent = "Aucune opération de caisse.";
        return;
    }

    zone.appendChild(tableau);
});

document.getElementById("btnFermerCaisse")
.addEventListener("click", function() {

    document.getElementById("listeCaisse").innerHTML = "";

});
// ==================================
// NAVIGATION ENTRE LES MODULES AGENT
// ==================================

const boutonsNavigation = document.querySelectorAll(".menu-agent button");

const sectionsAgent = [
    "sectionClients",
    "sectionEpargnes",
    "sectionCredits",
    "sectionEcheances",
    "sectionRemboursements",
    "sectionCaisse",
    "sectionDemandes"
];

sectionsAgent.forEach(function(id) {
    document.getElementById(id).style.display = "none";
});

boutonsNavigation.forEach(function(bouton) {

    bouton.addEventListener("click", function() {

        const sectionChoisie = bouton.dataset.section;

        sectionsAgent.forEach(function(id) {
            document.getElementById(id).style.display = "none";
        });

        document.getElementById(sectionChoisie).style.display = "block";

        boutonsNavigation.forEach(function(b) {
            b.classList.remove("actif");
        });

        bouton.classList.add("actif");
    });

});
document.getElementById("btnFermerClients")
.addEventListener("click", function() {

    document.getElementById("listeClients").innerHTML = "";

    document.getElementById("rechercheClient").value = "";

});
document.getElementById("btnVoirDemandes")
.addEventListener("click", async function() {

    const zone = document.getElementById("listeDemandes");

    zone.textContent = "Chargement des demandes...";

    const { data: utilisateur, error: erreurAuth } =
        await supabaseClient.auth.getUser();

    if (erreurAuth || !utilisateur.user) {
        zone.textContent = "Erreur : utilisateur non connecté.";
        return;
    }

    const { data: agent, error: erreurAgent } =
        await supabaseClient
        .from("agents")
        .select("id")
        .eq("auth_user_id", utilisateur.user.id)
        .eq("actif", true)
        .single();

    if (erreurAgent || !agent) {
        zone.textContent = "Agent introuvable.";
        return;
    }

    const { data: demandes, error } = await supabaseClient
        .from("demandes_modification")
        .select("*")
        .eq("agent_id", agent.id)
        .order("date_demande", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    zone.innerHTML = "";

    if (!demandes || demandes.length === 0) {
        zone.textContent = "Aucune demande pour le moment.";
        return;
    }

    demandes.forEach(function(demande) {

        const bloc = document.createElement("div");

        const titre = document.createElement("h4");
        titre.textContent =
            demande.type_operation + " - " +
            demande.action_demandee;

        const statut = document.createElement("p");
        statut.textContent = "Statut : " + demande.statut;

        const date = document.createElement("p");
        date.textContent =
            "Date : " + new Date(demande.date_demande)
            .toLocaleString();

        bloc.appendChild(titre);
        bloc.appendChild(date);
        bloc.appendChild(statut);

        if (demande.statut === "EN ATTENTE") {

           
const accepter = document.createElement("button");
accepter.textContent = "Accepter";
accepter.dataset.gestionBouton = "agent_accepter_demande";

accepter.addEventListener("click", async function() {

    const { error } = await supabaseClient.rpc(
        "repondre_demande",
        {
            p_demande_id: demande.id,
            p_decision: "ACCEPTEE",
            p_reponse: "Demande acceptée par l'Agent"
        }
    );

    if (error) {
        alert("Erreur : " + error.message);
    } else {
        alert("Demande acceptée.");
        document.getElementById("btnVoirDemandes").click();
    }
});


const refuser = document.createElement("button");
refuser.textContent = "Refuser";
refuser.dataset.gestionBouton = "agent_refuser_demande";

refuser.addEventListener("click", async function() {

    const { error } = await supabaseClient.rpc(
        "repondre_demande",
        {
            p_demande_id: demande.id,
            p_decision: "REFUSEE",
            p_reponse: "Demande refusée par l'Agent"
        }
    );

    if (error) {
        alert("Erreur : " + error.message);
    } else {
        alert("Demande refusée.");
        document.getElementById("btnVoirDemandes").click();
    }
});


            bloc.appendChild(accepter);
            bloc.appendChild(refuser);
        }

        bloc.style.border = "1px solid #ccc";
        bloc.style.padding = "10px";
        bloc.style.margin = "10px 0";

        zone.appendChild(bloc);
    });

});
document.getElementById("btnFermerClients")
.addEventListener("click", function() {

    document.getElementById("listeClients").innerHTML = "";

    document.getElementById("rechercheClient").value = "";

});
// ==================================
// AFFICHER LES ECHEANCES DE L'AGENT
// ==================================

document.getElementById("btnVoirEcheances")
.addEventListener("click", async function() {

    const zone = document.getElementById("listeEcheances");

    zone.textContent = "Chargement des échéances...";
const { data: utilisateur, error: erreurAuth } =
    await supabaseClient.auth.getUser();

if (erreurAuth || !utilisateur.user) {
    zone.textContent = "Erreur : utilisateur non connecté.";
    return;
}

const { data: agent, error: erreurAgent } =
    await supabaseClient
        .from("agents")
        .select("id")
        .eq("auth_user_id", utilisateur.user.id)
        .eq("actif", true)
        .single();

if (erreurAgent || !agent) {
    zone.textContent = "Agent introuvable.";
    return;
}
    const { data: echeances, error } = await supabaseClient
    .from("echeances")
    .select(`
        id,
        credit_id,
        numero_echeance,
        date_echeance,
        capital_prevu,
        interet_prevu,
        montant_prevu,
        montant_paye,
        montant_amende,
        statut
    `)
    .eq("agent_id", agent.id)
    .order("date_echeance", { ascending: true });

if (error) {
    zone.textContent = "Erreur : " + error.message;
    return;
}
    zone.innerHTML = "";

if (!echeances || echeances.length === 0) {
    zone.textContent = "Aucune échéance trouvée.";
    return;
}

echeances.forEach(function(echeance) {

    const bloc = document.createElement("div");

    bloc.style.border = "1px solid #ccc";
    bloc.style.padding = "10px";
    bloc.style.margin = "10px 0";

    bloc.innerHTML = `
        <h4>Échéance ${echeance.numero_echeance}</h4>
        <p>Date : ${echeance.date_echeance}</p>
        <p>Capital : ${echeance.capital_prevu} BIF</p>
        <p>Intérêt : ${echeance.interet_prevu} BIF</p>
        <p>Montant prévu : ${echeance.montant_prevu} BIF</p>
        <p>Montant payé : ${echeance.montant_paye} BIF</p>
        <p>Amende : ${echeance.montant_amende} BIF</p>
        <p>Statut : ${echeance.statut}</p>
    `;

    zone.appendChild(bloc);
});
});

// ==========================================
// SYNCHRONISER LES OPERATIONS EN ATTENTE
// ==========================================

let synchronisationEnCours = false;

async function synchroniserOperationsEnAttente() {

    if (!navigator.onLine) return;
    if (!agentConnecte || !agentConnecte.id) return;

    if (synchronisationEnCours) {
        console.log("Synchronisation déjà en cours.");
        return;
    }

    synchronisationEnCours = true;

    try {
        const operations =
            await window.ItekaOffline.lireOperationsEnAttente(
                agentConnecte.id
            );

        if (!operations || operations.length === 0) return;

        let nombreSynchronise = 0;

        for (const operation of operations) {

            if (!navigator.onLine) break;
            if (operation.type !== "EPARGNE") continue;

            const donnees = operation.donnees;

            const { data: resultat, error } =
                await supabaseClient.rpc(
                    "effectuer_operation_epargne_offline",
                    {
                        p_operation_id: operation.operation_id,
                        p_client_id: donnees.client_id,
                        p_type_operation: donnees.type_operation,
                        p_montant: donnees.montant,
                        p_date_operation: donnees.date_operation,
                        p_observation: donnees.observation
                    }
                );

          if (error) {
    console.error("ERREUR RPC COMPLETE :", {
    message: error.message,
    details: error.details,
    hint: error.hint,
    code: error.code
});

alert(
    "Erreur Supabase : " +
    "\nMessage : " + (error.message || "") +
    "\nDetails : " + (error.details || "") +
    "\nHint : " + (error.hint || "") +
    "\nCode : " + (error.code || "")
);

break;
}
            if (!resultat || !resultat.success) {
                console.error("Opération non confirmée.");
                break;
            }
            // Kwereka Agent frais de retrait
            if (donnees.type_operation === "RETRAIT") {

                const frais = Number(resultat.frais_retrait || 0);
                const totalDebite = Number(resultat.total_debite || 0);
                const solde = Number(resultat.solde || 0);

                alert(
                    "RETRAIT SYNCHRONISÉ AVEC SUCCÈS\n\n" +
                    "Montant remis au client : " +
                    Number(donnees.montant).toLocaleString("fr-FR") + " BIF\n" +
                    "Frais de retrait : " +
                    frais.toLocaleString("fr-FR") + " BIF\n" +
                    "Total débité du compte : " +
                    totalDebite.toLocaleString("fr-FR") + " BIF\n" +
                    "Solde restant : " +
                    solde.toLocaleString("fr-FR") + " BIF"
                );
            }
            await window.ItekaOffline.supprimerOperationSynchronisee(
                operation.operation_id
            );
if (operation.operation_id === operationEpargneIdEnCours) {
    operationEpargneIdEnCours = null;
}
            nombreSynchronise++;
        }

        if (nombreSynchronise > 0) {
            alert(nombreSynchronise + " opération(s) synchronisée(s) avec succès !");
        }

    } catch (erreur) {
        console.error("Erreur synchronisation offline :", erreur.message);
    } finally {
        synchronisationEnCours = false;
    }
}
// Internet igarutse
window.addEventListener("online", function() {
    synchroniserOperationsEnAttente();
});
// ==========================================
// MES COMMISSIONS AGENT
// ==========================================

const btnMenuCommissions = document.querySelector(
    '[data-section="sectionCommissions"]'
);

if (btnMenuCommissions) {
    btnMenuCommissions.addEventListener("click", async function () {

        const zone = document.getElementById("totalMesCommissions");

        zone.textContent = "Chargement...";

        const { data: userData, error: userError } =
            await supabaseClient.auth.getUser();

        if (userError || !userData.user) {
            zone.textContent = "Veuillez vous reconnecter.";
            return;
        }

        const { data: agent, error: agentError } =
            await supabaseClient
                .from("agents")
                .select("id")
                .eq("auth_user_id", userData.user.id)
                .eq("actif", true)
                .maybeSingle();

        if (agentError || !agent) {
            zone.textContent = "Agent introuvable.";
            return;
        }

        const { data: compte, error: compteError } =
            await supabaseClient
                .from("comptes_commissions")
                .select("solde")
                .eq("agent_id", agent.id)
                .maybeSingle();

        if (compteError || !compte) {
            zone.textContent = "Compte commission introuvable.";
            return;
        }

        zone.textContent =
            Number(compte.solde).toLocaleString("fr-FR") + " BIF";
    });
}
// ==========================================
// RECEVOIR LE CODE D'INVITATION
// ==========================================

document.addEventListener("DOMContentLoaded", function() {

    const codeInvitation = sessionStorage.getItem(
        "code_parrainage_recu"
    );

    const champParrain = document.getElementById(
        "telephoneParrainClient"
    );

    if (codeInvitation && champParrain) {
        champParrain.value = codeInvitation;

        sessionStorage.removeItem(
            "code_parrainage_recu"
        );
    }
});
