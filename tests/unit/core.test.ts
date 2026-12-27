import assert from 'node:assert/strict';
import { scryptSync } from 'node:crypto';
import { test } from 'node:test';

import { type Aes, cleanCode, coupleKey, keyId, newCode, newKeyPair, passwordKeys, prettyCode, privFromRecovery, recoveryCode, safetySigns, seal, sealJson, selfKey, toHex, unseal, unsealJson, WrongKey } from '@/data/crypto';
import { MemoryDb, newId, Store } from '@/data/store';
import type { AnyDoc } from '@/data/types';

import { nodeAes } from '../helpers';

test('both people arrive at the same key, and nobody else does', () => {
  const [a, b, c] = [newKeyPair(nodeAes), newKeyPair(nodeAes), newKeyPair(nodeAes)];
  const k = coupleKey(a.priv, b.pub, 'x');
  assert.deepEqual(k, coupleKey(b.priv, a.pub, 'x'));
  assert.notDeepEqual(k, coupleKey(c.priv, b.pub, 'x'));
  assert.notDeepEqual(k, coupleKey(a.priv, b.pub, 'another couple'));
  assert.deepEqual(safetySigns(k, 24), safetySigns(k, 24));
  assert.notDeepEqual(selfKey(a.priv, 'a'), selfKey(b.priv, 'b'));
});

test('boxes open only with the right key, in the right place, untouched', async () => {
  const [k, other] = [nodeAes.random(32), nodeAes.random(32)];
  const box = await sealJson(nodeAes, k, { hi: 'মিস করছি 🩷' }, 'doc1');
  assert.deepEqual(await unsealJson(nodeAes, [other, k], box, 'doc1'), { hi: 'মিস করছি 🩷' });
  await assert.rejects(unseal(nodeAes, [other], box, 'doc1'), (e) => e instanceof WrongKey && e.needs === keyId(k));
  await assert.rejects(unseal(nodeAes, [k], box, 'doc2'), 'moved to another document');
  box[box.length - 1] ^= 1;
  await assert.rejects(unseal(nodeAes, [k], box, 'doc1'), 'tampered with');
  const same = await seal(nodeAes, k, new Uint8Array(3), 'x');
  assert.notDeepEqual(same, await seal(nodeAes, k, new Uint8Array(3), 'x'), 'never the same twice');
});

test('the server is never told the password or the vault key', async () => {
  const a = await passwordKeys('Me@Example.com ', 'gelato');
  assert.deepEqual(a, await passwordKeys('me@example.com', 'gelato'));
  assert.notEqual(a.login, toHex(a.vault).slice(0, 48));
  assert.notEqual(a.login, (await passwordKeys('me@example.com', 'Gelato')).login);
  assert.notEqual(a.login, (await passwordKeys('you@example.com', 'gelato')).login);
});

test('the phone may work out the key itself: same keys, and JavaScript steps in when it cannot', async () => {
  const slow = await passwordKeys('me@example.com', 'gelato');
  let asked = 0;
  const machine: Aes['scrypt'] = async (word, salt, N, r, p, length) => {
    asked++;
    return new Uint8Array(scryptSync(word, salt, length, { N, r, p, maxmem: 2 ** 28 }));
  };
  assert.deepEqual(await passwordKeys('me@example.com', 'gelato', undefined, machine), slow);
  assert.equal(asked, 1);
  assert.deepEqual(await passwordKeys('me@example.com', 'gelato', undefined, async () => { throw new Error('no memory'); }), slow);
  assert.deepEqual(await passwordKeys('me@example.com', 'gelato', undefined, async () => new Uint8Array(3)), slow);
});

test('recovery code: survives messy typing, notices mistakes', () => {
  for (let i = 0; i < 200; i++) {
    const { priv } = newKeyPair(nodeAes);
    const code = recoveryCode(priv);
    assert.match(code, /^([0-9A-Z]{4} ){13}[0-9A-Z]{4}$/);
    assert.deepEqual(privFromRecovery(code.toLowerCase().replace(/ /g, '-').replace(/0/g, 'o').replace(/1/g, 'l')), priv);
    const at = (i * 5) % 70;
    const wrong = code.slice(0, at) + (code[at] === ' ' ? ' ' : code[at] === 'Z' ? 'Y' : 'Z') + code.slice(at + 1);
    if (wrong !== code) assert.equal(privFromRecovery(wrong), undefined);
  }
  assert.equal(privFromRecovery('hello'), undefined);
});

test('pairing codes', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 3000; i++) {
    const c = newCode(nodeAes);
    assert.match(c, /^[2-9A-HJKMNP-TV-Z]{8}$/);
    seen.add(c);
  }
  assert.equal(seen.size, 3000);
  assert.equal(cleanCode(' k7qm-4xtr '), 'K7QM4XTR');
  assert.equal(cleanCode('mioamore://join?code=K7QM-4XTR'), 'K7QM4XTR');
  assert.equal(prettyCode('K7QM4XTR'), 'K7QM-4XTR');
});

const doc = (id: string, up: number, by = 'them', text = 't'): AnyDoc => ({ id, k: 'msg', by, at: 1, up, d: { t: 'text', text } });

test('store: newest wins, deletions stick, ties agree on both phones', async () => {
  const s = new Store(new MemoryDb());
  await s.open('a', 'me');
  s.applyRemote([doc('1', 5, 'them', 'new')]);
  s.applyRemote([doc('1', 4, 'them', 'old')]);
  assert.equal(s.get<'msg'>('1')!.d.text, 'new');
  s.drop('1');
  assert.equal(s.get('1'), undefined);
  s.applyRemote([doc('1', 5, 'them', 'zombie')]);
  assert.equal(s.get('1'), undefined);

  const [x, y] = [new Store(new MemoryDb()), new Store(new MemoryDb())];
  await x.open('x', 'a');
  await y.open('y', 'b');
  x.applyRemote([doc('t', 9, 'a', 'A')]); x.applyRemote([doc('t', 9, 'b', 'B')]);
  y.applyRemote([doc('t', 9, 'b', 'B')]); y.applyRemote([doc('t', 9, 'a', 'A')]);
  assert.equal(x.get<'msg'>('t')!.d.text, y.get<'msg'>('t')!.d.text);
});

test('store: a change made while sending is sent again', async () => {
  const s = new Store(new MemoryDb());
  await s.open('a', 'me');
  const m = s.put('msg', { t: 'text', text: 'one' });
  const sent = s.dirtyDocs(() => true)[0];
  s.edit<'msg'>(m.id, { text: 'two' });
  s.markClean(sent.id, sent.up);
  assert.equal(s.dirtyDocs(() => true).length, 1);
});

test('store: everything is still there after closing the app', async () => {
  const db = new MemoryDb();
  const s = new Store(db);
  await s.open('a', 'me');
  for (let i = 0; i < 500; i++) s.put('msg', { t: 'text', text: `${i}` });
  s.drop(s.list('msg')[0].id);
  await s.settle();
  const again = new Store(db);
  await again.open('a', 'me');
  assert.equal(again.list('msg').length, 499);
  assert.equal(again.dirtyDocs(() => true).length, 500, 'unsent changes are remembered too');
  await again.open('b', 'me');
  assert.equal(again.list('msg').length, 0, 'accounts never mix');
});

test('store: what is purged is gone for good, without a marker, also after closing the app', async () => {
  const db = new MemoryDb();
  const s = new Store(db);
  await s.open('a', 'me');
  const mine = s.put('msg', { t: 'text', text: 'ours' });
  s.applyRemote([doc('t', 5, 'them'), doc('old', 4, 'them')]);
  s.drop('old');
  s.put('nick', { name: 'soup' }, { id: 'nick:me', me: true });
  assert.ok(s.latest((d) => d.by === 'them') >= mine.up, 'a deleted page still says that somebody was here');
  assert.deepEqual(s.purge((d) => !d.me).map((d) => d.id).sort(), [mine.id, 'old', 't'].sort());
  assert.equal(s.latest((d) => d.by === 'them'), 0);
  assert.deepEqual(s.list('msg'), []);
  assert.deepEqual(s.dirtyDocs(() => true).map((d) => d.k), ['nick'], 'and nothing of it is ever sent');
  await s.settle();
  assert.deepEqual((await db.load()).map((r) => r.id), ['nick:me']);
  // Whoever writes under the same name again begins anew.
  s.put('msg', { t: 'text', text: 'new' }, { id: 't' });
  await s.settle();
  assert.equal((await db.load()).length, 2);
});

test('store: says which messages still wait to be sent, and only when that changes', async () => {
  const s = new Store(new MemoryDb());
  await s.open('a', 'me');
  const none = s.waiting('msg');
  const [a, b] = [s.put('msg', { t: 'text', text: 'a' }), s.put('msg', { t: 'text', text: 'b' })];
  assert.equal(none.size, 0);
  const both = s.waiting('msg');
  assert.deepEqual([...both], [a.id, b.id]);
  const list = s.list('msg');
  let told = 0;
  s.subscribe('msg', () => told++);
  s.put('mood', { m: 'cozy' });
  assert.equal(s.waiting('msg'), both, 'a mood has nothing to do with it');
  s.markClean(a.id, a.up);
  assert.equal(told, 1);
  assert.deepEqual([...s.waiting('msg')], [b.id]);
  assert.equal(s.list('msg'), list, 'the messages themselves are the same as before');
});

test('store: lists keep their identity until something changes', async () => {
  const s = new Store(new MemoryDb());
  await s.open('a', 'me');
  s.put('msg', { t: 'text', text: 'a' });
  const l = s.list('msg');
  s.put('mood', { m: 'happy' });
  assert.equal(s.list('msg'), l);
  s.put('msg', { t: 'text', text: 'b' });
  assert.notEqual(s.list('msg'), l);
});

test('ids sort by time and do not repeat', () => {
  const ids = Array.from({ length: 5000 }, () => newId());
  assert.equal(new Set(ids).size, 5000);
  assert.ok(newId(1000) < newId(2000) && newId(Date.now()) < newId(Date.now() + 1e11));
});

test('bytes become text in portions, however many there are', async () => {
  const { fromCharCode } = String;
  await import('@/data/bigstrings');
  const codes = Array.from({ length: 300_000 }, (_, i) => (i * 7) % 256);
  const text = String.fromCharCode.apply(null, codes);
  assert.equal(text.length, codes.length);
  assert.ok(codes.every((c, i) => text.charCodeAt(i) === c));
  assert.equal(String.fromCharCode.apply(null, [109, 105, 111]), 'mio');
  assert.equal(String.fromCharCode(97, 98), 'ab');
  Reflect.deleteProperty(fromCharCode, 'apply');
});
