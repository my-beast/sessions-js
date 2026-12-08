// The recorder's uploads are its own calls, not the page's, and an SDK that watches the page's calls has to tell
// them apart: @mybeast/errors keeps a page's calls as the steps before an error, and a chunk every 5 seconds would
// soon be all its 30 steps hold.
//
// The SDKs do not import each other, and either may load first, or alone. So one that makes calls by itself says where
// to, on the window, under a key both know, and one that watches the page's calls reads it as each call ends:
//
//     window[Symbol.for('mybeast.ownAddresses')]   an array of strings
//
// - A string is an absolute http(s) address - origin and path, no query - and stands for itself and every path under
//   it: `https://sessions.example.com/v1/parts` is every upload of the recorder's, and nothing else there.
// - An SDK adds its own and never takes another's away. At most 16 are read, so no more are kept.
// - Anything else in the list is skipped: a later version may say more than addresses.
//
// @mybeast/errors' src/own.js reads the list, and says the same in the same words. Nothing here throws: a page whose
// list cannot be written is recorded as before.

const KEY = Symbol.for('mybeast.ownAddresses');
const MAX_SAID = 16;

/**
 * Adds an address this SDK calls by itself - it, and every path under it - to the window's list.
 *
 * @param {Window} win
 * @param {string} address absolute; its query and fragment are left off
 * @returns {boolean} true when the address is in the list
 */
export function sayOwn(win, address) {
    try {
        const url = new URL(address);
        if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
        const own = url.origin + url.pathname.replace(/\/+$/, '');

        // Nothing there yet - or something no SDK could read as a list.
        if (!Array.isArray(win[KEY])) win[KEY] = [];
        const list = win[KEY];
        if (list.includes(own)) return true;
        if (list.length >= MAX_SAID) return false;
        list.push(own);

        return true;
    } catch {
        return false;
    }
}
