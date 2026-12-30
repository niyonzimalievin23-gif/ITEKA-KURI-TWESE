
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
}
// ==========================================
// TENUE DE COMPTE - CHARGER HISTORIQUE ADMIN
// ==========================================

async function chargerHistoriqueTenueCompteAdmin() {

    const message = document.getElementById("messageTenueCompteAdmin");
    const resultat = document.getElementById("resultatsTenueCompteAdmin");

    if (!resultat) return;

    message.textContent = "Chargement en cours...";
    resultat.textContent = "Chargement...";

    try {

        const { data: parametres, error: erreurParametres } =
            await supabaseClient
                .from("parametres")
                .select("frais_tenue_compte")
                .eq("id", 1)
                .single();

        if (erreurParametres) throw erreurParametres;

        document.getElementById("montantTenueCompteAdmin").textContent =
            Number(parametres.frais_tenue_compte).toLocaleString("fr-FR") + " BIF";

        const { data: dossiers, error } = await supabaseClient
            .from("historique_tenue_compte")
            .select("*")
            .order("annee", { ascending: false })
            .order("mois", { ascending: false });

        if (error) throw error;

        const { data: clients, error: erreurClients } = await supabaseClient
            .from("clients")
            .select("id, nom_complet");

        if (erreurClients) throw erreurClients;

        const historique = dossiers || [];
        const listeClients = clients || [];

        const payes = historique.filter(d => d.statut === "PAYE").length;
        const attente = historique.filter(d => d.statut === "EN_ATTENTE").length;

        document.getElementById("totalDossiersTenueCompte").textContent =
            "Total des dossiers : " + historique.length;

        document.getElementById("totalTenueComptePaye").textContent =
            "Dossiers payés : " + payes;

        document.getElementById("totalTenueCompteAttente").textContent =
            "Dossiers en attente : " + attente;

        if (historique.length === 0) {
            resultat.textContent = "Aucun dossier trouvé.";
        } else {

            const tableau = document.createElement("table");
            const entete = tableau.insertRow();

            [
                "Client",
                "Mois",
                "Année",
                "Montant (BIF)",
                "Statut"
            ].forEach(titre => {
                const cellule = document.createElement("th");
                cellule.textContent = titre;
                entete.appendChild(cellule);
            });

            historique.forEach(d => {

                const client = listeClients.find(c => c.id === d.client_id);
                const ligne = tableau.insertRow();

                [
                    client ? client.nom_complet : "Client introuvable",
                    d.mois,
                    d.annee,
                    Number(d.montant).toLocaleString("fr-FR"),
                    d.statut
                ].forEach(valeur => {
                    const cellule = ligne.insertCell();
                    cellule.textContent = valeur ?? "";
                });

            });

            resultat.replaceChildren(tableau);
        }

        message.textContent = "Historique chargé avec succès.";

    } catch (error) {

        message.textContent = "Erreur : " + error.message;
        resultat.textContent = "Impossible de charger l'historique.";
    }
}

// ==========================================
// TENUE DE COMPTE - BOUTON HISTORIQUE
// ==========================================

const btnChargerTenueCompte =
    document.getElementById("btnChargerTenueCompte");

console.log("BOUTON TENUE :", btnChargerTenueCompte);
console.log(
    "FONCTION TENUE :",
    typeof chargerHistoriqueTenueCompteAdmin
);

if (btnChargerTenueCompte) {
    btnChargerTenueCompte.addEventListener("click", function() {
        console.log("CLIC SUR ACTUALISER HISTORIQUE");
        chargerHistoriqueTenueCompteAdmin();
    });
}
// ==========================================
// TENUE DE COMPTE - EXECUTION
// ==========================================

const btnExecuterTenueCompte =
    document.getElementById("btnExecuterTenueCompte");

console.log("BOUTON EXECUTER :", btnExecuterTenueCompte);

if (btnExecuterTenueCompte) {

    btnExecuterTenueCompte.addEventListener("click", async function() {

        console.log("CLIC SUR EXECUTER TENUE COMPTE");

        const confirmation = confirm(
            "Voulez-vous exécuter la tenue de compte du mois ?\n\n" +
            "Les clients ayant un solde suffisant seront débités."
        );

        if (!confirmation) return;

        btnExecuterTenueCompte.disabled = true;

        const message = document.getElementById("messageTenueCompteAdmin");

        message.textContent = "Exécution en cours...";

        try {

            const { data, error } = await supabaseClient.rpc(
                "executer_tenue_compte"
            );

            if (error) throw error;

            message.textContent =
                "Exécution terminée. " +
                "Nouveaux dossiers : " + data.nouveaux_dossiers +
                " | Paiements : " + data.prelevements_effectues +
                " | En attente : " + data.dossiers_en_attente;

            await chargerHistoriqueTenueCompteAdmin();

        } catch (error) {

            message.textContent = "Erreur : " + error.message;

        } finally {

            btnExecuterTenueCompte.disabled = false;

        }

    });

}
// ==========================================
// GESTION INACTIVITE
// ==========================================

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

} else {

    if (!derniereActivite) {
        sessionStorage.setItem(
            "iteka_derniere_activite",
            Date.now().toString()
        );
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
async function verifierAdmin() {

    const { data: userData, error: userError } =
        await supabaseClient.auth.getUser();

    if (userError || !userData.user) {
        window.location.href = "index.html";
        return;
    }

    const user = userData.user;

    const { data: admin, error: adminError } =
        await supabaseClient
            .from("administrateurs")
            .select("id, nom_complet, actif")
            .eq("auth_user_id", user.id)
            .eq("actif", true)
            .maybeSingle();

    if (adminError || !admin) {
        alert("Accès réservé à l'Administrateur.");
        await supabaseClient.auth.signOut();
        window.location.href = "index.html";
        return;
    }
const titreAdmin = document.querySelector("main h3");

if (titreAdmin) {
    titreAdmin.textContent =
        "Bienvenue Admin : " + admin.nom_complet;
}

await chargerDemandesAppareilsAdmin();
}

verifierAdmin();


// ==========================================
// GESTION DES BOUTONS AGENT / CLIENT
// ==========================================

async function chargerGestionBoutons() {

    const zone = document.getElementById("listeGestionBoutons");

    if (!zone) return;

    zone.textContent = "Chargement des boutons...";

    const { data: boutons, error } = await supabaseClient
        .from("gestion_boutons")
        .select("id, audience, bouton_id, libelle, etat")
        .order("audience")
        .order("libelle");

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    if (!boutons || boutons.length === 0) {
        zone.textContent = "Aucun bouton trouvé.";
        return;
    }

    zone.replaceChildren();

    ["AGENT", "CLIENT"].forEach(function(audience) {

        const titre = document.createElement("h3");
        titre.textContent = audience === "AGENT"
            ? "Boutons Agent"
            : "Boutons Client";

        zone.appendChild(titre);

        const tableau = document.createElement("table");
        const entete = tableau.insertRow();

        ["Bouton", "État", "Modifier"].forEach(function(t) {
            const th = document.createElement("th");
            th.textContent = t;
            entete.appendChild(th);
        });

        boutons
            .filter(function(b) {
                return b.audience === audience;
            })
            .forEach(function(bouton) {

                const ligne = tableau.insertRow();

                ligne.insertCell().textContent = bouton.libelle;

                ligne.insertCell().textContent = bouton.etat;

                const cellule = ligne.insertCell();

                const choix = document.createElement("select");

                ["ACTIF", "MASQUE", "DESACTIVE"].forEach(function(etat) {
                    const option = document.createElement("option");
                    option.value = etat;
                    option.textContent = etat;
                    choix.appendChild(option);
                });

                choix.value = bouton.etat;

                choix.addEventListener("change", async function() {

                    const { error } = await supabaseClient
                        .from("gestion_boutons")
                        .update({
                            etat: choix.value,
                            date_modification: new Date().toISOString()
                        })
                        .eq("id", bouton.id);

                    if (error) {
                        alert("Erreur : " + error.message);
                        choix.value = bouton.etat;
                        return;
                    }

                    bouton.etat = choix.value;
                    ligne.cells[1].textContent = bouton.etat;

                    alert("État du bouton modifié avec succès. Les utilisateurs doivent actualiser leur page.");
                });

                cellule.appendChild(choix);
            });

        zone.appendChild(tableau);
    });
}

document.getElementById("btnChargerGestionBoutons")
    ?.addEventListener("click", chargerGestionBoutons);

chargerGestionBoutons();

document.getElementById("btnVoirAgents").addEventListener("click", async function() {

    const zone = document.getElementById("listeAgents");
    zone.textContent = "Chargement des Agents...";

    const { data: agents, error } = await supabaseClient
        .from("agents")
        .select("id, code_agent, nom_complet, telephone, actif")
        .order("nom_complet", { ascending: true });

    if (error) {

    let detail = error.message;

    try {
        if (error.context) {
            const reponse = await error.context.json();
            detail = reponse.message || JSON.stringify(reponse);
        }
    } catch (e) {
        detail = error.message;
    }

    zone.textContent = "Erreur : " + detail;
    return;
}

    if (!agents || agents.length === 0) {
        zone.textContent = "Aucun Agent trouvé.";
        return;
    }

    const tableau = document.createElement("table");
    const entete = tableau.insertRow();

    ["Code Agent", "Nom complet", "Téléphone", "Statut", "Actions"]
        .forEach(function(titre) {
            const cellule = document.createElement("th");
            cellule.textContent = titre;
            entete.appendChild(cellule);
        });

    agents.forEach(function(agent) {

        const ligne = tableau.insertRow();

        [
            agent.code_agent,
            agent.nom_complet,
            agent.telephone,
            agent.actif ? "Actif" : "Désactivé"
        ].forEach(function(valeur) {
            const cellule = ligne.insertCell();
            cellule.textContent = valeur ?? "";
        });

        const celluleActions = ligne.insertCell();

        celluleActions.style.textAlign = "center";
        celluleActions.style.padding = "8px";

        // BOUTON MODIFIER
        const boutonModifier = document.createElement("button");
        boutonModifier.textContent = "Modifier";

        boutonModifier.addEventListener("click", async function() {

            const nouveauCode = prompt("Nouveau Code Agent :", agent.code_agent);
            if (nouveauCode === null) return;

            const nouveauNom = prompt("Nouveau Nom complet :", agent.nom_complet);
            if (nouveauNom === null) return;

            const nouveauTelephone = prompt("Nouveau Téléphone :", agent.telephone || "");
            if (nouveauTelephone === null) return;

            if (!nouveauCode.trim() || !nouveauNom.trim()) {
                alert("Le Code et le Nom sont obligatoires.");
                return;
            }

            const { error } = await supabaseClient
                .from("agents")
                .update({
                    code_agent: nouveauCode.trim(),
                    nom_complet: nouveauNom.trim(),
                    telephone: nouveauTelephone.trim()
                })
                .eq("id", agent.id);

            if (error) {
                alert("Erreur : " + error.message);
                return;
            }

            alert("Agent modifié avec succès.");
            document.getElementById("btnVoirAgents").click();
        });

        // BOUTON ACTIVER / DESACTIVER
        const boutonStatut = document.createElement("button");
        boutonStatut.textContent = agent.actif ? "Désactiver" : "Activer";

        boutonStatut.addEventListener("click", async function() {

            const { error } = await supabaseClient
                .from("agents")
                .update({ actif: !agent.actif })
                .eq("id", agent.id);

            if (error) {
                alert("Erreur : " + error.message);
                return;
            }

            alert("Statut de l'Agent modifié avec succès.");
            document.getElementById("btnVoirAgents").click();
        });

        // BUTTON ZOSE MURI COLONNE ACTIONS
        celluleActions.appendChild(boutonModifier);
        celluleActions.appendChild(boutonStatut);

    });

    zone.replaceChildren(tableau);

});

const btnDeconnexion = document.getElementById("btnDeconnexion");

if (btnDeconnexion) {

    btnDeconnexion.addEventListener("click", async function() {

        const { error } = await supabaseClient.auth.signOut();

        if (error) {
            alert("Erreur de déconnexion : " + error.message);
            return;
        }

        window.location.replace("index.html");

    });

}
document.getElementById("btnMasquerAgents").addEventListener("click", function() {

    document.getElementById("listeAgents").innerHTML = "";

});

document.getElementById("rechercheAgent").addEventListener("input", function() {

    const recherche = this.value.toLowerCase().trim();

    const tableau = document.querySelector("#listeAgents table");

    if (!tableau) return;

    const lignes = tableau.querySelectorAll("tr");

    lignes.forEach(function(ligne, index) {
        if (index === 0) return;

        const nom = ligne.cells[1].textContent.toLowerCase();

        ligne.style.display = nom.includes(recherche) ? "" : "none";
    });
});
document.getElementById("btnAjouterAgent").addEventListener("click", function() {
    document.getElementById("formulaireAgent").style.display = "block";
});
document.getElementById("btnAnnulerAgent").addEventListener("click", function() {
    document.getElementById("formulaireAgent").style.display = "none";
});

document.getElementById("btnEnregistrerAgent").addEventListener("click", async function() {

    const code = document.getElementById("nouveauCodeAgent").value.trim();
    const nom = document.getElementById("nouveauNomAgent").value.trim();
    const telephone = document.getElementById("nouveauTelephoneAgent").value.trim();
    const email = document.getElementById("nouveauEmailAgent").value.trim();
    const password = document.getElementById("nouveauMotDePasseAgent").value;

    if (!code || !nom || !email || !password) {
        alert("Veuillez remplir tous les champs obligatoires.");
        return;
    }

    if (password.length < 8) {
        alert("Le mot de passe doit avoir au moins 8 caractères.");
        return;
    }

    const { data, error } = await supabaseClient.functions.invoke(
        "ajouter-agent",
        {
            body: {
                code_agent: code,
                nom_complet: nom,
                telephone: telephone,
                email: email,
                password: password
            }
        }
    );

    if (error) {
        alert("Erreur : " + error.message);
        return;
    }

    if (data.error) {
        alert("Erreur : " + data.error);
        return;
    }

    alert("Agent créé avec succès !");

    document.getElementById("formulaireAgent").style.display = "none";

    document.getElementById("nouveauCodeAgent").value = "";
    document.getElementById("nouveauNomAgent").value = "";
    document.getElementById("nouveauTelephoneAgent").value = "";
    document.getElementById("nouveauEmailAgent").value = "";
    document.getElementById("nouveauMotDePasseAgent").value = "";

    document.getElementById("btnVoirAgents").click();
});
// ======================================
// GESTION DES CLIENTS - ADMIN
// ======================================

let clientsAdmin = [];
let clientAdminEnModification = null;


// 1. AFFICHER TOUS LES CLIENTS


async function chargerTousLesClients() {

    const zone = document.getElementById("listeTousClients");

    zone.textContent = "Chargement des Clients...";

    const { data: clients, error } = await supabaseClient
        .from("clients")
        .select("*")
        .order("nom_complet", { ascending: true });

    if (error) {
        alert("Erreur Clients : " + error.message);
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    clientsAdmin = clients || [];

    alert("Nombre de Clients trouvés : " + clientsAdmin.length);

    afficherClientsAdmin();
}



// 2. CONSTRUIRE LA LISTE


function afficherClientsAdmin() {

    const zone = document.getElementById("listeTousClients");

    if (!zone) {
        alert("Erreur : listeTousClients introuvable.");
        return;
    }

    zone.style.display = "block";
    zone.style.visibility = "visible";
    zone.replaceChildren();

    const recherche = document
        .getElementById("rechercheClientsAdmin")
        .value.toLowerCase().trim();

    const clientsFiltres = clientsAdmin.filter(function(client) {
        return (
            (client.code_client || "").toLowerCase().includes(recherche) ||
            (client.nom_complet || "").toLowerCase().includes(recherche)
        );
    });

    if (clientsFiltres.length === 0) {
        zone.textContent = "Aucun Client trouvé.";
        return;
    }

    const tableau = document.createElement("table");

    tableau.style.width = "100%";
    tableau.style.borderCollapse = "collapse";

    const entete = tableau.insertRow();

    [
        "Code Client",
        "Nom complet",
        "Téléphone",
        "Adresse",
        "Numéro pièce",
        "Date inscription",
        "Statut",
        "Actions"
    ].forEach(function(titre) {
        const cellule = document.createElement("th");
        cellule.textContent = titre;
        cellule.style.border = "1px solid black";
        cellule.style.padding = "8px";
        entete.appendChild(cellule);
    });

    clientsFiltres.forEach(function(client) {

        const ligne = tableau.insertRow();

        const valeurs = [
            client.code_client,
            client.nom_complet,
            client.telephone,
            client.adresse,
            client.numero_piece,
            client.date_inscription,
            client.actif ? "Actif" : "Désactivé"
        ];

        valeurs.forEach(function(valeur) {
            const cellule = ligne.insertCell();
            cellule.textContent = valeur ?? "";
            cellule.style.border = "1px solid black";
            cellule.style.padding = "8px";
        });

        const celluleActions = ligne.insertCell();

        const boutonModifier = document.createElement("button");
        boutonModifier.textContent = "Modifier";
        boutonModifier.onclick = function() {
            ouvrirModificationClient(client);
        };

        const boutonStatut = document.createElement("button");
        boutonStatut.textContent = client.actif ? "Désactiver" : "Activer";
        boutonStatut.onclick = function() {
            changerStatutClient(client);
        };

        celluleActions.style.whiteSpace = "nowrap";

celluleActions.appendChild(boutonModifier);
celluleActions.appendChild(boutonStatut);
    });

    zone.appendChild(tableau);
}



// 3. RECHERCHE

document
    .getElementById("rechercheClientsAdmin")
    .addEventListener("input", afficherClientsAdmin);


// 4. BOUTON VOIR TOUS LES CLIENTS

document
    .getElementById("btnVoirTousClients")
    .addEventListener("click", chargerTousLesClients);


// 5. OUVRIR LE FORMULAIRE MODIFIER

function ouvrirModificationClient(client) {

    clientAdminEnModification = client.id;

    document.getElementById("adminCodeClient").value =
        client.code_client || "";

    document.getElementById("adminNomClient").value =
        client.nom_complet || "";

    document.getElementById("adminTelephoneClient").value =
        client.telephone || "";

    document.getElementById("adminAdresseClient").value =
        client.adresse || "";

    document.getElementById("adminNumeroPieceClient").value =
        client.numero_piece || "";

    document.getElementById("adminDateInscriptionClient").value =
        client.date_inscription || "";

    document.getElementById("formulaireModifierClient").style.display =
        "block";

}


// 6. ENREGISTRER LES MODIFICATIONS

document
    .getElementById("btnSauverModificationClient")
    .addEventListener("click", async function() {

        if (!clientAdminEnModification) {
            alert("Aucun Client sélectionné.");
            return;
        }

        const code = document.getElementById("adminCodeClient").value.trim();
        const nom = document.getElementById("adminNomClient").value.trim();
        const telephone = document.getElementById("adminTelephoneClient").value.trim();
        const adresse = document.getElementById("adminAdresseClient").value.trim();
        const numeroPiece = document.getElementById("adminNumeroPieceClient").value.trim();
        const dateInscription = document.getElementById("adminDateInscriptionClient").value;

        if (!code || !nom || !telephone || !dateInscription) {
            alert("Veuillez remplir les champs obligatoires.");
            return;
        }

        const { error } = await supabaseClient
            .from("clients")
            .update({
                code_client: code,
                nom_complet: nom,
                telephone: telephone,
                adresse: adresse,
                numero_piece: numeroPiece,
                date_inscription: dateInscription
            })
            .eq("id", clientAdminEnModification);

        if (error) {
            alert("Erreur : " + error.message);
            return;
        }

        alert("Client modifié avec succès !");

        fermerFormulaireModification();

        await chargerTousLesClients();

    });


// 7. ACTIVER / DESACTIVER UN CLIENT

async function changerStatutClient(client) {

    const nouveauStatut = !client.actif;

    const confirmation = confirm(
        nouveauStatut
            ? "Voulez-vous activer ce Client ?"
            : "Voulez-vous désactiver ce Client ?"
    );

    if (!confirmation) {
        return;
    }

    const { error } = await supabaseClient
        .from("clients")
        .update({
            actif: nouveauStatut
        })
        .eq("id", client.id);

    if (error) {
        alert("Erreur : " + error.message);
        return;
    }

    alert(
        nouveauStatut
            ? "Client activé avec succès !"
            : "Client désactivé avec succès !"
    );

    await chargerTousLesClients();

}


// 8. FERMER LE FORMULAIRE

function fermerFormulaireModification() {

    document.getElementById("formulaireModifierClient").style.display =
        "none";

    document.getElementById("adminCodeClient").value = "";
    document.getElementById("adminNomClient").value = "";
    document.getElementById("adminTelephoneClient").value = "";
    document.getElementById("adminAdresseClient").value = "";
    document.getElementById("adminNumeroPieceClient").value = "";
    document.getElementById("adminDateInscriptionClient").value = "";

    clientAdminEnModification = null;

}


document
    .getElementById("btnAnnulerModificationClient")
    .addEventListener("click", fermerFormulaireModification);
	// FERMER LA LISTE DES CLIENTS

document
    .getElementById("btnFermerListeClients")
    .addEventListener("click", function() {

        document.getElementById("listeTousClients").style.display = "none";

    });
	// ======================================

// ======================================
// HISTORIQUE - ADMIN
// ======================================

let historiqueAdmin = [];

// 1. KURONDERA HISTORIQUE YOSE

async function chargerHistoriqueAdmin() {

    const zone = document.getElementById("listeHistoriqueAdmin");

    zone.style.display = "block";
    zone.textContent = "Chargement de l'historique...";

    const { data, error } = await supabaseClient
        .from("historique")
        .select(`
            id,
            agent_id,
            admin_id,
            module,
            action,
            details,
            date_action,
            agents(nom_complet),
            administrateurs(nom_complet)
        `)
        .order("date_action", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    historiqueAdmin = data || [];

    afficherHistoriqueAdmin();
}

// 2. KUGARAGAZA HISTORIQUE

function afficherHistoriqueAdmin() {

    const zone = document.getElementById("listeHistoriqueAdmin");

    const rechercheNom = document
        .getElementById("rechercheNomHistorique")
        .value.toLowerCase().trim();

    const rechercheDate = document
        .getElementById("rechercheDateHistorique")
        .value;

    const rechercheAction = document
        .getElementById("rechercheActionHistorique")
        .value.toLowerCase().trim();

    zone.replaceChildren();

    const filtres = historiqueAdmin.filter(function(item) {

        const nom = item.agents?.nom_complet ||
                    item.administrateurs?.nom_complet || "";

        const texteAction =
            (item.module || "") + " " + (item.action || "");

        const date = item.date_action
            ? item.date_action.substring(0, 10)
            : "";

        return (
            nom.toLowerCase().includes(rechercheNom) &&
            (!rechercheDate || date === rechercheDate) &&
            texteAction.toLowerCase().includes(rechercheAction)
        );
    });

    if (filtres.length === 0) {
        zone.textContent = "Aucun historique trouvé.";
        return;
    }

    const tableau = document.createElement("table");

    const entete = tableau.insertRow();

    [
        "Nom",
        "Module",
        "Action",
        "Détails",
        "Date"
    ].forEach(function(titre) {

        const th = document.createElement("th");
        th.textContent = titre;
        entete.appendChild(th);

    });

    filtres.forEach(function(item) {

        const ligne = tableau.insertRow();

        const nom = item.agents?.nom_complet ||
                    item.administrateurs?.nom_complet ||
                    "Admin";

        const details = typeof item.details === "object" && item.details !== null
            ? JSON.stringify(item.details)
            : item.details || "";

        const valeurs = [
            nom,
            item.module,
            item.action,
            details,
            item.date_action
                ? new Date(item.date_action).toLocaleString()
                : ""
        ];

        valeurs.forEach(function(valeur) {

            const cellule = ligne.insertCell();
            cellule.textContent = valeur || "";

        });

    });

  zone.appendChild(tableau);
}

// 3. BOUTON VOIR HISTORIQUE

document
    .getElementById("btnVoirHistoriqueAdmin")
    .addEventListener("click", chargerHistoriqueAdmin);

// 4. RECHERCHE

document
    .getElementById("rechercheNomHistorique")
    .addEventListener("input", afficherHistoriqueAdmin);

document
    .getElementById("rechercheDateHistorique")
    .addEventListener("change", afficherHistoriqueAdmin);

document
    .getElementById("rechercheActionHistorique")
    .addEventListener("input", afficherHistoriqueAdmin);

// 5. FERMER LA LISTE

document
    .getElementById("btnFermerHistoriqueAdmin")
    .addEventListener("click", function() {

        document.getElementById("listeHistoriqueAdmin").style.display = "none";

    });


// MODIFIER LES ECHEANCES FUTURES POUR TOUS LES AGENTS

document
    .getElementById("btnModifierEcheancesGlobales")
    .addEventListener("click", async function() {

        const jourEcheance = Number(
            document.getElementById("nouveauJourEcheance").value
        );

        const message = document.getElementById("messageEcheancesAdmin");

        if (!Number.isInteger(jourEcheance) || jourEcheance < 1 || jourEcheance > 31) {
            message.textContent = "Veuillez choisir un jour entre 1 et 31.";
            return;
        }

        const codeSecurite = prompt(
            "Veuillez entrer votre Code de sécurité :"
        );

        if (codeSecurite === null || codeSecurite.trim() === "") {
            message.textContent = "Opération annulée.";
            return;
        }

        const confirmation = confirm(
            "Confirmer le changement du jour de remboursement au " +
            jourEcheance +
            " de chaque mois ? Les échéances déjà en retard resteront inchangées."
        );

        if (!confirmation) {
            message.textContent = "Opération annulée.";
            return;
        }

        message.textContent = "Modification en cours...";

        const { data, error } = await supabaseClient.functions.invoke(
            "modifier-echeances",
            {
                body: {
                    jourEcheance: jourEcheance,
                    codeSecurite: codeSecurite.trim()
                }
            }
        );

        if (error) {
            message.textContent = "Erreur : " + error.message;
            return;
        }

        if (data.erreur) {
            message.textContent = data.erreur;
            return;
        }

        message.textContent =
            data.nombre + " échéance(s) modifiée(s) avec succès !";
    });
// ==================================
// CHARGER LES COMMISSIONS ADMIN
// ==================================

async function chargerCommissionsAdmin() {

    const zone = document.getElementById("resultatsCommissionsAdmin");
    const totalZone = document.getElementById("totalCommissionsAdmin");
    const message = document.getElementById("messageCommissionsAdmin");

    zone.textContent = "Chargement des commissions...";
    totalZone.textContent = "";
    message.textContent = "";

    const { data, error } = await supabaseClient
        .rpc("obtenir_commissions_admin");

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    const commissions = [
        {
            nom: "Agent IRIHO Louange",
            montant: Number(data.agent_iriho || 0)
        },
        {
            nom: "Agent NIYONZIMA Liévin",
            montant: Number(data.agent_niyonzima || 0)
        },
        {
            nom: "Administrateur",
            montant: Number(data.admin || 0)
        }
    ];

    const tableau = document.createElement("table");
    const entete = tableau.insertRow();

    ["Bénéficiaire", "Commission (BIF)"].forEach(function(titre) {
        const cellule = document.createElement("th");
        cellule.textContent = titre;
        entete.appendChild(cellule);
    });

    commissions.forEach(function(item) {

        const ligne = tableau.insertRow();

        const celluleNom = ligne.insertCell();
        celluleNom.textContent = item.nom;

        const celluleMontant = ligne.insertCell();
        celluleMontant.textContent =
            item.montant.toLocaleString("fr-FR");
    });

    zone.replaceChildren(tableau);

    totalZone.textContent =
        "TOTAL : " + Number(data.total || 0).toLocaleString("fr-FR") + " BIF";
}
// ==================================
// CHARGER LES NUMEROS DES COMPTES COMMISSIONS
// ==================================

async function chargerNumerosComptesCommissions() {

    const zone = document.getElementById("resultatsNumerosCommissions");

    zone.textContent = "Chargement des comptes...";

    const { data, error } = await supabaseClient
        .from("comptes_commissions")
        .select(`
            id,
            numero_compte,
            agent_id,
            admin_id,
            agents(nom_complet),
            administrateurs(nom_complet)
        `);

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    if (!data || data.length === 0) {
        zone.textContent = "Aucun compte trouvé.";
        return;
    }

    const tableau = document.createElement("table");

    const entete = tableau.insertRow();

    ["Bénéficiaire", "Numéro de compte", "Action"].forEach(function(titre) {
        const cellule = document.createElement("th");
        cellule.textContent = titre;
        entete.appendChild(cellule);
    });

    data.forEach(function(compte) {

        const ligne = tableau.insertRow();

        const nom =
            compte.agents?.nom_complet ||
            compte.administrateurs?.nom_complet ||
            "Administrateur";

        ligne.insertCell().textContent = nom;

        const celluleNumero = ligne.insertCell();

        const champ = document.createElement("input");
        champ.type = "text";
        champ.value = compte.numero_compte || "";
        champ.placeholder = "Entrer le numéro de compte";

        celluleNumero.appendChild(champ);

        const celluleAction = ligne.insertCell();

        const bouton = document.createElement("button");
        bouton.type = "button";
        bouton.textContent = "Enregistrer";

        bouton.addEventListener("click", async function() {

            const nouveauNumero = champ.value.trim();

            if (!nouveauNumero) {
                alert("Veuillez entrer un numéro de compte.");
                return;
            }

            bouton.disabled = true;
            bouton.textContent = "Enregistrement...";

            const { error: erreurModification } = await supabaseClient
                .from("comptes_commissions")
                .update({ numero_compte: nouveauNumero })
                .eq("id", compte.id);

            if (erreurModification) {
                alert("Erreur : " + erreurModification.message);
                bouton.disabled = false;
                bouton.textContent = "Enregistrer";
                return;
            }

            alert("Numéro de compte enregistré avec succès !");
            bouton.disabled = false;
            bouton.textContent = "Enregistrer";
        });

        celluleAction.appendChild(bouton);
    });

    zone.replaceChildren(tableau);
}
// ==================================
// CHARGER LES BONUS DES CLIENTS
// ==================================

async function chargerBonusClientsAdmin() {

    const zone = document.getElementById("resultatsBonusClients");

    zone.textContent = "Chargement des bonus...";

    const { data, error } = await supabaseClient
        .from("historique_bonus_clients")
        .select("*")
        .order("date_bonus", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    const bonus = data || [];

    const totalGagnes = bonus.reduce(
        (s, b) => s + Number(b.montant_bonus || 0), 0
    );

    const totalAttente = bonus
        .filter(b => b.statut === "EN_ATTENTE")
        .reduce((s, b) => s + Number(b.montant_bonus || 0), 0);

    const totalPayes = bonus
        .filter(b => b.statut === "PAYE")
        .reduce((s, b) => s + Number(b.montant_bonus || 0), 0);

    const clientsUniques = new Set(
        bonus.map(b => b.client_id)
    );

    document.getElementById("totalBonusGagnes").textContent =
        "Total bonus gagnés : " +
        totalGagnes.toLocaleString("fr-FR") + " BIF";

    document.getElementById("totalBonusAttente").textContent =
        "Total bonus en attente : " +
        totalAttente.toLocaleString("fr-FR") + " BIF";

    document.getElementById("totalBonusPayes").textContent =
        "Total bonus payés : " +
        totalPayes.toLocaleString("fr-FR") + " BIF";

    document.getElementById("nombreClientsBonus").textContent =
        "Nombre de clients bénéficiaires : " +
        clientsUniques.size;

    if (bonus.length === 0) {
        zone.textContent = "Aucun bonus enregistré pour le moment.";
        return;
    }

    // Charger les noms des clients
    const ids = [...clientsUniques];

    const { data: clients, error: erreurClients } =
        await supabaseClient
            .from("clients")
            .select("id, code_client, nom_complet")
            .in("id", ids);

    if (erreurClients) {
        zone.textContent = "Erreur clients : " + erreurClients.message;
        return;
    }

    const clientsMap = new Map(
        (clients || []).map(c => [c.id, c])
    );

    const tableau = document.createElement("table");
    const entete = tableau.insertRow();

    [
        "Client",
        "Rôle",
        "Montant transfert",
        "Taux",
        "Bonus",
        "Statut",
        "Date bonus",
        "Date paiement"
    ].forEach(titre => {
        const th = document.createElement("th");
        th.textContent = titre;
        entete.appendChild(th);
    });

    bonus.forEach(b => {

        const client = clientsMap.get(b.client_id) || {};

        const ligne = tableau.insertRow();

        const valeurs = [
            (client.code_client || "") + " " +
                (client.nom_complet || "Client inconnu"),
            b.role_bonus,
            Number(b.montant_transfert).toLocaleString("fr-FR") + " BIF",
            b.pourcentage + " %",
            Number(b.montant_bonus).toLocaleString("fr-FR") + " BIF",
            b.statut,
            new Date(b.date_bonus).toLocaleDateString("fr-FR"),
            b.date_paiement
                ? new Date(b.date_paiement).toLocaleDateString("fr-FR")
                : "-"
        ];

        valeurs.forEach(valeur => {
            const cellule = ligne.insertCell();
            cellule.textContent = valeur;
        });
    });

    zone.replaceChildren(tableau);
}

// ==================================
// BOUTON ACTUALISER LES BONUS
// ==================================

document.getElementById("btnChargerBonusClients")
    .addEventListener("click", chargerBonusClientsAdmin);

// ==================================
// BOUTON PAIEMENT DES COMMISSIONS
// ==================================
document.getElementById("btnPayerToutesCommissions")
    .addEventListener("click", async function() {

        const confirmation = confirm(
            "Confirmez-vous le paiement de toutes les commissions ?"
        );

        if (!confirmation) {
            return;
        }
        const { data, error } = await supabaseClient
            .rpc("payer_toutes_commissions_admin");

        if (error) {
            alert("Erreur : " + error.message);
            return;
        }

        alert(data.message || "Paiement effectué avec succès !");

        await chargerCommissionsAdmin();
    });

// ==================================
// BOUTON PAIEMENT DES BONUS CLIENTS
// ==================================
document.getElementById("btnPayerBonusClients")
    .addEventListener("click", async function() {

        const confirmation = confirm(
            "Confirmez-vous le paiement de tous les bonus des clients ?"
        );

        if (!confirmation) {
            return;
        }

        const bouton = this;
        bouton.disabled = true;

        try {
            const { data, error } = await supabaseClient
                .rpc("payer_bonus_clients");

            if (error) {
                alert("Erreur : " + error.message);
                return;
            }

            alert(
                "Paiement terminé !\n" +
                "Clients payés : " + data.clients_payes + "\n" +
                "Total payé : " +
                Number(data.total_paye).toLocaleString("fr-FR") +
                " BIF"
            );

        } catch (e) {
            alert("Erreur : " + e.message);

        } finally {
            bouton.disabled = false;
        }
    });

// NAVIGATION ENTRE LES MODULES ADMIN
// ==================================
const boutonsNavigationAdmin =
    document.querySelectorAll(".menu-admin button");

const sectionsAdmin = [
    "sectionAgents",
    "sectionClientsAdmin",
    "sectionEpargnesAdmin",
    "sectionCreditsAdmin",
	"sectionDemandesCreditsAdmin",
    "sectionRemboursementsAdmin",
    "sectionCaisseAdmin",
    "sectionHistoriqueAdmin",
    "sectionEcheancesAdmin",
      "sectionRapportsAdmin",
    "sectionQuestionsVisiteurs",
  "sectionParametresAdmin",
"sectionStockageAdmin",
"sectionCommissionsAdmin",
"sectionBonusClientsAdmin",
"sectionTenueCompteAdmin",
];

// Cacher toutes les sections au démarrage
sectionsAdmin.forEach(function(id) {
    const section = document.getElementById(id);

    if (section) {
        section.style.display = "none";
    }
});

// Navigation entre les modules
boutonsNavigationAdmin.forEach(function(bouton) {

    bouton.addEventListener("click", function() {

        const sectionChoisie = bouton.dataset.section;
sectionsAdmin.forEach(function(id) {
    const section = document.getElementById(id);

    if (section) {
        section.style.display = "none";
    }
});
    
const section = document.getElementById(sectionChoisie);

if (!section) {
    console.error("Section introuvable :", sectionChoisie);
    return;
}

section.style.display = "block";
if (sectionChoisie === "sectionParametresAdmin") {
    chargerParametresAdmin();
}

if (sectionChoisie === "sectionStockageAdmin") {
    chargerStockageAdmin();
}
		if (sectionChoisie === "sectionCommissionsAdmin") {
    chargerCommissionsAdmin();
    chargerNumerosComptesCommissions();
}
		if (sectionChoisie === "sectionBonusClientsAdmin") {
    chargerBonusClientsAdmin();
}
		if (sectionChoisie === "sectionTenueCompteAdmin") {
    chargerHistoriqueTenueCompteAdmin();
}
        boutonsNavigationAdmin.forEach(function(b) {
            b.classList.remove("actif");
        });

        bouton.classList.add("actif");

    });

});

document.getElementById("btnVoirToutesEpargnes")
.addEventListener("click", async function() {

    const zone = document.getElementById("listeToutesEpargnes");

    zone.textContent = "Chargement des Épargnes...";

    const { data: epargnes, error } = await supabaseClient
        .from("epargnes")
        .select("*")
        .order("date_operation", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    if (!epargnes || epargnes.length === 0) {
        zone.textContent = "Aucune Épargne trouvée.";
        return;
    }

    const { data: agents } = await supabaseClient
        .from("agents")
        .select("id, nom_complet");

    const { data: clients } = await supabaseClient
        .from("clients")
        .select("id, nom_complet");

    const tableau = document.createElement("table");

    const entete = tableau.insertRow();

    [
        "Date",
        "Agent",
        "Client",
        "Type d'opération",
        "Montant (BIF)",
        "Observation"
    ].forEach(function(titre) {
        const cellule = document.createElement("th");
        cellule.textContent = titre;
        entete.appendChild(cellule);
    });

    epargnes.forEach(function(epargne) {

        const agent = (agents || []).find(a => a.id === epargne.agent_id);
        const client = (clients || []).find(c => c.id === epargne.client_id);

        const ligne = tableau.insertRow();

        [
            epargne.date_operation,
            agent ? agent.nom_complet : "",
            client ? client.nom_complet : "",
            epargne.type_operation,
            Number(epargne.montant).toLocaleString("fr-FR"),
            epargne.observation || ""
        ].forEach(function(valeur) {
            const cellule = ligne.insertCell();
            cellule.textContent = valeur ?? "";
        });

    });

    zone.replaceChildren(tableau);

});

document.getElementById("btnFermerEpargnesAdmin")
.addEventListener("click", function() {
    document.getElementById("listeToutesEpargnes").innerHTML = "";
});

document.getElementById("btnVoirTousCredits")
.addEventListener("click", async function() {

    const zone = document.getElementById("listeTousCredits");

    zone.textContent = "Chargement des Crédits...";

    const { data: credits, error } = await supabaseClient
        .from("credits")
        .select("*")
        .order("date_credit", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    if (!credits || credits.length === 0) {
        zone.textContent = "Aucun Crédit trouvé.";
        return;
    }

    const { data: agents } = await supabaseClient
        .from("agents")
        .select("id, nom_complet");

    const { data: clients } = await supabaseClient
        .from("clients")
        .select("id, nom_complet");

    const tableau = document.createElement("table");
    const entete = tableau.insertRow();

    [
    "Date",
    "Agent",
    "Client",
    "Montant Crédit (BIF)",
    "Montant Total (BIF)",
    "Date Échéance",
    "Statut",
    "Actions"

    ].forEach(function(titre) {
        const cellule = document.createElement("th");
        cellule.textContent = titre;
        entete.appendChild(cellule);
    });

    credits.forEach(function(credit) {

        const agent = (agents || []).find(a => a.id === credit.agent_id);
        const client = (clients || []).find(c => c.id === credit.client_id);

        const ligne = tableau.insertRow();

         [
            credit.date_credit,
            agent ? agent.nom_complet : "",
            client ? client.nom_complet : "",
            Number(credit.montant_credit).toLocaleString("fr-FR"),
            Number(credit.montant_total).toLocaleString("fr-FR"),
            credit.date_echeance || "",
            credit.statut || ""
        ].forEach(function(valeur) {
            const cellule = ligne.insertCell();
            cellule.textContent = valeur ?? "";
        });
       const celluleActions = ligne.insertCell();

const btnModifier = document.createElement("button");
btnModifier.textContent = "Demander modification";

btnModifier.addEventListener("click", async function() {

    const raison = prompt("Pourquoi voulez-vous modifier ce crédit ?");

    if (raison === null || raison.trim() === "") {
        alert("Veuillez préciser la raison.");
        return;
    }

    const { data: utilisateur } = await supabaseClient.auth.getUser();

    if (!utilisateur.user) {
        alert("Administrateur non connecté.");
        return;
    }

    const { error } = await supabaseClient
        .from("demandes_modification")
        .insert({
            agent_id: credit.agent_id,
            admin_auth_id: utilisateur.user.id,
            type_operation: "CREDIT",
            operation_id: credit.id,
            action_demandee: "MODIFIER",
            details_demande: { raison: raison }
        });

    if (error) {
        alert("Erreur : " + error.message);
    } else {
        alert("Demande envoyée à l'Agent.");
    }

});


const btnAnnuler = document.createElement("button");
btnAnnuler.textContent = "Demander annulation";

btnAnnuler.addEventListener("click", async function() {

    const raison = prompt("Pourquoi voulez-vous annuler ce crédit ?");

    if (raison === null || raison.trim() === "") {
        alert("Veuillez préciser la raison.");
        return;
    }

    const { data: utilisateur } = await supabaseClient.auth.getUser();

    if (!utilisateur.user) {
        alert("Administrateur non connecté.");
        return;
    }

    const { error } = await supabaseClient
        .from("demandes_modification")
        .insert({
            agent_id: credit.agent_id,
            admin_auth_id: utilisateur.user.id,
            type_operation: "CREDIT",
            operation_id: credit.id,
            action_demandee: "ANNULER",
            details_demande: { raison: raison }
        });

    if (error) {
        alert("Erreur : " + error.message);
    } else {
        alert("Demande d'annulation envoyée à l'Agent.");
    }

});


celluleActions.appendChild(btnModifier);
celluleActions.appendChild(btnAnnuler);

    });

    zone.replaceChildren(tableau);

});

document.getElementById("btnFermerCreditsAdmin")
.addEventListener("click", function() {
    document.getElementById("listeTousCredits").innerHTML = "";
});

document.getElementById("btnVoirTousRemboursements")
.addEventListener("click", async function() {

    const zone = document.getElementById("listeTousRemboursements");

    zone.textContent = "Chargement des Remboursements...";

    const { data: remboursements, error } = await supabaseClient
        .from("remboursements")
        .select("*")
        .order("date_remboursement", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    if (!remboursements || remboursements.length === 0) {
        zone.textContent = "Aucun Remboursement trouvé.";
        return;
    }

    const { data: agents } = await supabaseClient
        .from("agents")
        .select("id, nom_complet");

    const { data: clients } = await supabaseClient
        .from("clients")
        .select("id, nom_complet");

    const { data: credits } = await supabaseClient
        .from("credits")
        .select("id, montant_credit");

    const tableau = document.createElement("table");
    const entete = tableau.insertRow();

    [
        "Date",
        "Agent",
        "Client",
        "Montant Crédit (BIF)",
        "Montant Remboursé (BIF)",
        "Amende Payée",
        "Intérêt Payé",
        "Capital Payé"
    ].forEach(function(titre) {
        const cellule = document.createElement("th");
        cellule.textContent = titre;
        entete.appendChild(cellule);
    });

    remboursements.forEach(function(remboursement) {

        const agent = (agents || []).find(a => a.id === remboursement.agent_id);
        const client = (clients || []).find(c => c.id === remboursement.client_id);
        const credit = (credits || []).find(c => c.id === remboursement.credit_id);

        const ligne = tableau.insertRow();

        [
            remboursement.date_remboursement,
            agent ? agent.nom_complet : "",
            client ? client.nom_complet : "",
            credit ? Number(credit.montant_credit).toLocaleString("fr-FR") : "",
            Number(remboursement.montant_rembourse).toLocaleString("fr-FR"),
            Number(remboursement.amende_payee || 0).toLocaleString("fr-FR"),
            Number(remboursement.interet_paye || 0).toLocaleString("fr-FR"),
            Number(remboursement.capital_paye || 0).toLocaleString("fr-FR")
        ].forEach(function(valeur) {
            const cellule = ligne.insertCell();
            cellule.textContent = valeur ?? "";
        });

    });

    zone.replaceChildren(tableau);

});

document.getElementById("btnFermerRemboursementsAdmin")
.addEventListener("click", function() {
    document.getElementById("listeTousRemboursements").innerHTML = "";
});

document.getElementById("btnVoirCaisseAdmin")
.addEventListener("click", async function() {

    const zone = document.getElementById("listeCaisseAdmin");

    zone.textContent = "Chargement des opérations de caisse...";

    const { data: operations, error } = await supabaseClient
        .from("caisse_operations")
        .select("*")
        .order("date_operation", { ascending: false });
const { data: operationsAdmin, error: errorAdmin } = await supabaseClient
    .from("caisse_generale_admin")
    .select("*")
    .order("date_operation", { ascending: false });
	if (errorAdmin) {
    console.error("Erreur caisse générale admin :", errorAdmin);
}
    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

   if (
    (!operations || operations.length === 0) &&
    (!operationsAdmin || operationsAdmin.length === 0)
) {
    zone.textContent = "Aucune opération de caisse trouvée.";
    document.getElementById("soldeGeneralAdmin").textContent = "0 BIF";
    return;
}

    const { data: agents } = await supabaseClient
        .from("agents")
        .select("id, nom_complet");

   let totalEntrees = 0;
let totalSorties = 0;
(operationsAdmin || []).forEach(function(operation) {
    const montant = Number(operation.montant) || 0;

    if (operation.type_operation === "ENTREE") {
        totalEntrees += montant;
    } else if (operation.type_operation === "SORTIE") {
        totalSorties += montant;
    }
});


    const tableau = document.createElement("table");
    const entete = tableau.insertRow();

    [
        "Date",
        "Agent",
        "Type",
        "Source",
        "Montant (BIF)",
        "Observation"
    ].forEach(function(titre) {
        const cellule = document.createElement("th");
        cellule.textContent = titre;
        entete.appendChild(cellule);
    });

    operations.forEach(function(operation) {

        const agent = (agents || []).find(a => a.id === operation.agent_id);
        const montant = Number(operation.montant) || 0;

        if (operation.type_operation === "ENTREE") {
            totalEntrees += montant;
        } else if (operation.type_operation === "SORTIE") {
            totalSorties += montant;
        }

        const ligne = tableau.insertRow();

        [
            operation.date_operation,
            agent ? agent.nom_complet : "",
            operation.type_operation,
            operation.source_type,
            montant.toLocaleString("fr-FR"),
            operation.observation || ""
        ].forEach(function(valeur) {
            const cellule = ligne.insertCell();
            cellule.textContent = valeur ?? "";
        });

    });
    
(operationsAdmin || []).forEach(function(operation) {

    const ligne = tableau.insertRow();
    const montant = Number(operation.montant) || 0;

    [
        operation.date_operation,
        "ADMIN",
        operation.type_operation,
        operation.source_type,
        montant.toLocaleString("fr-FR"),
        operation.observation || ""
    ].forEach(function(valeur) {
        const cellule = ligne.insertCell();
        cellule.textContent = valeur ?? "";
    });

});
	const solde = totalEntrees - totalSorties;

document.getElementById("soldeGeneralAdmin").textContent =
    solde.toLocaleString("fr-FR") + " BIF";
    const resume = document.createElement("p");
    resume.textContent =
        "Total Entrées : " + totalEntrees.toLocaleString("fr-FR") +
        " BIF | Total Sorties : " + totalSorties.toLocaleString("fr-FR") +
        " BIF";

    zone.replaceChildren(resume, tableau);

});

document.getElementById("btnFermerCaisseAdmin")
.addEventListener("click", function() {
    document.getElementById("listeCaisseAdmin").innerHTML = "";
});

document.getElementById("btnChargerRapports")
.addEventListener("click", async function() {

    const zone = document.getElementById("resultatsRapportsAdmin");

    zone.textContent = "Chargement des Rapports...";

    const [
        resultatAgents,
        resultatClients,
        resultatEpargnes,
        resultatCredits,
        resultatRemboursements,
        resultatCaisse,
	    resultatCaisseAdmin
    ] = await Promise.all([

        supabaseClient.from("agents").select("id"),
        supabaseClient.from("clients").select("id"),
        supabaseClient.from("epargnes").select("type_operation, montant"),
        supabaseClient.from("credits").select("montant_credit"),
        supabaseClient.from("remboursements").select("montant_rembourse"),
        supabaseClient.from("caisse_operations").select("type_operation, montant"),
supabaseClient.from("caisse_generale_admin").select("type_operation, montant")
    ]);

    const resultats = [
        resultatAgents,
        resultatClients,
        resultatEpargnes,
        resultatCredits,
        resultatRemboursements,
        resultatCaisse,
		resultatCaisseAdmin
    ];

    const erreur = resultats.find(r => r.error);

    if (erreur) {
        zone.textContent = "Erreur : " + erreur.error.message;
        return;
    }

    const agents = resultatAgents.data || [];
    const clients = resultatClients.data || [];
    const epargnes = resultatEpargnes.data || [];
    const credits = resultatCredits.data || [];
    const remboursements = resultatRemboursements.data || [];
    const caisse = resultatCaisse.data || [];
const caisseAdmin = resultatCaisseAdmin.data || [];
    let totalDepots = 0;
    let totalRetraits = 0;
    let totalCredits = 0;
    let totalRemboursements = 0;
    let totalEntrees = 0;
    let totalSorties = 0;

    epargnes.forEach(function(e) {
        if (e.type_operation === "DEPOT") {
            totalDepots += Number(e.montant) || 0;
        }

        if (e.type_operation === "RETRAIT") {
            totalRetraits += Number(e.montant) || 0;
        }
    });

    credits.forEach(function(c) {
        totalCredits += Number(c.montant_credit) || 0;
    });

    remboursements.forEach(function(r) {
        totalRemboursements += Number(r.montant_rembourse) || 0;
    });

    caisse.forEach(function(operation) {
        const montant = Number(operation.montant) || 0;

        if (operation.type_operation === "ENTREE") {
            totalEntrees += montant;
        }

        if (operation.type_operation === "SORTIE") {
            totalSorties += montant;
        }
    });
caisseAdmin.forEach(function(operation) {
    const montant = Number(operation.montant) || 0;

    if (operation.type_operation === "ENTREE") {
        totalEntrees += montant;
    }

    if (operation.type_operation === "SORTIE") {
        totalSorties += montant;
    }
});
    const soldeCaisse = totalEntrees - totalSorties;

    const tableau = document.createElement("table");
    const entete = tableau.insertRow();

    ["Indicateur", "Résultat"].forEach(function(titre) {
        const cellule = document.createElement("th");
        cellule.textContent = titre;
        entete.appendChild(cellule);
    });

    const lignes = [
        ["Nombre total d'Agents", agents.length],
        ["Nombre total de Clients", clients.length],
        ["Total des Dépôts (BIF)", totalDepots.toLocaleString("fr-FR")],
        ["Total des Retraits (BIF)", totalRetraits.toLocaleString("fr-FR")],
        ["Total des Crédits (BIF)", totalCredits.toLocaleString("fr-FR")],
        ["Total des Remboursements (BIF)", totalRemboursements.toLocaleString("fr-FR")],
        ["Total Entrées Caisse (BIF)", totalEntrees.toLocaleString("fr-FR")],
        ["Total Sorties Caisse (BIF)", totalSorties.toLocaleString("fr-FR")],
        ["Solde Général Caisse (BIF)", soldeCaisse.toLocaleString("fr-FR")]
    ];

    lignes.forEach(function(element) {
        const ligne = tableau.insertRow();

        element.forEach(function(valeur) {
            const cellule = ligne.insertCell();
            cellule.textContent = valeur;
        });
    });

    zone.replaceChildren(tableau);

});

document.getElementById("btnVoirReponsesDemandes")
.addEventListener("click", async function() {

    const zone = document.getElementById("listeReponsesDemandes");

    zone.textContent = "Chargement des réponses...";

    const { data: demandes, error } = await supabaseClient
        .from("demandes_modification")
        .select("*")
        .in("statut", ["ACCEPTEE", "REFUSEE", "EXECUTEE"])
        .order("date_reponse", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    if (!demandes || demandes.length === 0) {
        zone.textContent = "Aucune réponse des Agents pour le moment.";
        return;
    }

    const { data: agents } = await supabaseClient
        .from("agents")
        .select("id, nom_complet");

    const tableau = document.createElement("table");

    const entete = tableau.insertRow();

    [
        "Agent",
        "Opération",
        "Action demandée",
        "Réponse",
        "Explication de l'Agent",
"Date réponse",
"Actions"
    ].forEach(function(titre) {
        const cellule = document.createElement("th");
        cellule.textContent = titre;
        entete.appendChild(cellule);
    });

    
demandes.forEach(function(demande) {

    const agent = (agents || []).find(
        a => a.id === demande.agent_id
    );

    const ligne = tableau.insertRow();

    [
        agent ? agent.nom_complet : "",
        demande.type_operation,
        demande.action_demandee,
        demande.statut,
        demande.reponse_agent || "Aucune explication",
        demande.date_reponse
            ? new Date(demande.date_reponse).toLocaleString("fr-FR")
            : ""
    ].forEach(function(valeur) {
        const cellule = ligne.insertCell();
        cellule.textContent = valeur ?? "";
    });

    const celluleActions = ligne.insertCell();

    // MODIFIER LA DURÉE DU CRÉDIT
    if (
        demande.type_operation === "CREDIT" &&
        demande.action_demandee === "MODIFIER" &&
        demande.statut === "ACCEPTEE"
    ) {

        const btnModifier = document.createElement("button");
        btnModifier.textContent = "Modifier la durée";

        btnModifier.addEventListener("click", async function() {

            const nouvelleDuree = prompt(
                "Entrez la nouvelle durée du crédit en mois :"
            );

            if (nouvelleDuree === null) return;

            const duree = Number(nouvelleDuree);

            if (
                !Number.isInteger(duree) ||
                duree <= 0
            ) {
                alert("Veuillez entrer une durée valide.");
                return;
            }

            const confirmation = confirm(
                "Confirmez-vous la nouvelle durée de " +
                duree + " mois ?"
            );

            if (!confirmation) return;

            const { data, error } = await supabaseClient.rpc(
                "modifier_duree_credit_approuvee",
                {
                    p_demande_id: demande.id,
                    p_nouvelle_duree: duree
                }
            );

            if (error) {
    alert(
        "Erreur : " + error.message +
        "\nCode : " + error.code +
        "\nDétails : " + error.details +
        "\nIndice : " + error.hint
    );
    return;
}

            alert(data || "Durée du crédit modifiée avec succès.");

            document.getElementById(
                "btnVoirReponsesDemandes"
            ).click();

            document.getElementById(
                "btnVoirTousCredits"
            ).click();

        });

        celluleActions.appendChild(btnModifier);
    }

    // SUPPRIMER LE CRÉDIT
    if (
        demande.type_operation === "CREDIT" &&
        demande.action_demandee === "ANNULER" &&
        demande.statut === "ACCEPTEE"
    ) {

        const btnSupprimer = document.createElement("button");
        btnSupprimer.textContent = "Supprimer le Crédit";

        btnSupprimer.addEventListener("click", async function() {

            const confirmation = confirm(
                "Voulez-vous vraiment supprimer définitivement ce crédit ?"
            );

            if (!confirmation) return;

            const { data, error } = await supabaseClient.rpc(
                "supprimer_credit_approuve",
                {
                    p_demande_id: demande.id
                }
            );

            if (error) {
                alert("Erreur : " + error.message);
                return;
            }

            alert(data || "Crédit supprimé et historique enregistré.");

            document.getElementById(
                "btnVoirReponsesDemandes"
            ).click();

            document.getElementById(
                "btnVoirTousCredits"
            ).click();

        });

        celluleActions.appendChild(btnSupprimer);
    }

});

    zone.replaceChildren(tableau);

});

// ======================================


// ======================================
// QUESTIONS DES VISITEURS
// REPONSE PAR L'ADMIN
// ======================================

const btnVoirQuestionsVisiteurs =
    document.getElementById("btnVoirQuestionsVisiteurs");

if (btnVoirQuestionsVisiteurs) {

    btnVoirQuestionsVisiteurs.addEventListener("click", chargerQuestionsVisiteurs);

}

async function chargerQuestionsVisiteurs() {

    const zone = document.getElementById("listeQuestionsVisiteurs");

    zone.textContent = "Chargement des questions...";

    const { data: questions, error } = await supabaseClient
        .from("demandes_questions")
        .select("id, nom_complet, telephone, province, commune, colline, question, reponse_admin, date_creation, date_reponse")
        .order("date_creation", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    if (!questions || questions.length === 0) {
        zone.textContent = "Aucune question reçue.";
        return;
    }

    const tableau = document.createElement("table");
    tableau.style.width = "100%";
    tableau.style.borderCollapse = "collapse";

    const entete = tableau.insertRow();

    [
        "Nom complet",
        "Téléphone",
        "Province",
        "Commune",
        "Colline",
        "Question",
        "Réponse de l'Admin",
        "Action"
    ].forEach(function(titre) {

        const th = document.createElement("th");
        th.textContent = titre;
        entete.appendChild(th);

    });

    questions.forEach(function(item) {

        const ligne = tableau.insertRow();

        [
            item.nom_complet,
            item.telephone,
            item.province,
            item.commune,
            item.colline,
            item.question
        ].forEach(function(valeur) {

            const cellule = ligne.insertCell();
            cellule.textContent = valeur || "";

        });

        const celluleReponse = ligne.insertCell();

        const champReponse = document.createElement("textarea");
        champReponse.value = item.reponse_admin || "";
        champReponse.placeholder = "Écrire la réponse...";
        champReponse.style.width = "200px";
        champReponse.rows = 3;

        celluleReponse.appendChild(champReponse);

        const celluleAction = ligne.insertCell();

        const boutonRepondre = document.createElement("button");
        boutonRepondre.type = "button";
        boutonRepondre.textContent = "Répondre";

        boutonRepondre.addEventListener("click", async function() {

            const reponse = champReponse.value.trim();

            if (!reponse) {
                alert("Veuillez écrire une réponse.");
                return;
            }

            boutonRepondre.disabled = true;
            boutonRepondre.textContent = "Enregistrement...";

            const { error: erreurReponse } = await supabaseClient
                .from("demandes_questions")
                .update({
                    reponse_admin: reponse,
                    date_reponse: new Date().toISOString()
                })
                .eq("id", item.id);

            if (erreurReponse) {

                alert("Erreur : " + erreurReponse.message);
                boutonRepondre.disabled = false;
                boutonRepondre.textContent = "Répondre";
                return;

            }

            alert("Réponse enregistrée avec succès.");

            boutonRepondre.disabled = false;
            boutonRepondre.textContent = "Réponse enregistrée";

        });

        celluleAction.appendChild(boutonRepondre);

    });

    zone.replaceChildren(tableau);
}

// ==========================================
// RECHERCHE DE TOUTES LES OPERATIONS - ADMIN
// ==========================================

const btnRechercherOperations = document.getElementById(
    "btnRechercherOperations"
);

if (btnRechercherOperations) {

    btnRechercherOperations.addEventListener("click", async function() {

        const dateDebut = document.getElementById(
            "dateDebutOperations"
        ).value;

        const dateFin = document.getElementById(
            "dateFinOperations"
        ).value;

        const zone = document.getElementById(
            "resultatsOperationsAdmin"
        );

        if (!dateDebut || !dateFin) {
            alert("Veuillez choisir la date de début et la date de fin.");
            return;
        }

        if (dateDebut > dateFin) {
            alert("La date de début doit être avant la date de fin.");
            return;
        }

        zone.textContent = "Recherche des opérations en cours...";

        try {

            const [
                resultatEpargnes,
                resultatCredits,
                resultatRemboursements,
                resultatCaisse,
                resultatAgents,
                resultatClients
            ] = await Promise.all([

                supabaseClient
                    .from("epargnes")
                    .select("*")
                    .gte("date_operation", dateDebut)
                    .lte("date_operation", dateFin),

                supabaseClient
                    .from("credits")
                    .select("*")
                    .gte("date_credit", dateDebut)
                    .lte("date_credit", dateFin),

                supabaseClient
                    .from("remboursements")
                    .select("*")
                    .gte("date_remboursement", dateDebut)
                    .lte("date_remboursement", dateFin),

                supabaseClient
                    .from("caisse_operations")
                    .select("*")
                    .gte("date_operation", dateDebut)
                    .lte("date_operation", dateFin),

                supabaseClient
                    .from("agents")
                    .select("id, nom_complet"),

                supabaseClient
                    .from("clients")
                    .select("id, nom_complet")

            ]);

            const resultats = [
                resultatEpargnes,
                resultatCredits,
                resultatRemboursements,
                resultatCaisse,
                resultatAgents,
                resultatClients
            ];

            const erreur = resultats.find(r => r.error);

            if (erreur) {
                zone.textContent = "Erreur : " + erreur.error.message;
                return;
            }

            const agents = resultatAgents.data || [];
            const clients = resultatClients.data || [];

            let operations = [];

            function ajouterOperation(
                liste,
                type,
                champDate,
                champMontant,
                avecTypeOperation
            ) {

                (liste || []).forEach(function(item) {

                    const agent = agents.find(
                        a => a.id === item.agent_id
                    );

                    const client = clients.find(
                        c => c.id === item.client_id
                    );

                    let typeFinal = type;

                    if (avecTypeOperation && item.type_operation) {
                        typeFinal = type + " - " + item.type_operation;
                    }

                    operations.push({

                        date: item[champDate]
                            ? item[champDate].toString().slice(0, 10)
                            : "",

                        type: typeFinal,
                        client: client ? client.nom_complet : "",
                        agent: agent ? agent.nom_complet : "",
                        montant: Number(item[champMontant]) || 0

                    });

                });

            }

            // ÉPARGNES : DÉPÔT ET RETRAIT
            ajouterOperation(
                resultatEpargnes.data,
                "ÉPARGNE",
                "date_operation",
                "montant",
                true
            );

            // CRÉDITS
            ajouterOperation(
                resultatCredits.data,
                "CRÉDIT",
                "date_credit",
                "montant_credit",
                false
            );

            // REMBOURSEMENTS
            ajouterOperation(
                resultatRemboursements.data,
                "REMBOURSEMENT",
                "date_remboursement",
                "montant_rembourse",
                false
            );

            // CAISSE : ENTRÉE ET SORTIE
            ajouterOperation(
                resultatCaisse.data,
                "CAISSE",
                "date_operation",
                "montant",
                true
            );

            // CLASSER LES OPÉRATIONS PAR DATE
            operations.sort(function(a, b) {
                return a.date.localeCompare(b.date);
            });

            if (operations.length === 0) {
                zone.textContent =
                    "Aucune opération trouvée pour cette période.";
                return;
            }

            // ==========================================
            // CALCUL DU BILAN DES OPERATIONS
            // ==========================================

            const totalDepots = operations
                .filter(o => o.type.includes("DEPOT"))
                .reduce((total, o) => total + o.montant, 0);

            const totalRetraits = operations
                .filter(o => o.type.includes("RETRAIT"))
                .reduce((total, o) => total + o.montant, 0);

            const totalCredits = operations
                .filter(o => o.type === "CRÉDIT")
                .reduce((total, o) => total + o.montant, 0);

            const totalRemboursements = operations
                .filter(o => o.type === "REMBOURSEMENT")
                .reduce((total, o) => total + o.montant, 0);

            const totalEntreesCaisse = operations
                .filter(o => o.type.includes("CAISSE") && o.type.includes("ENTREE"))
                .reduce((total, o) => total + o.montant, 0);

            const totalSortiesCaisse = operations
                .filter(o => o.type.includes("CAISSE") && o.type.includes("SORTIE"))
                .reduce((total, o) => total + o.montant, 0);

            const bilanZone = document.getElementById(
                "bilanOperationsAdmin"
            );

            if (bilanZone) {

                bilanZone.innerHTML = `
                    <table style="width:100%; border-collapse:collapse;">
                        <tr><th>Indicateur</th><th>Montant (BIF)</th></tr>
                        <tr><td>Total des dépôts</td><td>${totalDepots.toLocaleString("fr-FR")}</td></tr>
                        <tr><td>Total des retraits</td><td>${totalRetraits.toLocaleString("fr-FR")}</td></tr>
                        <tr><td>Total des crédits</td><td>${totalCredits.toLocaleString("fr-FR")}</td></tr>
                        <tr><td>Total des remboursements</td><td>${totalRemboursements.toLocaleString("fr-FR")}</td></tr>
                        <tr><td>Total des entrées caisse</td><td>${totalEntreesCaisse.toLocaleString("fr-FR")}</td></tr>
                        <tr><td>Total des sorties caisse</td><td>${totalSortiesCaisse.toLocaleString("fr-FR")}</td></tr>
                        <tr><th>Nombre total d'opérations</th><th>${operations.length}</th></tr>
                    </table>
                `;

            }

            // CRÉER LE TABLEAU
            const tableau = document.createElement("table");

            tableau.style.width = "100%";
            tableau.style.borderCollapse = "collapse";

            const entete = tableau.insertRow();

            [
                "Date",
                "Type d'opération",
                "Client",
                "Agent",
                "Montant (BIF)"
            ].forEach(function(titre) {

                const cellule = document.createElement("th");

                cellule.textContent = titre;
                cellule.style.border = "1px solid black";
                cellule.style.padding = "8px";

                entete.appendChild(cellule);

            });

            // REMPLIR LE TABLEAU
            operations.forEach(function(operation) {

                const ligne = tableau.insertRow();

                [
                    operation.date,
                    operation.type,
                    operation.client,
                    operation.agent,
                    operation.montant.toLocaleString("fr-FR")
                ].forEach(function(valeur) {

                    const cellule = ligne.insertCell();

                    cellule.textContent = valeur;
                    cellule.style.border = "1px solid black";
                    cellule.style.padding = "8px";

                });

            });

            zone.replaceChildren(tableau);

        } catch (error) {

            zone.textContent = "Erreur : " + error.message;

        }

    });

}


// ==========================================
// IMPRESSION DES OPERATIONS - ADMIN
// ==========================================

const btnImprimerOperations = document.getElementById(
    "btnImprimerOperations"
);

if (btnImprimerOperations) {

    btnImprimerOperations.addEventListener("click", function() {

        const zone = document.getElementById(
            "resultatsOperationsAdmin"
        );

        if (!zone || !zone.querySelector("table")) {
            alert("Veuillez d'abord rechercher les opérations.");
            return;
        }

        window.print();

    });

}

// ==========================================
// EXPORTATION DES OPERATIONS ET BILAN - ADMIN
// ==========================================

const btnExporterOperations = document.getElementById(
    "btnExporterOperations"
);

if (btnExporterOperations) {

    btnExporterOperations.addEventListener("click", function() {

        const zone = document.getElementById(
            "resultatsOperationsAdmin"
        );

        const bilanZone = document.getElementById(
            "bilanOperationsAdmin"
        );

        const tableauOperations = zone
            ? zone.querySelector("table")
            : null;

        const tableauBilan = bilanZone
            ? bilanZone.querySelector("table")
            : null;

        if (!tableauOperations) {
            alert("Veuillez d'abord rechercher les opérations.");
            return;
        }

        const lignes = [];

        function ajouterTableau(tableau, titre) {

            if (!tableau) return;

            lignes.push('"' + titre + '"');

            Array.from(tableau.rows).forEach(function(ligne) {

                const cellules = Array.from(ligne.cells).map(
                    function(cellule) {

                        return '"' + cellule.textContent
                            .replace(/"/g, '""') + '"';

                    }
                );

                lignes.push(cellules.join(";"));

            });

            lignes.push("");

        }

        ajouterTableau(
            tableauOperations,
            "LISTE DES OPERATIONS"
        );

        ajouterTableau(
            tableauBilan,
            "BILAN DES OPERATIONS"
        );

        const contenu = "\uFEFF" + lignes.join("\r\n");

        const fichier = new Blob(
            [contenu],
            { type: "text/csv;charset=utf-8;" }
        );

        const url = URL.createObjectURL(fichier);

        const lien = document.createElement("a");

        lien.href = url;
        lien.download = "Operations_Admin_avec_Bilan.csv";

        document.body.appendChild(lien);
        lien.click();

        document.body.removeChild(lien);

        URL.revokeObjectURL(url);

    });

}
// ==================================
// CHARGER PARAMETRES ADMIN
// ==================================

async function chargerParametresAdmin() {

    const { data, error } = await supabaseClient
        .from("parametres")
        .select("*")
        .eq("id", 1)
        .single();

    if (error) {
        document.getElementById("messageParametres").textContent =
            "Erreur : " + error.message;
        return;
    }

    document.getElementById("fraisInscription").value = data.frais_inscription;
    document.getElementById("fraisRetrait").value = data.frais_retrait;
    document.getElementById("fraisCredit").value = data.frais_credit;
    document.getElementById("fraisTenueCompte").value = data.frais_tenue_compte;
	document.getElementById("bonusInvitation").value =
    data.bonus_invitation;
    document.getElementById("tauxInteretCredit").value =
    data.taux_interet_credit;

document.getElementById("periodeInactivite").value =
    data.periode_inactivite;
    document.getElementById("tauxAmende").value = data.taux_amende;
    document.getElementById("tauxInteretRetard").value = data.taux_interet_retard;
    document.getElementById("jourEcheance").value = data.jour_echeance;

    document.getElementById("fraisTransfertPourcentage").value = data.frais_transfert_pourcentage;
    document.getElementById("commissionAgentExpediteur").value = data.commission_agent_expediteur;
    document.getElementById("commissionAgentBeneficiaire").value = data.commission_agent_beneficiaire;
    document.getElementById("commissionAdmin").value = data.commission_admin;
document.getElementById("bonusClientExpediteur").value =
    data.bonus_client_expediteur;

document.getElementById("bonusClientBeneficiaire").value =
    data.bonus_client_beneficiaire;
	document.getElementById("bonusClientRemboursementCredit").value =
    data.bonus_client_remboursement_credit;
    calculerCommissionCaisseGenerale();
	console.log("Bonus expéditeur :", data.bonus_client_expediteur);
console.log("Bonus bénéficiaire :", data.bonus_client_beneficiaire);
}
document.getElementById("commissionAgentExpediteur")
    .addEventListener("input", calculerCommissionCaisseGenerale);

document.getElementById("commissionAgentBeneficiaire")
    .addEventListener("input", calculerCommissionCaisseGenerale);

document.getElementById("commissionAdmin")
    .addEventListener("input", calculerCommissionCaisseGenerale);
document.getElementById("bonusClientExpediteur")
    .addEventListener("input", calculerCommissionCaisseGenerale);

document.getElementById("bonusClientBeneficiaire")
    .addEventListener("input", calculerCommissionCaisseGenerale);
// ==================================
// CALCUL COMMISSION CAISSE GENERALE
// ==================================

function calculerCommissionCaisseGenerale() {

    const expediteur = Number(
        document.getElementById("commissionAgentExpediteur").value
    );

    const beneficiaire = Number(
        document.getElementById("commissionAgentBeneficiaire").value
    );

    const admin = Number(
        document.getElementById("commissionAdmin").value
    );

    const bonusExpediteur = Number(
        document.getElementById("bonusClientExpediteur").value
    );

    const bonusBeneficiaire = Number(
        document.getElementById("bonusClientBeneficiaire").value
    );

    const caisse = 100 - expediteur - beneficiaire - admin
                   - bonusExpediteur - bonusBeneficiaire;

    document.getElementById("commissionCaisseGenerale").value =
        caisse.toFixed(2);
}
// ==================================
// ENREGISTREMENT DES PARAMETRES
// ==================================

const btnEnregistrerParametres = document.getElementById(
    "btnEnregistrerParametres"
);

if (btnEnregistrerParametres) {

    btnEnregistrerParametres.addEventListener("click", async function() {

        const message = document.getElementById("messageParametres");

        const fraisInscription = Number(document.getElementById("fraisInscription").value);
        const fraisRetrait = Number(document.getElementById("fraisRetrait").value);
        const fraisCredit = Number(
    document.getElementById("fraisCredit").value
);

const tauxInteretCredit = Number(
    document.getElementById("tauxInteretCredit").value
);

const periodeInactivite = Number(
    document.getElementById("periodeInactivite").value
);

const fraisTenueCompte = Number(
    document.getElementById("fraisTenueCompte").value
);
const bonusInvitation = Number(
    document.getElementById("bonusInvitation").value
);
        const tauxAmende = Number(document.getElementById("tauxAmende").value);
        const tauxInteretRetard = Number(document.getElementById("tauxInteretRetard").value);
        const jourEcheance = Number(document.getElementById("jourEcheance").value);

        const fraisTransfertPourcentage = Number(
            document.getElementById("fraisTransfertPourcentage").value
        );

        const commissionAgentExpediteur = Number(
            document.getElementById("commissionAgentExpediteur").value
        );

        const commissionAgentBeneficiaire = Number(
            document.getElementById("commissionAgentBeneficiaire").value
        );

        const commissionAdmin = Number(
            document.getElementById("commissionAdmin").value
        );
const bonusClientExpediteur = Number(
    document.getElementById("bonusClientExpediteur").value
);

const bonusClientBeneficiaire = Number(
    document.getElementById("bonusClientBeneficiaire").value
);
		const bonusClientRemboursementCredit = Number(
    document.getElementById("bonusClientRemboursementCredit").value
);
 const frais = [
    fraisInscription,
    fraisRetrait,
    fraisCredit,
    fraisTenueCompte,
    bonusInvitation
];

        if (frais.some(v => !Number.isFinite(v) || v < 0)) {
    message.textContent = "Veuillez entrer des montants valides.";
    return;
}
if (!Number.isFinite(fraisCredit) ||
    fraisCredit < 0 || fraisCredit > 100) {
    message.textContent =
        "Le frais de demande de crédit doit être entre 0 et 100%.";
    return;
}

if (!Number.isFinite(tauxInteretCredit) ||
    tauxInteretCredit < 0 || tauxInteretCredit > 100) {
    message.textContent =
        "Le taux d'intérêt crédit doit être entre 0 et 100%.";
    return;
}

if (!Number.isInteger(periodeInactivite) ||
    periodeInactivite < 1) {
    message.textContent =
        "La période d'inactivité doit être un nombre entier supérieur à 0.";
    return;
}
if (!Number.isFinite(fraisRetrait) ||
    fraisRetrait < 0 || fraisRetrait > 100) {
    message.textContent =
        "Veuillez entrer un frais de retrait valide (0 à 100%).";
    return;
}

        if (!Number.isFinite(tauxAmende) || tauxAmende < 0 || tauxAmende > 100) {
            message.textContent = "Veuillez entrer un taux d'amende valide (0 à 100).";
            return;
        }

        if (!Number.isFinite(tauxInteretRetard) || tauxInteretRetard < 0 || tauxInteretRetard > 100) {
            message.textContent = "Veuillez entrer un taux d'intérêt de retard valide (0 à 100).";
            return;
        }

        if (!Number.isInteger(jourEcheance) || jourEcheance < 1 || jourEcheance > 31) {
            message.textContent = "Veuillez entrer un jour d'échéance valide (1 à 31).";
            return;
        }

        if (!Number.isFinite(fraisTransfertPourcentage) ||
            fraisTransfertPourcentage < 0 || fraisTransfertPourcentage > 100) {
            message.textContent = "Veuillez entrer un frais de transfert valide (0 à 100).";
            return;
        }

        const repartition = [
    commissionAgentExpediteur,
    commissionAgentBeneficiaire,
    commissionAdmin,
    bonusClientExpediteur,
    bonusClientBeneficiaire
];

if (repartition.some(v => !Number.isFinite(v) || v < 0 || v > 100)) {
    message.textContent =
        "Veuillez entrer des commissions et bonus valides (0 à 100).";
    return;
}

const totalRepartition = repartition.reduce(
    (total, v) => total + v, 0
);

if (totalRepartition > 100) {
    message.textContent =
        "Le total des commissions et bonus ne peut pas dépasser 100%.";
    return;
}
    
if (!Number.isFinite(bonusClientRemboursementCredit) ||
    bonusClientRemboursementCredit < 0 ||
    bonusClientRemboursementCredit > 100) {
    message.textContent =
        "Veuillez entrer un bonus de remboursement valide (0 à 100%).";
    return;
}
        btnEnregistrerParametres.disabled = true;
        message.textContent = "Enregistrement en cours...";

        try {

            const { data: parametresModifies, error } = await supabaseClient
                .from("parametres")
                .update({
                    frais_inscription: fraisInscription,
                    frais_retrait: fraisRetrait,
                    frais_credit: fraisCredit,
taux_interet_credit: tauxInteretCredit,
periode_inactivite: periodeInactivite,
frais_tenue_compte: fraisTenueCompte,
bonus_invitation: bonusInvitation,
                    frais_transfert: fraisTransfert,

                    taux_amende: tauxAmende,
                    taux_interet_retard: tauxInteretRetard,
                    jour_echeance: jourEcheance,

                    frais_transfert_pourcentage: fraisTransfertPourcentage,
                    commission_agent_expediteur: commissionAgentExpediteur,
                    commission_agent_beneficiaire: commissionAgentBeneficiaire,
                   commission_admin: commissionAdmin,

bonus_client_expediteur: Number(
    document.getElementById("bonusClientExpediteur").value
),

bonus_client_beneficiaire: Number(
    document.getElementById("bonusClientBeneficiaire").value
),
bonus_client_remboursement_credit:
    bonusClientRemboursementCredit,
date_modification: new Date().toISOString()
                })
                        .eq("id", 1)
.select("id, bonus_invitation")
.single();
            if (error) {
                message.textContent = "Erreur : " + error.message;
                return;
            }

            const { error: erreurEcheances } = await supabaseClient
                .rpc("modifier_echeances_non_payees");

            if (erreurEcheances) {
                message.textContent =
                    "Paramètres enregistrés, mais erreur de modification des échéances : " +
                    erreurEcheances.message;
                return;
            }

            await chargerParametresAdmin();

            message.textContent = "Paramètres enregistrés avec succès.";

        } catch (error) {

            message.textContent = "Erreur : " + error.message;

        } finally {

            btnEnregistrerParametres.disabled = false;
        }
    });
}

// ===============================
// GESTION DES DEMANDES D'AUTORISATION
// DES APPAREILS
// ==========================================

async function chargerDemandesAppareilsAdmin() {

    const zone = document.getElementById(
        "listeDemandesAppareils"
    );

    if (!zone) return;

    zone.textContent = "Chargement des demandes...";

    const { data, error } = await supabaseClient
        .from("appareils_utilisateurs")
        .select("id, role, device_id, statut, date_demande")
        .eq("statut", "en_attente")
        .order("date_demande", { ascending: false });

    if (error) {
        zone.textContent =
            "Erreur : " + error.message;
        return;
    }

    if (!data || data.length === 0) {
        zone.textContent =
            "Aucune demande en attente.";
        return;
    }

    zone.innerHTML = "";

    data.forEach(function(demande) {

        const bloc = document.createElement("div");

        bloc.style.border = "1px solid #ccc";
        bloc.style.padding = "12px";
        bloc.style.marginBottom = "10px";

        bloc.innerHTML = `
            <p><strong>Utilisateur :</strong> ${demande.role}</p>
            <p><strong>Identifiant appareil :</strong> ${demande.device_id}</p>
            <p><strong>Date :</strong> ${new Date(demande.date_demande).toLocaleString()}</p>
            <button class="btnApprouverAppareil">Approuver</button>
            <button class="btnRefuserAppareil">Refuser</button>
        `;

       bloc.querySelector(".btnApprouverAppareil").addEventListener("click", function() {
    traiterDemandeAppareilAdmin(demande.id, true);
});

       bloc.querySelector(".btnRefuserAppareil").addEventListener("click", function() {
    traiterDemandeAppareilAdmin(demande.id, false);
});

        zone.appendChild(bloc);
    });
}


// ==========================================
// APPROUVER OU REFUSER UNE DEMANDE
// ==========================================

async function traiterDemandeAppareilAdmin(id, approuver) {

    const confirmation = confirm(
        approuver
            ? "Voulez-vous autoriser ce téléphone ?"
            : "Voulez-vous refuser cette demande ?"
    );

    if (!confirmation) return;

    const { error } = await supabaseClient.rpc(
        "traiter_demande_appareil",
        {
            p_demande_id: id,
            p_approuver: approuver
        }
    );

    if (error) {
        alert("Erreur : " + error.message);
        return;
    }

    alert(
        approuver
            ? "Téléphone autorisé avec succès."
            : "Demande refusée."
    );

    chargerDemandesAppareilsAdmin();
}

// ==========================================
// SURVEILLANCE DU STOCKAGE SUPABASE
// ==========================================

async function chargerStockageAdmin() {

    const zone = document.getElementById("tailleDatabase");
    const barre = document.getElementById("barreStockage");
    const pourcentage = document.getElementById("pourcentageStockage");
    const disponible = document.getElementById("stockageDisponible");
    const message = document.getElementById("messageStockage");

    if (!zone || !barre || !pourcentage || !disponible || !message) {
        return;
    }

    zone.textContent = "Chargement...";
    message.textContent = "";

    const { data, error } = await supabaseClient.rpc(
        "obtenir_taille_database_admin"
    );

    if (error) {
        zone.textContent = "Erreur de chargement.";
        message.textContent = error.message;
        return;
    }

    const octets = Number(data);
    const megaOctets = octets / (1024 * 1024);

    // Quota indicatif de 500 MB
    const quota = 500;
    const utilise = (megaOctets / quota) * 100;
    const restant = Math.max(0, quota - megaOctets);

    zone.textContent =
        "Taille utilisée : " + megaOctets.toFixed(2) + " MB";

    pourcentage.textContent =
        utilise.toFixed(2) + " % utilisé (estimation)";

    disponible.textContent =
        "Espace restant estimé : " + restant.toFixed(2) + " MB";

    barre.style.width = Math.min(utilise, 100) + "%";

    if (utilise >= 90) {
        barre.style.background = "red";
    } else if (utilise >= 70) {
        barre.style.background = "orange";
    } else {
        barre.style.background = "green";
    }
}


// Actualiser manuellement
const boutonActualiserStockage =
    document.getElementById("btnActualiserStockage");

if (boutonActualiserStockage) {
    boutonActualiserStockage.addEventListener("click", function() {

        if (!navigator.onLine) {
            alert("Internet ntiriho. Ntibishoboka gusubiramwo amakuru ya stockage.");
            return;
        }

        chargerStockageAdmin();
    });
}
// Actualiser automatiquement chaque minute
if (navigator.onLine) {
    chargerStockageAdmin();
}
setInterval(function() {
    if (navigator.onLine) {
        chargerStockageAdmin();
    }
}, 60000);
window.addEventListener("online", function() {
    chargerStockageAdmin();
});
// ==========================================
// DEMANDES DE RÉINITIALISATION MOT DE PASSE
// ==========================================

const btnChargerDemandesMotsDePasse =
    document.getElementById("btnChargerDemandesMotsDePasse");

if (btnChargerDemandesMotsDePasse) {
    btnChargerDemandesMotsDePasse.addEventListener(
        "click",
        chargerDemandesMotsDePasse
    );
}

async function chargerDemandesMotsDePasse() {

    const zone = document.getElementById(
        "listeDemandesMotsDePasse"
    );

zone.textContent = "Chargement des demandes...";

const { data: sessionData, error: sessionError } =
    await supabaseClient.auth.getSession();

if (sessionError || !sessionData.session) {
    zone.textContent =
        "Erreur : Administrateur ntarinjiye. Ongera winjire.";
    return;
}

const { data, error } = await supabaseClient.functions.invoke(
    "demande-reinitialisation",
    {
        headers: {
            Authorization:
                "Bearer " + sessionData.session.access_token
        },
        body: {
            action: "list"
        }
    }
);
    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    if (!data || !data.demandes) {
        zone.textContent =
            data?.message || "Aucune demande trouvée.";
        return;
    }

    const demandes = data.demandes;

    if (demandes.length === 0) {
        zone.textContent = "Aucune demande pour le moment.";
        return;
    }

    zone.innerHTML = "";

    demandes.forEach(demande => {

        const ligne = document.createElement("div");
        ligne.style.padding = "12px";
        ligne.style.borderBottom = "1px solid #ccc";

        const informations = document.createElement("p");

        informations.textContent =
            demande.nom_complet + " | " +
            demande.role_utilisateur + " | " +
            demande.telephone + " | " +
            demande.statut;

        ligne.appendChild(informations);

        if (demande.statut === "EN_ATTENTE") {

            const boutonAccepter = document.createElement("button");
            boutonAccepter.textContent = "ACCEPTER";
boutonAccepter.addEventListener("click", async function() {

    const { data: sessionData, error: sessionError } =
    await supabaseClient.auth.getSession();

if (sessionError || !sessionData.session) {
    alert("Administrateur ntarinjiye. Ongera winjire.");
    return;
}

const { data, error } = await supabaseClient.functions.invoke(
    "demande-reinitialisation",
    {
        headers: {
            Authorization:
                "Bearer " + sessionData.session.access_token
        },
        body: {
            action: "decide",
            demande_id: demande.id,
            decision: "ACCEPTEE"
        }
    }
);

    if (error || !data) {
        alert("Erreur : " + (error?.message || "Inconnue"));
        return;
    }

    if (data.code) {
        alert(
            "Demande acceptée.\n\nCode temporaire : " +
            data.code +
            "\n\nCommuniquez ce code au demandeur par téléphone."
        );
    } else {
        alert(data.message || "Erreur lors de l'acceptation.");
    }

    chargerDemandesMotsDePasse();
});
            const boutonRefuser = document.createElement("button");
            boutonRefuser.textContent = "REFUSER";
boutonRefuser.addEventListener("click", async function() {

    if (!confirm("Urashaka kwanka iki gisabwa?")) {
        return;
    }
const { data: sessionData, error: sessionError } =
    await supabaseClient.auth.getSession();

if (sessionError || !sessionData.session) {
    zone.textContent =
        "Erreur : Administrateur ntarinjiye. Ongera winjire.";
    return;
}

const { data, error } = await supabaseClient.functions.invoke(
    "demande-reinitialisation",
    {
        headers: {
            Authorization:
                "Bearer " + sessionData.session.access_token
        },
        body: {
    action: "decide",
    demande_id: demande.id,
    decision: "REFUSEE"
}
    }
);
  

    if (error || !data) {
        alert("Erreur : " + (error?.message || "Inconnue"));
        return;
    }

    alert(data.message || "Demande refusée.");

    chargerDemandesMotsDePasse();
});
            ligne.appendChild(boutonAccepter);
            ligne.appendChild(boutonRefuser);
        }

        zone.appendChild(ligne);

    });
}

console.log("FIN TABLEAU ADMIN JS - OK");
// ======================================
// DEMANDES DE CREDIT DES CLIENTS - ADMIN
// ======================================

document.getElementById("btnVoirDemandesCreditsAdmin")
.addEventListener("click", async function() {

    const zone = document.getElementById("listeDemandesCreditsAdmin");
    zone.textContent = "Chargement des demandes...";

    const { data: demandes, error } = await supabaseClient
        .from("demandes_credits")
        .select("*")
        .order("date_demande", { ascending: false });

    if (error) {
        zone.textContent = "Erreur : " + error.message;
        return;
    }

    if (!demandes || demandes.length === 0) {
        zone.textContent = "Aucune demande de crédit.";
        return;
    }

    const { data: clients, error: erreurClients } = await supabaseClient
        .from("clients")
        .select("id, nom_complet, code_client, telephone");

    if (erreurClients) {
        zone.textContent = "Erreur clients : " + erreurClients.message;
        return;
    }

    const tableau = document.createElement("table");
    const entete = tableau.insertRow();

    [
        "Date",
        "Client",
        "Code Client",
        "Téléphone",
        "Montant demandé (BIF)",
        "Durée",
        "Observation",
        "Statut",
        "Motif du refus",
        "Actions"
    ].forEach(function(titre) {
        const cellule = document.createElement("th");
        cellule.textContent = titre;
        entete.appendChild(cellule);
    });

    demandes.forEach(function(demande) {

        const client = (clients || []).find(
            c => c.id === demande.client_id
        );

        const ligne = tableau.insertRow();

        [
            new Date(demande.date_demande).toLocaleDateString("fr-FR"),
            client ? client.nom_complet : "",
            client ? client.code_client : "",
            client ? client.telephone : "",
            Number(demande.montant).toLocaleString("fr-FR"),
            demande.duree + " mois",
            demande.observation || "",
            demande.statut,
            demande.motif_refus || ""
        ].forEach(function(valeur) {
            const cellule = ligne.insertCell();
            cellule.textContent = valeur ?? "";
        });

        const celluleActions = ligne.insertCell();

        if (demande.statut === "EN_ATTENTE") {

            const btnApprouver = document.createElement("button");
            btnApprouver.textContent = "APPROUVER";

            btnApprouver.addEventListener("click", async function() {

                if (!confirm("Confirmez-vous l'approbation de cette demande ?")) {
                    return;
                }

                const { error } = await supabaseClient.rpc(
                    "traiter_demande_credit",
                    {
                        p_demande_id: demande.id,
                        p_decision: "APPROUVEE",
                        p_motif_refus: null
                    }
                );

                if (error) {
                    alert("Erreur : " + error.message);
                    return;
                }

                alert("Demande approuvée avec succès.");
                document.getElementById(
                    "btnVoirDemandesCreditsAdmin"
                ).click();
            });

            const btnRefuser = document.createElement("button");
            btnRefuser.textContent = "REFUSER";

            btnRefuser.addEventListener("click", async function() {

                const motif = prompt("Indiquez le motif du refus :");

                if (motif === null || motif.trim() === "") {
                    alert("Le motif du refus est obligatoire.");
                    return;
                }

                const { error } = await supabaseClient.rpc(
                    "traiter_demande_credit",
                    {
                        p_demande_id: demande.id,
                        p_decision: "REFUSEE",
                        p_motif_refus: motif.trim()
                    }
                );

                if (error) {
                    alert("Erreur : " + error.message);
                    return;
                }

                alert("Demande refusée avec succès.");
                document.getElementById(
                    "btnVoirDemandesCreditsAdmin"
                ).click();
            });

            celluleActions.appendChild(btnApprouver);
            celluleActions.appendChild(btnRefuser);
        }
    });

    zone.replaceChildren(tableau);
});

// FERMER LA LISTE DES DEMANDES

document.getElementById("btnFermerDemandesCreditsAdmin")
.addEventListener("click", function() {
    document.getElementById("listeDemandesCreditsAdmin").innerHTML = "";
});
