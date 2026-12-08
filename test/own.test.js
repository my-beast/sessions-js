// src/own.js: the list on the window where an SDK says which addresses it calls by itself. @mybeast/errors reads it
// by the same key and shape, which are a contract between two SDKs that do not import each other - so both are
// written out here, never taken from src/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sayOwn } from '../src/own.js';

const OWN_ADDRESSES = Symbol.for('mybeast.ownAddresses');

test('an address is added as origin and path: no query, no fragment, no trailing slash', () => {
    const win = {};

    assert.equal(sayOwn(win, 'https://services.example.com/sessions/v1/parts'), true);
    assert.equal(sayOwn(win, 'http://localhost:8024/sessions/v1/parts/?key=pk#top'), true);
    assert.equal(sayOwn(win, 'HTTPS://Sessions.Example.com:443///'), true);

    assert.deepEqual(win[OWN_ADDRESSES], ['https://services.example.com/sessions/v1/parts', 'http://localhost:8024/sessions/v1/parts', 'https://sessions.example.com']);
    assert.deepEqual(Object.keys(win), [], 'under a symbol: no name of the page\'s is taken, none shows in its keys');
});

test('the same address is said once, however many recorders say it', () => {
    const win = {};

    for (const address of ['https://sessions.example.com/v1/parts', 'https://sessions.example.com/v1/parts/', 'https://sessions.example.com/v1/parts?x=1']) {
        assert.equal(sayOwn(win, address), true);
    }

    assert.deepEqual(win[OWN_ADDRESSES], ['https://sessions.example.com/v1/parts']);
});

test("another SDK's addresses stay as they are, and so does anything else it left there", () => {
    const list = ['https://other-sdk.example.com/v1', { kind: 'a later version says more' }];
    const win = { [OWN_ADDRESSES]: list };

    assert.equal(sayOwn(win, 'https://sessions.example.com/v1/parts'), true);

    assert.equal(win[OWN_ADDRESSES], list, 'the same list, added to');
    assert.deepEqual(list, ['https://other-sdk.example.com/v1', { kind: 'a later version says more' }, 'https://sessions.example.com/v1/parts']);
});

test('at most 16 are read, so no more are kept', () => {
    const win = {};
    for (let i = 0; i < 16; i++) assert.equal(sayOwn(win, `https://sdk-${i}.example.com/own`), true);

    assert.equal(sayOwn(win, 'https://sessions.example.com/v1/parts'), false);
    assert.equal(sayOwn(win, 'https://sdk-3.example.com/own'), true, 'one that is there is there');
    assert.equal(win[OWN_ADDRESSES].length, 16);
});

test('only an absolute http(s) address is one', () => {
    const win = {};

    for (const none of ['/v1/parts', 'v1/parts', '//sessions.example.com/v1/parts', 'sessions.example.com/v1/parts', 'ftp://sessions.example.com/v1/parts', 'javascript:void(0)', 'data:text/plain,x', 'https://[bad', '', null, undefined, 42, {}]) {
        assert.equal(sayOwn(win, none), false, String(none));
    }

    assert.equal(OWN_ADDRESSES in win, false, 'nothing said: no list made');
});

test('something there that is no list is replaced: no SDK could have read it', () => {
    for (const junk of ['https://sessions.example.com/v1/parts', 42, { length: 0 }, new Set(), null]) {
        const win = { [OWN_ADDRESSES]: junk };

        assert.equal(sayOwn(win, 'https://sessions.example.com/v1/parts'), true);
        assert.deepEqual(win[OWN_ADDRESSES], ['https://sessions.example.com/v1/parts']);
    }
});

test('nothing here throws: a list or a window that cannot be written says false', () => {
    const address = 'https://sessions.example.com/v1/parts';

    assert.equal(sayOwn({ [OWN_ADDRESSES]: Object.freeze([]) }, address), false);
    assert.equal(sayOwn(Object.freeze({}), address), false);
    assert.equal(sayOwn(undefined, address), false);
    assert.equal(sayOwn(new Proxy({}, { get: () => { throw new Error('not yours to read'); } }), address), false);
});
