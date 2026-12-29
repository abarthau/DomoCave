/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Configuration des assistants IA : Gemini, Claude, Mistral, Copilot ---------- */
(function () {
  if (!$('#aiSave')) return;
  const state = (a, who) => !a.hasKey ? 'Aucune clé.' : a.source === 'app' ? 'Clé enregistrée dans l\'application.' : 'Clé fournie par le serveur (variable d\'environnement) ; en saisir une ici la remplace.';
  /* Blocs repliables (voir cfgfold.js) : un fournisseur sans clé reste replié, un fournisseur utilisé est déplié. */
  const fold = window.cfgFold;
  const boxOf = id => $(id) && $(id).closest('fieldset');
  window.aiLoad = async () => {
    try {
      const j = await api('/api/ai');
      $('#aiProvider').value = j.provider; $('#aiAssistant').value = j.assistant; $('#aiCopilot').value = j.copilotWeb; $('#aiGWeb').value = j.geminiWeb;
      for (const [id, a] of [['G', j.gemini], ['C', j.claude], ['M', j.mistral]]) {
        $('#ai' + id + 'Key').value = ''; $('#ai' + id + 'State').textContent = state(a); $('#ai' + id + 'Clear').hidden = a.source !== 'app';
        $('#ai' + id + 'Model').value = a.model; $('#ai' + id + 'Model').placeholder = a.modelDefault + ' (par défaut)';
      }
      for (const [id, a] of [['#aiGKey', j.gemini], ['#aiCKey', j.claude], ['#aiMKey', j.mistral]]) fold(boxOf(id), !!a.hasKey, false);
      fold(boxOf('#aiCopilot'), !j.effective || j.assistant === 'copilot', false);   // le copier-coller sert surtout quand aucune clé n'est définie
      $('#aiMsg').textContent = j.effective ? `Recherche automatique active : ${aiName(j.effective)}.` : 'Recherche automatique inactive (copier-coller uniquement).';
    } catch (e) { $('#aiMsg').textContent = e.message; }
  };
  const body = () => ({ provider: $('#aiProvider').value, assistant: $('#aiAssistant').value, copilotWeb: $('#aiCopilot').value, geminiWeb: $('#aiGWeb').value, geminiKey: $('#aiGKey').value, claudeKey: $('#aiCKey').value, mistralKey: $('#aiMKey').value, geminiModel: $('#aiGModel').value, claudeModel: $('#aiCModel').value, mistralModel: $('#aiMModel').value });
  const save = async extra => { await api('/api/ai', 'POST', { ...body(), ...extra }); try { caps = await api('/api/capabilities'); } catch {} await window.aiLoad(); };
  $('#aiSave').onclick = async () => { $('#aiMsg').textContent = 'Enregistrement…'; try { await save(); toast('Configuration IA enregistrée'); } catch (e) { $('#aiMsg').textContent = e.message; } };
  for (const [id, name, flag] of [['G', 'gemini', 'clearGeminiKey'], ['C', 'claude', 'clearClaudeKey'], ['M', 'mistral', 'clearMistralKey']]) {
    $('#ai' + id + 'Clear').onclick = async () => { if (confirm('Supprimer la clé enregistrée dans l\'application ?')) try { await save({ [flag]: true }); } catch (e) { $('#aiMsg').textContent = e.message; } };
    $('#ai' + id + 'Test').onclick = async () => {
      const m = $('#ai' + id + 'Msg'); m.style.color = ''; m.textContent = 'Test en cours…';
      try { await save(); const r = await api('/api/ai/test', 'POST', { which: name }); m.textContent = `Connexion réussie (${r.model}, ${r.ms} ms).`; }
      catch (e) { m.textContent = e.message; m.style.color = 'var(--bad,#b3261e)'; }
    };
  }

  /* ---------- Grapeminds (base de vins, facultatif) ---------- */
  if ($('#gmSave')) {
    const gmShow = (t, bad) => { const m = $('#gmMsg'); m.textContent = t; m.style.color = bad ? 'var(--bad,#b3261e)' : ''; };
    window.gmLoad = async () => {
      try {
        const j = await api('/api/grapeminds');
        fold(boxOf('#gmKey'), !!j.hasKey, false);
        $('#gmKey').value = ''; $('#gmLimit').value = j.limit; $('#gmClear').hidden = j.source !== 'app';
        gmShow((j.hasKey ? (j.source === 'app' ? 'Clé enregistrée dans l\'application.' : 'Clé fournie par le serveur (variable d\'environnement).') : 'Aucune clé.') + ` Requêtes ce mois-ci : ${j.used} sur ${j.limit}.`);
      } catch (e) { gmShow(e.message, true); }
    };
    const gmPost = async extra => { await api('/api/grapeminds', 'POST', { key: $('#gmKey').value, limit: $('#gmLimit').value, ...extra }); try { caps = await api('/api/capabilities'); } catch {} await window.gmLoad(); };
    $('#gmSave').onclick = async () => { try { await gmPost(); toast('Configuration Grapeminds enregistrée'); } catch (e) { gmShow(e.message, true); } };
    $('#gmClear').onclick = async () => { if (confirm('Supprimer la clé Grapeminds enregistrée dans l\'application ?')) try { await gmPost({ clearKey: true, key: '' }); } catch (e) { gmShow(e.message, true); } };
    $('#gmTest').onclick = async () => {
      gmShow('Test en cours…');
      try { await gmPost(); const r = await api('/api/grapeminds/test', 'POST', {}); gmShow(`Connexion réussie (${r.ms} ms). Requêtes ce mois-ci : ${r.used} sur ${r.limit}.`); }
      catch (e) { gmShow(e.message, true); }
    };
    window.gmLoad();
  }
})();
