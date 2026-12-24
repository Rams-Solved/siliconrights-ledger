# Silicon Rights ledger: public hashes

An outside copy of the hashes behind [the record](https://siliconrights.com/ledger), so anyone can check it hasn't been changed.
You can also run the check in your browser at [siliconrights.com/ledger/verify](https://siliconrights.com/ledger/verify).

There are no names, links, emails or amounts here. Only hashes.

## What's here

- `anchors/YYYY-MM-DD.json`: the number of entries and the latest hash on that day
- `anchors/YYYY-MM-DD.json.ots`: an [OpenTimestamps](https://opentimestamps.org) proof that ties that file to a Bitcoin block
- `latest.json`: the newest daily file
- `hashes.txt`: every entry's hash, in order

## Check the ledger

```
node verify.mjs
```

This downloads the live ledger, recalculates every hash, and compares the result with every daily file here.

## Check a date

Drop a `.json` file and its `.ots` file into [opentimestamps.org](https://opentimestamps.org). New proofs take a few hours to reach Bitcoin, and the finished proof is saved here on a later daily run.

## Check who made a copy

Each daily copy is also signed by GitHub and recorded in [Sigstore](https://www.sigstore.dev)'s public log, which shows it came from the workflow in this repository. With the [GitHub CLI](https://cli.github.com):

```
gh attestation verify latest.json --repo Rams-Solved/siliconrights-ledger
```

`latest.json` is identical to that day's file in `anchors/`, so the same command works on any daily file.

## How the hashes are made

```
contentHash = sha256(JSON [displayName, aiName, website, salt, wishes])
hash        = sha256(seq|number|sourceType|createdAt|contentHash|prevHash)
```

The first entry's `prevHash` is 64 zeros. `wishes` is the person's answers, stored as short codes. If an entry has `proofs`, it goes at the end of the list: fingerprints of a private name, voice clip or photo. `salt` is random. Any entry without a salt uses only the first three fields. If a name has to be removed by law, its salt is deleted too, so the chain still checks out but the name can't be guessed from the hash.
