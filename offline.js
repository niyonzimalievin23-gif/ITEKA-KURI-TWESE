
// ==========================================
// ITEKA KURI TWESE - MODE OFFLINE
// ==========================================

const DB_NAME = "ITEKA_KURI_TWESE_OFFLINE";
const DB_VERSION = 2;

function ouvrirBaseOffline() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = function(event) {
            const db = event.target.result;

            if (!db.objectStoreNames.contains("donnees")) {
                db.createObjectStore("donnees", {
                    keyPath: "cle"
                });
            }

            if (!db.objectStoreNames.contains("operations")) {
                db.createObjectStore("operations", {
                    keyPath: "operation_id"
                });
            }
            if (!db.objectStoreNames.contains("operations_clients")) {
    db.createObjectStore("operations_clients", {
        keyPath: "operation_id"
    });
}
        };

        request.onsuccess = function() {
            resolve(request.result);
        };

        request.onerror = function() {
            reject(request.error);
        };
    });
}

// Kubika amakuru yo kuraba Offline
async function sauvegarderDonneesOffline(cle, donnees) {
    const db = await ouvrirBaseOffline();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction("donnees", "readwrite");

        transaction.objectStore("donnees").put({
            cle: cle,
            donnees: donnees,
            date: new Date().toISOString()
        });

        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
    });
}

// Gusoma amakuru yabitswe
async function lireDonneesOffline(cle) {
    const db = await ouvrirBaseOffline();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction("donnees", "readonly");
        const request = transaction.objectStore("donnees").get(cle);

        request.onsuccess = () => {
            resolve(request.result ? request.result.donnees : null);
        };

        request.onerror = () => reject(request.error);
    });
}

// Kubika operation itarashikirizwa kuri Supabase
async function sauvegarderOperationEnAttente(agentId, type, donnees, operationId) {
        if (!operationId) {
        throw new Error("Identifiant de l'opération manquant.");
    }
    if (!agentId || !type || !donnees) {
        throw new Error("Informations manquantes.");
    }

    const db = await ouvrirBaseOffline();

    const operation = {
       operation_id: operationId,
        agent_id: agentId,
        type: type,
        donnees: donnees,
        statut: "EN_ATTENTE",
        date: new Date().toISOString()
    };

    return new Promise((resolve, reject) => {
        const transaction = db.transaction("operations", "readwrite");

       transaction.objectStore("operations").put(operation);

        transaction.oncomplete = () => resolve(operation.operation_id);
        transaction.onerror = () => reject(transaction.error);
    });
}

// Kuraba operations zitarasynchroniserwa
async function lireOperationsEnAttente(agentId) {
    const db = await ouvrirBaseOffline();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction("operations", "readonly");
        const request = transaction.objectStore("operations").getAll();

        request.onsuccess = () => {
            resolve(request.result.filter(
                operation => operation.agent_id === agentId
            ));
        };

        request.onerror = () => reject(request.error);
    });
}

// Gukuraho operation gusa iyo Supabase yamaze kuyemeza
async function supprimerOperationSynchronisee(operationId) {
    const db = await ouvrirBaseOffline();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction("operations", "readwrite");

        transaction.objectStore("operations").delete(operationId);

        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
    });
}
// ==========================================
// KUBIKA TRANSFERT CLIENT OFFLINE
// ==========================================

async function sauvegarderTransfertClientOffline(
    clientId,
    codeDestinataire,
    montant,
    operationId
) {
    if (!clientId || !codeDestinataire || !montant || !operationId) {
        throw new Error("Informations du transfert manquantes.");
    }

    const db = await ouvrirBaseOffline();

    const operation = {
        operation_id: operationId,
        client_id: clientId,
        type: "TRANSFERT",
        donnees: {
            code_destinataire: codeDestinataire,
            montant: montant
        },
        statut: "EN_ATTENTE",
        date: new Date().toISOString()
    };

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(
            "operations_clients",
            "readwrite"
        );

        transaction.objectStore("operations_clients").add(operation);

        transaction.oncomplete = () => resolve(operationId);
        transaction.onerror = () => reject(transaction.error);
    });
}
async function lireTransfertsClientsEnAttente(clientId) {
    const db = await ouvrirBaseOffline();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(
            "operations_clients",
            "readonly"
        );

        const request = transaction
            .objectStore("operations_clients")
            .getAll();

        request.onsuccess = () => {
            resolve(request.result.filter(operation =>
                operation.client_id === clientId &&
                operation.statut === "EN_ATTENTE"
            ));
        };

        request.onerror = () => reject(request.error);
    });
}

async function supprimerTransfertClientSynchronise(operationId) {
    const db = await ouvrirBaseOffline();

    return new Promise((resolve, reject) => {
        const transaction = db.transaction(
            "operations_clients",
            "readwrite"
        );

        transaction.objectStore("operations_clients").delete(operationId);

        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
    });
}
window.ItekaOffline = {
    sauvegarderDonneesOffline,
    lireDonneesOffline,
    sauvegarderOperationEnAttente,
    lireOperationsEnAttente,
    supprimerOperationSynchronisee,
    sauvegarderTransfertClientOffline,
    lireTransfertsClientsEnAttente,
    supprimerTransfertClientSynchronise
};

console.log("ITEKA KURI TWESE : Module Offline prêt.");
