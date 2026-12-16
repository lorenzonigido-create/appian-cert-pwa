/* KP Academy — configurazione: nome dell'app e collegamento a Microsoft 365.
   È l'UNICO file da modificare per collegare l'app al vostro tenant.
   Finché clientId è vuoto, l'app funziona solo in locale (nessun login, nessuna sincronizzazione).
   Dopo ogni modifica: python3 -I tools/build_content.py (crea una nuova versione dell'app). */
window.APPIANPATH_CONFIG = {
  // Nome mostrato nell'app (titoli, intestazione, notifiche). L'icona installata usa
  // anche il nome scritto in manifest.webmanifest.
  appName: 'KP Academy',

  // MODALITÀ DEMO: true = login con persone fittizie e Microsoft 365 simulato nel browser, con dati di esempio
  // (anche la sezione Admin). Serve solo per provare o presentare l'app: con true non si collega al tenant.
  // Sul proprio PC non serve cambiarlo: basta aprire l'app con ?demo nell'indirizzo (vedi avvia-demo.bat).
  demo: false,

  // Entra ID → Registrazioni app → KP Academy → Panoramica
  clientId: '',            // "ID applicazione (client)", es. '11111111-2222-3333-4444-555555555555'
  tenantId: '',            // "ID della directory (tenant)" oppure il dominio, es. 'azienda.onmicrosoft.com'

  // Sito SharePoint condiviso, es. https://azienda.sharepoint.com/sites/KPAcademy
  spHost: '',              // 'azienda.sharepoint.com'
  spSitePath: '',          // '/sites/KPAcademy'
  // Accesso a SharePoint: 'Sites.Selected' = solo questo sito (consigliato; l'IT concede l'accesso all'app una volta,
  // vedi la guida). 'Sites.ReadWrite.All' = tutti i siti a cui la persona ha accesso (solo se l'IT non può fare il passo).
  spScope: 'Sites.Selected',

  // Nomi usati dentro il sito (lasciare così se si seguono le istruzioni)
  usersList: 'KPAcademy_Utenti',                  // elenco con colonne Percorso, Nome e Dati
  communityFolder: 'KPAcademy/community',  // in "Documenti": una cartella per percorso, un file per autore (tutti scrivono)
  adminFolder: 'KPAcademy/admin',          // in "Documenti": assegnazioni.json e moderazione-<percorso>.json.
                                           // SOLA LETTURA per chi non è amministratore (vedi la guida)

  // Domande della community: false = arrivano subito ai colleghi (l'admin può nasconderle dopo);
  // true = arrivano solo dopo che un amministratore le ha approvate nella sezione Admin → Community.
  communityApproval: false,

  // OneDrive di ciascun utente: cartella dell'app (App/KP Academy), un file di progressi per percorso
  progressFolder: 'progressi',

  // CHI VEDE LA SEZIONE ADMIN dell'app. Modo consigliato: il ruolo dell'app "Admin" in Entra ID
  // (Registrazioni app → KP Academy → Ruoli app), assegnato alle persone o a un gruppo in
  // Applicazioni aziendali → KP Academy → Utenti e gruppi. Qui sotto il nome (Valore) del ruolo.
  adminRole: 'Admin',
  // In alternativa (per la prova, o finché il ruolo non è pronto): indirizzi di accesso Microsoft 365, es. ['mario.rossi@azienda.it'].
  // ATTENZIONE: questo file è pubblico (chiunque apra il sito lo legge). In produzione usare il ruolo e lasciare vuoto.
  // Decide solo chi VEDE la sezione Admin: i dati restano protetti dai permessi di SharePoint.
  admins: []
};
