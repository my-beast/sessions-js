# Changelog

## Unreleased

The recorder says where it uploads to (`{url}/v1/parts`, in `window[Symbol.for('mybeast.ownAddresses')]`), so
`@mybeast/errors` on the same page - a version newer than 0.2.0 - no longer keeps a chunk every 5 seconds among the
steps before an error. Nothing to set, and nothing changes in what is recorded or sent.

## 0.1.2 - 2026-11-12

A press on a checkbox, a radio or a select is named by its label - never by its value ("on", "yes", an id) or a
select's options - and a press on a label is told once, not again for the click the browser hands on to the label's
control. Each upload carries the browser's clock (`sent`), so Sessions shows a recording's times and its length
right when a device's clock is off.

## 0.1.1 - 2026-11-01

The README: releases are staged on npm for a maintainer to approve, and the local try-out is marked as
My Beast's own.

## 0.1.0 - 2026-11-01

The first release.
