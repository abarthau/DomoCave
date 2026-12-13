/* © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0. */
/* ---------- Configuration des assistants IA : Gemini, Claude, Copilot ---------- */
(function () {
  if (!$('#aiSave')) return;
  const state = (a, who) => !a.hasKey ? 'Aucune clé.' : a.source === 'app' ? 'Clé enregistrée dans l\'application.' : 'Clé fournie par le serveur (variable d\'environnement) ; en saisir une ici la remplace.';
  window.aiLoad = async () => {
    try {
      const j = await api('/api/ai');
      $('#aiProvider').value = j.provider; $('#aiAssistant').value = j.assistant; $('#aiCopilot').value = j.copilotWeb; $('#aiGWeb').value = j.geminiWeb;
      for (const [id, a] of [['G', j.gemini], ['C', j.claude]]) {
        $('#ai' + id + 'Key').value = ''; $('#ai' + id + 'State').textContent = state(a); $('#ai' + id + 'Clear').hidden = a.source !== 'app';
        $('#ai' + id + 'Model').value = a.model; $('#ai' + id + 'Model').placeholder = a.modelDefault + ' (par défaut)';
      }
      $('#aiMsg').textContent = j.effective ? `Recherche automatique active : ${j.effective === 'gemini' ? 'Gemini' : 'Claude'}.` : 'Recherche automatique inactive (copier-coller uniquement).';
    } catch (e) { $('#aiMsg').textContent = e.message; }
  };
  const body = () => ({ provider: $('#aiProvider').value, assistant: $('#aiAssistant').value, copilotWeb: $('#aiCopilot').value, geminiWeb: $('#aiGWeb').value, geminiKey: $('#aiGKey').value, claudeKey: $('#aiCKey').value, geminiModel: $('#aiGModel').value, claudeModel: $('#aiCModel').value });
  const save = async extra => { await api('/api/ai', 'POST', { ...body(), ...extra }); try { caps = await api('/api/capabilities'); } catch {} await window.aiLoad(); };
  $('#aiSave').onclick = async () => { $('#aiMsg').textContent = 'Enregistrement…'; try { await save(); toast('Configuration IA enregistrée'); } catch (e) { $('#aiMsg').textContent = e.message; } };
  for (const [id, name, flag] of [['G', 'gemini', 'clearGeminiKey'], ['C', 'claude', 'clearClaudeKey']]) {
    $('#ai' + id + 'Clear').onclick = async () => { if (confirm('Supprimer la clé enregistrée dans l\'application ?')) try { await save({ [flag]: true }); } catch (e) { $('#aiMsg').textContent = e.message; } };
    $('#ai' + id + 'Test').onclick = async () => {
      const m = $('#ai' + id + 'Msg'); m.style.color = ''; m.textContent = 'Test en cours…';
      try { await save(); const r = await api('/api/ai/test', 'POST', { which: name }); m.textContent = `Connexion réussie (${r.model}, ${r.ms} ms).`; }
      catch (e) { m.textContent = e.message; m.style.color = 'var(--bad,#b3261e)'; }
    };
  }
})();
