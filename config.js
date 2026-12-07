/* AppianPath — configurazione Microsoft 365.
   È l'UNICO file da modificare per collegare l'app al vostro tenant.
   Finché clientId è vuoto, l'app funziona solo in locale (nessun login, nessuna sincronizzazione).
   Dopo ogni modifica: python3 -I tools/build_content.py (crea una nuova versione dell'app). */
window.APPIANPATH_CONFIG = {
  // Entra ID → Registrazioni app → AppianPath → Panoramica
  clientId: '',            // "ID applicazione (client)", es. '11111111-2222-3333-4444-555555555555'
  tenantId: '',            // "ID della directory (tenant)" oppure il dominio, es. 'azienda.onmicrosoft.com'

  // Sito SharePoint condiviso, es. https://azienda.sharepoint.com/sites/AppianPath
  spHost: '',              // 'azienda.sharepoint.com'
  spSitePath: '',          // '/sites/AppianPath'

  // Nomi usati dentro il sito (lasciare così se si seguono le istruzioni)
  usersList: 'AppianPath_Utenti',                 // elenco con colonne Percorso, Nome e Dati
  communityFolder: 'AppianPath/community',         // in "Documenti": una cartella per percorso, un file per autore
  assignmentsFile: 'AppianPath/assegnazioni.json', // gruppi e percorsi assegnati (lo scrive AppianPath Admin)

  // OneDrive di ciascun utente: un file di progressi per percorso
  progressFolder: 'AppianPath/progressi',

  // Account che possono usare AppianPath Admin (indirizzi di accesso Microsoft 365)
  admins: []
};
