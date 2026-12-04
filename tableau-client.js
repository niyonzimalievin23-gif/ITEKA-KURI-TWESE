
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

