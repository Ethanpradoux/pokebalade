const statusLine = document.getElementById('status');

document.getElementById('export').addEventListener('click', async () => {
  const data = await chrome.runtime.sendMessage({ type: 'export' });
  if (!data) {
    statusLine.textContent = 'L\'export a échoué.';
    return;
  }
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `pokebalade-${data.date.slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  statusLine.textContent = `Sauvegarde téléchargée : ${a.download}`;
});

document.getElementById('file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let data = null;
  try {
    if (file.size < 5e6) data = JSON.parse(await file.text());
  } catch (err) { /* fichier illisible */ }
  if (!data || data.app !== 'pokebalade') {
    statusLine.textContent = 'Ce fichier n\'est pas une sauvegarde PokéBalade.';
    return;
  }
  if (!confirm('Remplacer ta progression actuelle par celle de ce fichier ?')) return;
  const res = await chrome.runtime.sendMessage({ type: 'import', data });
  statusLine.textContent = res && res.ok
    ? `Sauvegarde restaurée : ${res.species} espèces, ${res.total} captures. Recharge tes onglets.`
    : 'L\'import a échoué : fichier incomplet ou abîmé.';
});
