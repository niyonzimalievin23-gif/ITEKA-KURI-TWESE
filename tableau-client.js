
const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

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
            .select("id, code_client, nom_complet, telephone")
            .eq("auth_user_id", user.id)
            .maybeSingle();

    if (clientError || !client) {
        alert("Profil Client introuvable.");
        return;
    }

    document.getElementById("messageClient").textContent =
        "Bienvenue " + client.nom_complet +
        " | Code Client : " + client.code_client +
        " | Téléphone : " + client.telephone;
    await chargerEpargnes(client.id);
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

