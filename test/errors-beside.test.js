// @mybeast/errors beside the recorder, as on a page that uses both: the recorder says where it uploads to (src/own.js)
// and the error reporter leaves those calls out of the steps before an error. The SDKs do not import each other, so
// each one's tests hold only its own half of that contract. Here the two run together - the real recorder, the real
// reporter, one page - which only works where their repositories sit side by side: My Beast's own checkout, where
// errors/js is two folders up. Anywhere else (a clone of this repository alone, CI) the tests are skipped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { init } from '../src/client.js';
import { createRecorder } from '../src/recorder.js';
import { fakeRrweb, fakeWindow, tokenFor } from './fakes.js';
import { clientTokenFixture, root } from './fixtures.js';

const { public_key: key } = clientTokenFixture();
const errorsSdk = join(root, '..', '..', 'errors', 'js', 'src');
const OWN_ADDRESSES = Symbol.for('mybeast.ownAddresses');
const BEATS = 36; // more uploads than the 30 steps a report holds

/** @mybeast/errors' own source, or a word on why these tests do not run here. */
async function errorsBeside() {
    if (!existsSync(join(errorsSdk, 'index.js'))) return { skip: 'errors/js is not two folders up from this SDK.' };
    if (!existsSync(join(errorsSdk, 'own.js'))) return { skip: 'The errors/js beside this SDK is from before the list: it reads none.' };

    return { sdk: await import(pathToFileURL(join(errorsSdk, 'index.js')).href) };
}

async function until(condition) {
    for (let waited = 0; waited < 5000 && !condition(); waited++) await new Promise((resolve) => setTimeout(resolve, 1));
    assert.ok(condition(), 'the uploads did not leave in time');
}

/**
 * A page with both SDKs, `first` loaded first. It makes a call of its own, records for BEATS chunks, makes another call
 * to an address beside the recorder's, and fails. Every request, the recorder's too, goes out through the window's
 * fetch, as on a real page. Returns what the network saw and the `http` steps of the error report.
 */
async function recordedPage(errors, first, { unsaid = false } = {}) {
    const win = fakeWindow();
    win.location.origin = 'https://app.example.com';
    win.Headers = Headers;
    win.Request = Request;
    const network = [];
    win.fetch = async (input) => {
        network.push(String(input instanceof Request ? input.url : input));

        return { status: 204 };
    };
    const reports = [];

    const sdks = {
        errors: () => {
            const reporter = errors.createErrorReporter(errors.init({ url: 'https://errors.example.com', key }), {
                window: win,
                fetch: async (url, request) => reports.push(JSON.parse(request.body)),
            });
            reporter.install();

            return reporter;
        },
        sessions: () => createRecorder(init({ url: 'https://sessions.example.com', key, token: tokenFor() }), {
            window: win,
            record: fakeRrweb().record,
            fetch: (...args) => win.fetch(...args), // the page's fetch of the moment: what globalThis.fetch is in a browser
        }),
    };
    const loaded = {};
    for (const name of first === 'errors' ? ['errors', 'sessions'] : ['sessions', 'errors']) loaded[name] = sdks[name]();
    if (unsaid) win[OWN_ADDRESSES].length = 0; // as a recorder from before the list leaves the page

    loaded.sessions.start();
    win.runTimers();
    await win.fetch('/api/leases', { method: 'POST' });
    for (let beat = 0; beat < BEATS; beat++) {
        loaded.sessions.mark('beat', { n: beat });
        loaded.sessions.flush();
    }
    const uploads = () => network.filter((url) => url.startsWith('https://sessions.example.com/v1/parts/'));
    await until(() => uploads().length === BEATS);
    await win.fetch('https://sessions.example.com/v1/recordings');
    loaded.errors.captureException(new Error('after four minutes of recording'));

    return { uploads: uploads(), steps: reports[0].breadcrumbs.filter((step) => step.category === 'http').map((step) => step.message) };
}

for (const first of ['errors', 'sessions']) {
    test(`with @mybeast/errors on the page, ${first} loaded first: the uploads are no steps before an error, the page's own calls are`, async (t) => {
        const errors = await errorsBeside();
        if (errors.skip) return t.skip(errors.skip);

        const { uploads, steps } = await recordedPage(errors.sdk, first);

        assert.equal(uploads.length, BEATS, "the recorder's uploads went out through the page's fetch, the reporter's wrapper around it");
        assert.deepEqual(steps, ['/api/leases', 'sessions.example.com/v1/recordings'], "the page's calls, the one to Sessions' own origin too");
    });
}

test('what the list is for: without it, the same page has nothing but uploads in its 30 steps', async (t) => {
    const errors = await errorsBeside();
    if (errors.skip) return t.skip(errors.skip);

    const { steps } = await recordedPage(errors.sdk, 'errors', { unsaid: true });

    assert.equal(steps.length, 30);
    assert.equal(steps.filter((step) => step.startsWith('sessions.example.com/v1/parts/')).length, 29, "the page's first call was pushed out");
    assert.equal(steps.at(-1), 'sessions.example.com/v1/recordings');
});
