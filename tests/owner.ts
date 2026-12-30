/**
 * The eyes of whoever runs the server, who may see everything. Only for the local Firebase of the
 * tests: there "Bearer owner" is enough. For looking whether something is really gone.
 */
const DOCS = 'http://127.0.0.1:8080/v1/projects/demo-mio-amore/databases/(default)/documents';
const ask = async (url: string, body?: unknown) => {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer owner' }, ...(body ? { body: JSON.stringify(body) } : {}) });
      return r.status === 404 ? undefined : await r.json();
    } catch (e) {
      // The local server hangs up a line that was quiet for a while, sometimes in the very moment one speaks. Only looking is done here, so asking twice does no harm.
      if (i === 4) throw e;
      await new Promise((ok) => setTimeout(ok, 50 * 2 ** i));
    }
  }
};
/** Many of our pages have a colon in their name, which means something else in an address. */
const at = (path: string) => `${DOCS}/${path.split('/').map(encodeURIComponent).join('/')}`;

/** The names of all pages in one place. */
export async function pages(path: string): Promise<string[]> {
  const out: string[] = [];
  for (let next = ''; ; ) {
    const { documents = [], nextPageToken } = await ask(`${at(path)}?pageSize=300&mask.fieldPaths=by${next && `&pageToken=${encodeURIComponent(next)}`}`);
    out.push(...documents.map((d: { name: string }) => d.name.split('/').pop()!));
    if (!nextPageToken) return out;
    next = nextPageToken;
  }
}

/** A page and everything below it, also below pages that are gone themselves. */
export async function under(path: string): Promise<string[]> {
  const found: string[] = [];
  if ((await ask(at(path)))?.name) found.push(path);
  const { collectionIds = [] } = await ask(`${at(path)}:listCollectionIds`, {});
  for (const c of collectionIds) {
    const { documents = [] } = await ask(`${at(`${path}/${c}`)}?pageSize=300&showMissing=true&mask.fieldPaths=by`);
    for (const d of documents) found.push(...await under(d.name.split('/documents/')[1]));
  }
  return found;
}
/** Pages in any window or list that name somebody. */
export async function naming(collectionId: string, field: string, value: string): Promise<string[]> {
  const rows = await ask(`${DOCS}:runQuery`, { structuredQuery: { from: [{ collectionId, allDescendants: true }], where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } } } });
  return rows.flatMap((r: { document?: { name: string } }) => (r.document ? [r.document.name.split('/documents/')[1]] : []));
}
/** All that is left of a person and of the couple they were in. */
export async function left(uid: string, us?: string) {
  const all = [...await under(`users/${uid}`), ...await under(`members/${uid}`)];
  for (const what of ['comments', 'loves', 'activity']) all.push(...await naming(what, 'by', uid));
  if (!us) return all;
  all.push(...await under(`couples/${us}`), ...await under(`profiles/${us}`), ...await naming('handles', 'couple', us));
  for (const side of ['from', 'to']) all.push(...await naming('follows', side, us));
  return all;
}
