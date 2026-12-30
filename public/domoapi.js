/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Configuration > Domotique : API de sauvegarde et de mise à jour pour Jeedom / Home Assistant ---------- */
(function () {
  if (!$('#dmBox')) return;
  let tok = '';
  const base = () => (($('#wBase') && $('#wBase').value.trim()) || location.origin).replace(/\/+$/, '');
  const say = (t, bad) => { const m = $('#dmMsg'); m.textContent = t || ''; m.style.color = bad ? 'var(--st-bad,#b3261e)' : ''; };
  function codes() {
    const b = base(), T = tok || 'VOTRE_JETON', ev = $('#dmHEvent').value.trim() || 'domocave_backup';
    $('#dmHaYaml').value =
`# Si vous avez déjà un bloc « rest: », ajoutez seulement l'élément « - resource: … » dessous.
rest:
  - resource: ${b}/api/domo/status
    scan_interval: 600
    headers:
      Authorization: Bearer ${T}
    sensor:
      - name: "DomoCave dernière sauvegarde"
        value_template: "{{ value_json.backup.last }}"
        device_class: timestamp
      - name: "DomoCave version"
        value_template: "{{ value_json.version }}"
    binary_sensor:
      - name: "DomoCave mise à jour disponible"
        value_template: "{{ value_json.update.available }}"
        device_class: update

  - resource: ${b}/api/domo/stats
    scan_interval: 1800
    headers:
      Authorization: Bearer ${T}
    sensor:
      - name: "Cave bouteilles"
        value_template: "{{ value_json.total }}"
        unit_of_measurement: "bouteilles"
        json_attributes: [colors, maturity, regions, countries, vintage, racks]
      - name: "Cave à boire"
        value_template: "{{ value_json.toDrink }}"
      - name: "Cave à boire vite"
        value_template: "{{ value_json.urgent }}"
      - name: "Cave remplissage"
        value_template: "{{ value_json.fillPct }}"
        unit_of_measurement: "%"
      - name: "Cave non affectées"
        value_template: "{{ value_json.unplaced }}"
      - name: "Cave bues sur 30 jours"
        value_template: "{{ value_json.drunk30 }}"

rest_command:
  domocave_sauvegarde:
    url: ${b}/api/domo/backup
    method: POST
    headers:
      Authorization: Bearer ${T}
    timeout: 120

# Exemple d'automatisation : prévenir à la fin d'une sauvegarde
# trigger: { platform: event, event_type: ${ev} }
# message : {{ 'réussie' if trigger.event.data.ok else 'en échec' }}
`;
    $('#dmJeeTxt').value =
`Déclencher une sauvegarde (scénario Jeedom, action « Requête HTTP », méthode POST) :
${b}/api/domo/backup?t=${T}

Même chose, en attendant la fin et en recevant le résultat :
${b}/api/domo/backup?wait=1&t=${T}

Lire l'état (JSON : backup.last, backup.running, update.available…) :
${b}/api/domo/status?t=${T}

Lire les statistiques de la cave (JSON : total, colors, toDrink, urgent, maturity, unplaced, fillPct, regions…) :
${b}/api/domo/stats?t=${T}
`;
  }
  async function load() {
    try {
      const j = await api('/api/domo-cfg');
      tok = j.token || ''; $('#dmTok').textContent = tok || 'aucun'; $('#dmTokDel').hidden = !tok; $('#dmTokNew').textContent = tok ? 'Régénérer' : 'Générer';
      $('#dmNotify').checked = !!j.notify; $('#dmStatsValue').checked = !!j.statsValue; $('#dmHEvent').value = j.haEvent || 'domocave_backup';
      $('#dmJLast').value = j.jeeLastId || ''; $('#dmJDone').value = j.jeeDoneId || ''; $('#dmJUpd').value = j.jeeUpdateId || '';
      cfgFoldBy('#dmTok', !!tok); codes(); say('');
    } catch (e) { say(e.message, true); }
  }
  const body = () => ({ notify: $('#dmNotify').checked, statsValue: $('#dmStatsValue').checked, haEvent: $('#dmHEvent').value.trim() || 'domocave_backup', jeeLastId: $('#dmJLast').value, jeeDoneId: $('#dmJDone').value, jeeUpdateId: $('#dmJUpd').value });
  $('#dmSave').onclick = async () => { try { await api('/api/domo-cfg', 'POST', body()); await load(); say('Enregistré.'); } catch (e) { say(e.message, true); } };
  $('#dmTokNew').onclick = async () => {
    if (tok && !confirm('Générer un nouveau jeton ? L\'ancien cessera de fonctionner : il faudra mettre à jour Jeedom ou Home Assistant.')) return;
    try { await api('/api/domo-cfg', 'POST', { token: 'new' }); await load(); say('Jeton généré : copiez l\'exemple ci-dessous dans votre domotique.'); } catch (e) { say(e.message, true); }
  };
  $('#dmTokDel').onclick = async () => { try { await api('/api/domo-cfg', 'POST', { token: '' }); await load(); say('Jeton retiré : l\'API est fermée.'); } catch (e) { say(e.message, true); } };
  $('#dmTest').onclick = async () => {
    try { await api('/api/domo-cfg', 'POST', body()); const r = await api('/api/domo-cfg/test', 'POST', {}); say(r.none ? 'Rien à envoyer : renseignez au moins un identifiant (Jeedom) ou enregistrez la connexion.' : r.ok ? 'Notification de test envoyée.' : 'Échec : ' + r.results.filter(x => !x.ok).map(x => x.target + ' : ' + x.error).join(' · '), !r.ok && !r.none); }
    catch (e) { say(e.message, true); }
  };
  for (const [b, t] of [['#dmHaCopy', '#dmHaYaml'], ['#dmJeeCopy', '#dmJeeTxt']]) $(b).onclick = async () => { try { await navigator.clipboard.writeText($(t).value); toast('Copié'); } catch { $(t).select(); toast('Sélectionné : copiez avec Ctrl+C'); } };
  $('#dmHEvent').addEventListener('input', codes); $('#wBase') && $('#wBase').addEventListener('input', codes);
  window.domoApiLoad = load;
})();
