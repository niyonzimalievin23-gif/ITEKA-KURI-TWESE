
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
// IDENTIFIANT UNIQUE DU NAVIGATEUR
// ==========================================

let deviceId = localStorage.getItem("device_id");

if (!deviceId || deviceId.length < 20) {
    deviceId = crypto.randomUUID();
    localStorage.setItem("device_id", deviceId);
}
const loginForm = document.getElementById("loginForm");
const identificationForm = document.getElementById("identificationForm");

loginForm.addEventListener("submit", async function(event) {
    event.preventDefault();

   
const identifiant = document.getElementById("email").value.trim();
const password = document.getElementById("password").value;

// Client akoresha numero ya telephone y'imibare 8
const emailConnexion = /^[0-9]{8}$/.test(identifiant)
    ? `client-${identifiant}@clients.itekakuri-twese.com`
    : identifiant;

const { data, error } = await supabaseClient.auth.signInWithPassword({
    email: emailConnexion,
    password: password
});


    if (error) {
        alert("Erreur de connexion : " + error.message);
        return;
    }
  // ==========================================
// VERIFICATION DE L'APPAREIL
// ==========================================

const { data: appareilData, error: appareilError } =
    await supabaseClient.rpc(
        "verifier_appareil_utilisateur",
        { p_device_id: localStorage.getItem("device_id") }
    );

if (appareilError) {
    alert("Erreur de vérification de l'appareil : " + appareilError.message);
    await supabaseClient.auth.signOut();
    return;
}

if (
    appareilData.statut !== "approuve" &&
    appareilData.statut !== "admin"
) {
    alert("Ce téléphone n'est pas encore autorisé. Demande envoyée à l'Administrateur.");
    await supabaseClient.auth.signOut();
    return;
}  
// ======================================
// REDIRECTION DU CLIENT
// ======================================

if (data.user?.user_metadata?.role === "client") {
    window.location.href = "tableau-client.html";
    return;
}
    loginForm.style.display = "none";
    identificationForm.style.display = "block";
});
identificationForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const code = document.getElementById("codeUtilisateur").value.trim();
    const nom = document.getElementById("nomComplet").value.trim();

    const { data: userData } = await supabaseClient.auth.getUser();
    const user = userData.user;
    if (!user) {
        alert("Veuillez vous reconnecter.");
        return;
    }

    const { data: admin, error: adminError } = await supabaseClient
        .from("administrateurs")
        .select("id, code_admin, nom_complet, actif")
        .eq("auth_user_id", user.id)
        .eq("code_admin", code)
        .eq("nom_complet", nom)
        .eq("actif", true)
        .maybeSingle();

    if (adminError) {
        alert("Erreur : " + adminError.message);
        return;
    }

if (admin) {

    const { error: historiqueError } = await supabaseClient
        .from("historique")
        .insert([{
            admin_id: admin.id,
            agent_id: null,
            module: "Connexion",
            action: "Connexion Admin",
            details: {
                nom: admin.nom_complet
            }
        }]);

    if (historiqueError) {
        alert("Erreur historique : " + historiqueError.message);
        return;
    }

    alert("BIENVENUE ADMIN !\n\n" + admin.nom_complet);
    window.location.href = "tableau-admin.html";
    return;
}

   const { data: agent, error: agentError } = await supabaseClient
    .from("agents")
    .select("id, code_agent, nom_complet, actif")
    .eq("auth_user_id", user.id)
    .maybeSingle();

if (agentError) {
    alert("Erreur Agent : " + JSON.stringify(agentError));
    return;
}


if (!agent) {
    alert("Aucun profil Agent associé à ce compte.");
    return;
}

if (!agent.actif) {
    alert("Votre compte Agent est désactivé.");
    return;
}

if (
    agent.code_agent.trim() === code &&
    agent.nom_complet.trim().toLowerCase() === nom.toLowerCase()
) {

    const { error: historiqueError } = await supabaseClient
        .from("historique")
        .insert([{
            agent_id: agent.id,
            admin_id: null,
            module: "Connexion",
            action: "Connexion Agent",
            details: {
                nom: agent.nom_complet
            }
        }]);

    if (historiqueError) {
        alert("Erreur historique : " + historiqueError.message);
        return;
    }

    alert("BIENVENUE AGENT !\n\n" + agent.nom_complet);
    window.location.href = "tableau-agent.html";
    return;
}

alert("Code ou nom incorrect."); 
});

// ======================================
// QUESTIONS PUBLIQUES - ITEKA KURI TWESE
// ======================================

const btnAfficherQuestions = document.getElementById("btnAfficherQuestions");
const zoneQuestions = document.getElementById("zoneQuestions");
const listeQuestions = document.getElementById("listeQuestions");
const reponseFAQ = document.getElementById("reponseFAQ");
const formQuestionPublique = document.getElementById("formQuestionPublique");

const listeReponsesAdmin =
    document.getElementById("listeReponsesAdmin");
if (btnAfficherQuestions) {
    btnAfficherQuestions.addEventListener("click", async function() {

        zoneQuestions.style.display =
            zoneQuestions.style.display === "none" ? "block" : "none";

        if (zoneQuestions.style.display === "block") {
            listeQuestions.textContent = "Chargement des questions...";

            const { data, error } = await supabaseClient
                .from("questions_frequentes")
                .select("question, reponse")
                .eq("actif", true)
                .order("question");

            if (error) {
                listeQuestions.textContent =
                    "Erreur : " + error.message;
                return;
            }

            listeQuestions.innerHTML = "";

            data.forEach(function(item) {
                const bouton = document.createElement("button");
                bouton.type = "button";
                bouton.textContent = item.question;

                bouton.addEventListener("click", function() {
                    reponseFAQ.textContent = item.reponse;
                });

                listeQuestions.appendChild(bouton);
            });
        }
    });
}

if (formQuestionPublique) {
    formQuestionPublique.addEventListener("submit", async function(event) {
        event.preventDefault();

        const nom = document.getElementById("nomQuestion").value.trim();
        const telephone = document.getElementById("telephoneQuestion").value.trim();
        const province = document.getElementById("provinceQuestion").value.trim();
        const commune = document.getElementById("communeQuestion").value.trim();
        const colline = document.getElementById("collineQuestion").value.trim();
        const question = document.getElementById("texteQuestion").value.trim();

        if (question.length > 20) {
            alert("La question ne doit pas dépasser 20 caractères.");
            return;
        }

        const { error } = await supabaseClient
            .from("demandes_questions")
            .insert([{
                nom_complet: nom,
                telephone: telephone,
                province: province,
                commune: commune,
                colline: colline,
                question: question
            }]);

        if (error) {
            document.getElementById("messageQuestion").textContent =
                "Erreur : " + error.message;
            return;
        }

        document.getElementById("messageQuestion").textContent =
            "Votre question a été envoyée à l'Admin avec succès.";

        formQuestionPublique.reset();
    });
}

 
// ======================================
// AFFICHER LES REPONSES DE L'ADMIN
// ======================================

async function chargerReponsesAdmin() {

    if (!listeReponsesAdmin) return;

    listeReponsesAdmin.textContent =
        "Chargement des réponses...";

    const { data, error } = await supabaseClient
        .from("demandes_questions")
        .select("question, reponse_admin, date_reponse")
        .not("reponse_admin", "is", null)
        .neq("reponse_admin", "")
        .order("date_reponse", { ascending: false });

    if (error) {
        listeReponsesAdmin.textContent =
            "Erreur : " + error.message;
        return;
    }

    listeReponsesAdmin.innerHTML = "";

    if (!data || data.length === 0) {
        listeReponsesAdmin.textContent =
            "Aucune réponse disponible pour le moment.";
        return;
    }

    data.forEach(function(item) {

        const bloc = document.createElement("div");

        const question = document.createElement("p");
        question.textContent = "Question : " + item.question;

        const reponse = document.createElement("p");
        reponse.textContent =
            "Réponse de l'Admin : " + item.reponse_admin;

        bloc.appendChild(question);
        bloc.appendChild(reponse);

        listeReponsesAdmin.appendChild(bloc);

    });
}

// Charger les réponses à l'ouverture de la zone publique

if (btnAfficherQuestions) {
    btnAfficherQuestions.addEventListener(
        "click",
        chargerReponsesAdmin
    );
}

// ==========================================
// MOT DE PASSE OUBLIE - CLIENT NA AGENT
// ==========================================

const btnMotDePasseOublie =
    document.getElementById("btnMotDePasseOublie");

if (btnMotDePasseOublie) {
    btnMotDePasseOublie.addEventListener("click", async function () {

        const role = prompt(
            "Andika CLIENT canke AGENT :"
        );

        if (!role) return;

        const type = role.trim().toLowerCase();

        if (type !== "client" && type !== "agent") {
            alert("Andika CLIENT canke AGENT gusa.");
            return;
        }

        let identifiant = "";

        if (type === "client") {
            identifiant = prompt(
                "Andika inomero yawe ya telefone (imibare 8) :"
            ) || "";

            if (!/^[0-9]{8}$/.test(identifiant)) {
                alert("Inomero ya telefone si yo.");
                return;
            }
        } else {
            identifiant = prompt(
                "Andika email ukoresha mu kwinjira :"
            ) || "";

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifiant)) {
                alert("Email si yo.");
                return;
            }
        }

        btnMotDePasseOublie.disabled = true;

        try {
            const { data, error } =
                await supabaseClient.functions.invoke(
                    "demande-reinitialisation",
                    {
                        body: {
                            action: "request",
                            role_utilisateur: type,
                            identifiant: identifiant.trim()
                        }
                    }
                );

           if (error) {
    console.error("ERREUR RESET :", error);
    alert(
        "Erreur : " +
        (error.message || JSON.stringify(error))
    );
    return;
}

            alert(
                data?.message ||
                "Demande yawe yakiriwe. Rindira Administrateur."
            );

        } catch (e) {
            console.error(e);
            alert("Ikibazo ca connexion. Ongera ugerageze.");

        } finally {
            btnMotDePasseOublie.disabled = false;
        }
    });
}
// ==========================================
// KURUNGIKA DEMANDE RESET CLIENT
// ==========================================

const btnEnvoyerDemandeReset =
    document.getElementById("btnEnvoyerDemandeReset");

if (btnEnvoyerDemandeReset) {
    btnEnvoyerDemandeReset.addEventListener("click", async function () {

        const telephone = document
            .getElementById("telephoneReset")
            .value.trim();

        const identite = document
            .getElementById("identiteReset")
            .value.trim();

        if (!/^[0-9]{8}$/.test(telephone)) {
            alert("Inomero ya telefone si yo.");
            return;
        }

        if (!identite) {
            alert("Andika numéro d'identité.");
            return;
        }

        btnEnvoyerDemandeReset.disabled = true;

        try {
            const { data, error } =
                await supabaseClient.functions.invoke(
                    "demande-reinitialisation",
                    {
                        body: {
                            action: "request",
                            role_utilisateur: "client",
                            identifiant: telephone,
                            numero_identite: identite
                        }
                    }
                );

            if (error) {
    console.error("ERREUR RESET CLIENT:", error);

    let details = error.message;

    try {
        const body = await error.context.json();
        details = body.error || body.message || JSON.stringify(body);
    } catch (e) {
        console.error("Ntivyashobotse gusoma ibisobanuro:", e);
    }

    alert("Ikosa nyaryo: " + details);
    return;
}

            alert(
                data?.message ||
                "Demande yawe yakiriwe. Rindira inyishu ya ADMIN."
            );

        } catch (e) {
            console.error(e);
            alert("Ikibazo ca connexion. Ongera ugerageze.");

        } finally {
            btnEnvoyerDemandeReset.disabled = false;
        }
    });
}
// ==========================================
// MOT DE PASSE OUBLIE - CLIENT NA AGENT
// ==========================================

const btnMotDePasseOublie =
    document.getElementById("btnMotDePasseOublie");

if (btnMotDePasseOublie) {
    btnMotDePasseOublie.addEventListener("click", function () {

        const choix = prompt(
            "Andika CLIENT canke AGENT :"
        );

        if (!choix) return;

        const type = choix.trim().toLowerCase();

        if (type === "client") {
            const formulaire =
                document.getElementById("formulaireResetClient");

            if (formulaire) {
                formulaire.style.display = "block";
            } else {
                alert("Formulaire CLIENT ntiboneka.");
            }

            return;
        }

        if (type === "agent") {
            const email = prompt(
                "Andika email ukoresha mu kwinjira :"
            );

            if (!email) return;

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
                alert("Email si yo.");
                return;
            }

            alert("Uburyo bwo gusubirizwa ijambo ry'ibanga rya AGENT turacabukora.");
            return;
        }

        alert("Andika CLIENT canke AGENT gusa.");
    });
}
