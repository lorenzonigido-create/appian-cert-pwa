/* KP Academy — configurazione: nome dell'app e collegamento a Microsoft 365.
   È l'UNICO file da modificare per collegare l'app al vostro tenant.
   Finché clientId è vuoto, l'app funziona solo in locale (nessun login, nessuna sincronizzazione).
   Dopo ogni modifica: python3 -I tools/build_content.py (crea una nuova versione dell'app). */
window.APPIANPATH_CONFIG = {
  // Nome mostrato nell'app e nell'Admin (titoli, intestazione, notifiche). Le icone installate usano
  // anche il nome scritto in manifest.webmanifest e admin/manifest.webmanifest.
  appName: 'KP Academy',

  // MODALITÀ DEMO: true = login con persone fittizie e Microsoft 365 simulato nel browser, con dati di esempio
  // (anche KP Academy Admin). Serve solo per provare o presentare l'app: con true non si collega al tenant.
  // Sul proprio PC non serve cambiarlo: basta aprire l'app con ?demo nell'indirizzo (vedi avvia-demo.bat).
  demo: false,

  // Entra ID → Registrazioni app → KP Academy → Panoramica
  clientId: '',            // "ID applicazione (client)", es. '11111111-2222-3333-4444-555555555555'
  tenantId: '',            // "ID della directory (tenant)" oppure il dominio, es. 'azienda.onmicrosoft.com'

  // Sito SharePoint condiviso, es. https://azienda.sharepoint.com/sites/KPAcademy
  spHost: '',              // 'azienda.sharepoint.com'
  spSitePath: '',          // '/sites/KPAcademy'

  // Nomi usati dentro il sito (lasciare così se si seguono le istruzioni)
  usersList: 'KPAcademy_Utenti',                  // elenco con colonne Percorso, Nome e Dati
  communityFolder: 'KPAcademy/community',          // in "Documenti": una cartella per percorso, un file per autore
  assignmentsFile: 'KPAcademy/assegnazioni.json',  // gruppi e percorsi assegnati (lo scrive KP Academy Admin)

  // OneDrive di ciascun utente: un file di progressi per percorso
  progressFolder: 'KPAcademy/progressi',

  // Account che possono usare KP Academy Admin (indirizzi di accesso Microsoft 365)
  admins: []
};
