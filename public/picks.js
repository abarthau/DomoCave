/* Sélection invités : vins marqués depuis la Carte Invité, et fin de soirée vin par vin */
(() => {
  const btn = $('#pickBtn'), dlg = $('#pickDlg'), body = $('#pickBody'), num = $('#pickN');
  let picks = [], enabled = false, mode = 'list';
  const wlabel = p => p.name + (p.vintage ? ' ' + p.vintage : '');
  async function poll() {
    try {
      const [c, r] = await Promise.all([api('/api/menu-config'), api('/api/picks')]);
      enabled = !!(c && c.opts && c.opts.guestpick); picks = r.picks || [];
    } catch { return; }
    btn.hidden = !enabled && !picks.length; num.textContent = picks.length ? '(' + picks.length + ')' : '';
    if (dlg.open && mode === 'list') draw();
  }
  function draw() {
    mode = 'list';
    if (!picks.length) { body.innerHTML = '<p class="muted">Aucune sélection pour le moment. Vos invités peuvent toucher « Sélectionner ce vin » dans la fiche d\'un vin de la Carte Invité.</p><p><button type="button" data-x="close">Fermer</button></p>'; return; }
    body.innerHTML = '<ul class="pickL">' + picks.map(p => {
      const n = p.bottles.length, placed = p.bottles.filter(b => b.placed).length, who = p.guests.filter(Boolean);
      return `<li data-k="${esc(p.k)}"><div><b>${esc(wlabel(p))}</b>${p.producer ? ' <span class="muted">' + esc(p.producer) + '</span>' : ''}<br><span class="muted">${p.guests.length} invité${p.guests.length > 1 ? 's' : ''}${who.length ? ' : ' + esc(who.map(w => w + ((p.linked || []).includes(w) ? ' 🎁 (lié à ses notes)' : '')).join(', ')) : ''} · ${n ? n + ' bouteille' + (n > 1 ? 's' : '') + ' en cave' : 'plus en cave'}</span></div><div class="pickA">${placed ? '<button type="button" data-x="racks">Afficher dans les casiers</button>' : ''}${n ? '<button type="button" data-x="table">Afficher dans le tableau</button>' : ''}<button type="button" data-x="rm">Retirer de la sélection</button></div></li>`;
    }).join('') + '</ul><p><button type="button" class="primary" data-x="end">Tout effacer…</button> <button type="button" data-x="close">Fermer</button></p>';
  }
  function drawEnd() {
    mode = 'end';
    body.innerHTML = '<p>Fin de soirée : pour chaque vin, choisissez ce qu\'il devient. Par défaut, rien ne change en cave.</p><ul class="pickL">' + picks.map((p, i) => {
      const n = p.bottles.length;
      return `<li data-i="${i}"><div><b>${esc(wlabel(p))}</b><br><span class="muted">${n ? n + ' bouteille' + (n > 1 ? 's' : '') + ' en cave' : 'plus en cave'}</span></div><div class="pickA"><label><input type="radio" name="e${i}" value="keep" checked> Remettre en cave</label>${n ? `<label><input type="radio" name="e${i}" value="drunk"> Bue${n > 1 ? '(s)' : ''}</label>` : ''}${n > 1 ? `<select aria-label="Nombre de bouteilles bues" hidden>${p.bottles.map((_, j) => `<option value="${j + 1}">${j + 1}</option>`).join('')}</select>` : ''}</div></li>`;
    }).join('') + '</ul><p><button type="button" class="primary" data-x="go">Valider et effacer</button> <button type="button" data-x="back">Retour</button> <span class="muted" id="pickMsg" role="status"></span></p>';
  }
  body.addEventListener('change', e => {
    const li = e.target.closest('li[data-i]'); if (!li || e.target.type !== 'radio') return;
    const s = li.querySelector('select'); if (s) s.hidden = e.target.value !== 'drunk';
  });
  body.addEventListener('click', async e => {
    const x = e.target.closest('[data-x]'); if (!x) return; const a = x.dataset.x, li = x.closest('li'), p = li && li.dataset.k ? picks.find(q => q.k === li.dataset.k) : null;
    if (a === 'close') dlg.close();
    else if (a === 'back') draw();
    else if (a === 'end') drawEnd();
    else if (a === 'racks' && p) { hl.clear(); p.bottles.forEach(b => hl.add(b.id)); dlg.close(); setView('racks'); toast('Bouteilles en surbrillance : ' + wlabel(p)); }
    else if (a === 'table' && p) { dlg.close(); openInTable(p.bottles.map(b => b.id), 'sélection invités : ' + wlabel(p)); }
    else if (a === 'rm' && p) { try { await api('/api/picks/remove', 'POST', { k: p.k }); picks = picks.filter(q => q.k !== p.k); poll(); draw(); } catch (er) { toast('Échec : ' + (er.message || er)); } }
    else if (a === 'go') {
      const drink = []; body.querySelectorAll('li[data-i]').forEach(l => {
        const p2 = picks[+l.dataset.i], r = l.querySelector('input[value=drunk]'); if (!r || !r.checked) return;
        const s = l.querySelector('select'), n = s ? +s.value : 1;
        // d'abord les bouteilles placées en dernier : on garde les mieux rangées ? non, simple ordre de la liste
        p2.bottles.slice(0, n).forEach(b => drink.push(b.id));
      });
      x.disabled = true; $('#pickMsg').textContent = 'Enregistrement…';
      try { const r = await api('/api/picks/finish', 'POST', { drink }); await load(); render(); dlg.close(); picks = []; poll(); toast(r.drunk ? r.drunk + ' bouteille' + (r.drunk > 1 ? 's passées' : ' passée') + ' en « bues », sélection effacée' : 'Sélection effacée, rien n\'a changé en cave'); }
      catch (er) { x.disabled = false; $('#pickMsg').textContent = 'Échec : ' + (er.message || er); }
    }
  });
  btn.addEventListener('click', async () => { await poll(); draw(); dlg.showModal(); });
  poll(); setInterval(poll, 30000);
})();
