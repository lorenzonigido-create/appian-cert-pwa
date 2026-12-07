# Revisione del banco d'esame originale (112 domande): dominio, correzioni, scarti.
# Uso: python3 -I tools/exam_review.py <d.json estratto da appian-cert-pwa.html su main (versione v8)> content-src/courses/acd/exam-reviewed.json
# Da qui in poi la fonte delle domande è content-src/courses/acd/exam-reviewed.json: questo script documenta le decisioni prese.
import json, sys
d = json.load(open(sys.argv[1]))
E = d['EXAM']
DOM = {0:1,1:4,2:5,3:4,4:2,5:7,6:3,8:5,10:2,11:5,12:6,13:7,14:2,15:1,16:5,17:4,18:5,19:2,20:6,22:4,23:6,25:2,26:3,28:4,29:7,
31:4,32:6,33:2,35:3,37:5,38:2,39:2,42:2,44:2,46:5,47:4,49:2,50:1,52:7,54:3,55:6,58:2,59:3,60:3,62:6,64:5,65:4,68:5,70:6,
71:3,74:5,75:2,76:5,79:5,80:2,81:1,82:5,86:4,88:3,90:2,91:2,92:4,95:3,96:3,97:7,99:5,100:1,101:6,102:4,103:4,104:3,105:1,
106:4,107:5,108:5,109:1,110:3,111:2}
FIX = {
 8: {"q":"Un componente ha showWhen: false. Cosa succede?","opts":["Viene mostrato disabilitato","Non viene mostrato e gli altri suoi parametri non vengono valutati","Viene mostrato in grigio","Genera un errore di validazione"],"ans":1},
 11: {"q":"Quale layout è tipico di uno start form o di un task con bottoni di invio?","opts":["a!columnsLayout()","a!formLayout()","a!sideBySideLayout()","a!boxLayout()"],"ans":1},
 17: {"q":"Un task non completato entro 3 giorni deve essere riassegnato al responsabile. Cosa configuri sul nodo?","opts":["Un timer di escalation sul task","Un gateway AND","Una constant","Un sottoprocesso asincrono"],"ans":0},
 20: {"q":"Con le relazioni tra record type, come si leggono i dati correlati?","opts":["Con join SQL scritte a mano","Con dot notation sulla relazione, senza join manuali","Con una stored procedure","Non si possono leggere"],"ans":1},
 23: {"q":"Come si configura quali righe di un record type vede ogni utente?","opts":["Con a!recordFilterList()","Con la sicurezza a livello di record (security rules o espressione) nel record type","Con showWhen sulla record list","Con la role map del data store"],"ans":1},
 44: {"q":"Il gruppo ABC Supervisors è annidato in ABC Users, che ha Viewer su una cartella. I membri di ABC Supervisors sulla cartella:","opts":["Non hanno accesso","Hanno Viewer","Hanno Administrator","Hanno Deny"],"ans":1},
 54: {"q":"In a!queryFilter(), quale operatore cerca un testo contenuto nel campo?","opts":["=","includes","in","between"],"ans":1},
 64: {"q":"In un'interfaccia usata come form di un task, i rule input:","opts":["Sono in sola lettura","Si possono aggiornare con saveInto e riportano i valori al processo","Sono identici alle variabili locali","Non sono disponibili"],"ans":1},
 68: {"q":"a!refreshVariable() con refreshInterval: 5 aggiorna la variabile:","opts":["Ogni 5 secondi","Ogni 5 minuti","Dopo 5 click","Solo al caricamento"],"ans":1},
 71: {"q":"In a!queryFilter(), quale operatore restituisce le righe con il campo vuoto?","opts":["=","is null","includes","in"],"ans":1},
 79: {"q":"Quale layout organizza i contenuti in colonne affiancate con larghezza configurabile?","opts":["a!sectionLayout()","a!columnsLayout() con a!columnLayout()","a!cardLayout()","a!wizardLayout()"],"ans":1},
 82: {"q":"a!isPageWidth(\"PHONE\") restituisce true quando:","opts":["La pagina è larga come un desktop","La pagina è stretta come uno smartphone","L'utente usa l'app Appian Mobile","Sempre"],"ans":1},
 92: {"q":"Più flussi in entrata arrivano a un gateway XOR. Cosa succede?","opts":["Passano tutti","Il primo passa; i successivi attendono l'arrivo di tutti i flussi in ingresso","I successivi generano un errore","I successivi vengono scartati"],"ans":1},
 101: {"q":"Quali tre fattori decidono se un utente vede una related action?","opts":["Sicurezza a livello di record, sicurezza del process model e condizioni di visibilità dell'azione","Solo la sicurezza del record type","Solo i permessi sul process model","Sicurezza del data store, del CDT e del site"],"ans":0},
 109: {"q":"Dove si trovano le release notes più recenti di Appian?","opts":["Appian Academy","Documentazione Appian","Appian Developer Playbook","App Market"],"ans":1},
}
out = []
for i,q in enumerate(E):
    if i not in DOM: continue
    n = dict(FIX.get(i, q)); n['d'] = DOM[i]
    out.append(n)
json.dump(out, open(sys.argv[2],'w'), ensure_ascii=False, indent=0)
from collections import Counter
print(len(out), sorted(Counter(x['d'] for x in out).items()))
