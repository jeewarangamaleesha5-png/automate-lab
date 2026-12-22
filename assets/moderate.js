// Owner-only publication is enforced by GitHub repository write permissions, not by this UI.
'use strict';
(() => {
  const root = 'https://api.github.com/repos/jeewarangamaleesha5-png/automate-lab';
  const byId = id => document.getElementById(id);
  const status = byId('moderate-status');
  const form = byId('moderate-form');
  const marker = '<!-- automate-lab-review:v1 -->';
  let change = null;
  let revision = 0;
  function invalidate() {
    revision++;
    change = null;
    byId('moderate-result').hidden = true;
    status.textContent = '';
  }
  async function get(path) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(root + path, {cache:'no-store',credentials:'omit',signal:controller.signal,headers:{Accept:'application/vnd.github+json'}});
      if (!response.ok) throw Error('GitHub returned ' + response.status + '. Check the issue number or retry later.');
      return await response.json();
    } finally { clearTimeout(timer); }
  }
  async function currentFeed() {
    const file = await get('/contents/community/reviews.json?ref=main');
    let decoded;
    if (file.encoding === 'base64' && typeof file.content === 'string') {
      const bytes = Uint8Array.from(atob(file.content.replace(/\s/g,'')), x => x.charCodeAt(0));
      decoded = new TextDecoder('utf-8', {fatal:true}).decode(bytes);
    } else {
      // GitHub omits inline contents for large files. Read the pinned public blob.
      const blob = await get('/git/blobs/' + file.sha);
      if (blob.encoding !== 'base64') throw Error('Cannot read the approved list.');
      decoded = new TextDecoder('utf-8', {fatal:true}).decode(Uint8Array.from(atob(blob.content.replace(/\s/g,'')), x=>x.charCodeAt(0)));
    }
    const feed = JSON.parse(decoded);
    if (feed.schema !== 1 || !Array.isArray(feed.reviews)) throw Error('The public review list is not in the expected format.');
    return {feed, sha:file.sha};
  }
  function snapshotIssue(issue, number) {
    if (issue.pull_request || issue.number !== number || !issue.user || issue.user.type !== 'User' || !Number.isSafeInteger(issue.user.id)) throw Error('Not a user review.');
    const body = String(issue.body || '').replace(/\r\n?/g,'\n').trim();
    if (!body.startsWith(marker + '\n')) throw Error('This issue is not an Automate Lab website review.');
    const fields = body.slice(marker.length).trim().match(/^Rating:\s*([1-5])\/5\nVersion:\s*(\d+\.\d+\.\d+)\n\s*\nComment:\s*\n([\s\S]+)$/);
    if (!fields) throw Error('Expected Rating: 1/5 through 5/5, Version: x.y.z and a Comment: paragraph.');
    const comment = fields[3].normalize('NFC').trim();
    if (comment.length < 5 || comment.length > 500) throw Error('Comment must be between 5 and 500 characters.');
    if (!/^[A-Za-z0-9-]{1,39}$/.test(issue.user.login)) throw Error('Unexpected GitHub user.');
    return {issue:issue.number,authorId:issue.user.id,author:issue.user.login,stars:Number(fields[1]),version:fields[2],comment,approvedAt:new Date().toISOString()};
  }
  form.addEventListener('input', invalidate);
  form.addEventListener('submit', async event => {
    event.preventDefault(); invalidate();
    const n = Number(byId('submission').value);
    if (!Number.isSafeInteger(n) || n < 1) return;
    const mode = byId('moderate-action').value;
    const seq = revision;
    status.textContent = 'Reading the current publication…';
    try {
      const [source, issue] = await Promise.all([currentFeed(), mode === 'approve' ? get('/issues/' + n) : Promise.resolve(null)]);
      if (seq !== revision) return;
      const record = mode === 'approve' ? snapshotIssue(issue,n) : source.feed.reviews.find(r=>r.issue === n);
      if (!record) throw Error('This issue is not in the published list.');
      const kept = source.feed.reviews.filter(r => mode==='remove' ? r.issue !== n : r.authorId !== record.authorId && r.issue !== n);
      const data = {...source.feed, reviews:mode === 'approve' ? [record,...kept] : kept};
      const output = JSON.stringify(data, null, 2) + '\n';
      change = {n,sourceSha:source.sha,mode,record,output};
      byId('moderate-summary').textContent = `${mode==='approve'?'Publish':'Remove'} @${record.author} · ${record.stars}/5 · v${record.version} · issue #${n}`;
      byId('moderate-comment').textContent = record.comment;
      byId('moderate-output').value = output;
      byId('moderate-result').hidden = false;
      status.textContent = 'Preview only. No public change has been made.';
    } catch (err) {
      if (seq === revision) status.textContent = 'Cannot prepare this change: ' + err.message;
    }
  });
  byId('moderate-copy').addEventListener('click', async () => {
    const prepared = change;
    if (!prepared) return;
    try {
      const [latest, issue] = await Promise.all([currentFeed(), prepared.mode==='approve' ? get('/issues/'+prepared.n) : Promise.resolve(null)]);
      if (change !== prepared) return;
      let stale = latest.sha !== prepared.sourceSha;
      if (issue) {
        const now = snapshotIssue(issue,prepared.n);
        stale ||= ['stars','author','authorId','version','comment'].some(k => now[k] !== prepared.record[k]);
      }
      if (stale) { invalidate(); throw Error('The source or review list changed. Preview again.'); }
      try {
        await navigator.clipboard.writeText(prepared.output);
        status.textContent = 'Copied. Paste the whole list in the GitHub editor, then commit to publish.';
      } catch {
        byId('moderate-output').focus(); byId('moderate-output').select();
        status.textContent = 'Text selected. Copy it, then paste and commit in the GitHub editor.';
      }
    } catch (err) { status.textContent = err.message; }
  });
})();
