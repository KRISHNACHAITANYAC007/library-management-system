# Third-party dependency licensing

The project-owned code is ISC. The npm dependencies retain their own upstream terms. The inventory below is derived from the pinned lockfile, not a legal warranty. All 108 entries are runtime dependencies (including transitive and nested entries).

## Reproducible notice bundle

Run `npm ci --omit=dev`, then `node scripts/generate-third-party-notices.mjs`. The generator preserves actual upstream license, notice and copyright files from the installed versions, checks lockfile and installed metadata, and fails if it cannot locate primary license text. The generated `THIRD_PARTY_NOTICES.txt` is ignored locally, uploaded as a dependency-audit CI artifact, and copied together with the project LICENSE into the application Docker image. Preserve these files and upstream package notices when redistributing. Apache-2.0 notices and modification obligations, if applicable, remain in force; MIT, ISC and BSD notices must be retained as applicable. MIT-0 has no attribution requirement but its text is included when available.

The generator is a practical file-based audit, not a legal opinion or a guarantee that every embedded third-party obligation is discovered. Node base image, OS, MongoDB image, Playwright/browser tooling and user-supplied content have separate obligations to review before distributing those artifacts. Historic images remain in Git history; no history rewrite authorized.

## Locked npm inventory

| Installed path | Version | License |
| --- | --- | --- |
| `node_modules/@mongodb-js/saslprep` | 1.6.3 | MIT |
| `node_modules/@standard-schema/spec` | 1.1.0 | MIT |
| `node_modules/@types/webidl-conversions` | 7.0.3 | MIT |
| `node_modules/@types/whatwg-url` | 13.0.0 | MIT |
| `node_modules/accepts` | 2.0.0 | MIT |
| `node_modules/bcrypt` | 6.0.0 | MIT |
| `node_modules/body-parser` | 2.4.0 | MIT |
| `node_modules/body-parser/node_modules/content-type` | 2.1.0 | MIT |
| `node_modules/bson` | 7.3.4 | Apache-2.0 |
| `node_modules/buffer-equal-constant-time` | 1.0.1 | BSD-3-Clause |
| `node_modules/bytes` | 3.1.2 | MIT |
| `node_modules/call-bind-apply-helpers` | 1.0.2 | MIT |
| `node_modules/call-bound` | 1.0.4 | MIT |
| `node_modules/content-disposition` | 1.0.1 | MIT |
| `node_modules/content-type` | 1.0.5 | MIT |
| `node_modules/cookie` | 0.7.2 | MIT |
| `node_modules/cookie-parser` | 1.4.7 | MIT |
| `node_modules/cookie-parser/node_modules/cookie-signature` | 1.0.6 | MIT |
| `node_modules/cookie-signature` | 1.2.2 | MIT |
| `node_modules/cors` | 2.8.6 | MIT |
| `node_modules/debug` | 4.4.3 | MIT |
| `node_modules/depd` | 2.0.0 | MIT |
| `node_modules/dotenv` | 17.3.1 | BSD-2-Clause |
| `node_modules/dunder-proto` | 1.0.1 | MIT |
| `node_modules/ecdsa-sig-formatter` | 1.0.11 | Apache-2.0 |
| `node_modules/ee-first` | 1.1.1 | MIT |
| `node_modules/encodeurl` | 2.0.0 | MIT |
| `node_modules/es-define-property` | 1.0.1 | MIT |
| `node_modules/es-errors` | 1.3.0 | MIT |
| `node_modules/es-object-atoms` | 1.1.2 | MIT |
| `node_modules/escape-html` | 1.0.3 | MIT |
| `node_modules/etag` | 1.8.1 | MIT |
| `node_modules/express` | 5.2.1 | MIT |
| `node_modules/finalhandler` | 2.1.1 | MIT |
| `node_modules/forwarded` | 0.2.0 | MIT |
| `node_modules/fresh` | 2.0.0 | MIT |
| `node_modules/function-bind` | 1.1.2 | MIT |
| `node_modules/get-intrinsic` | 1.3.0 | MIT |
| `node_modules/get-proto` | 1.0.1 | MIT |
| `node_modules/gopd` | 1.2.0 | MIT |
| `node_modules/has-symbols` | 1.1.0 | MIT |
| `node_modules/hasown` | 2.0.4 | MIT |
| `node_modules/http-errors` | 2.0.1 | MIT |
| `node_modules/iconv-lite` | 0.7.3 | MIT |
| `node_modules/inherits` | 2.0.4 | ISC |
| `node_modules/ipaddr.js` | 1.9.1 | MIT |
| `node_modules/is-promise` | 4.0.0 | MIT |
| `node_modules/jsonwebtoken` | 9.0.3 | MIT |
| `node_modules/jwa` | 2.0.1 | MIT |
| `node_modules/jws` | 4.0.1 | MIT |
| `node_modules/kareem` | 3.4.1 | Apache-2.0 |
| `node_modules/lodash.includes` | 4.3.0 | MIT |
| `node_modules/lodash.isboolean` | 3.0.3 | MIT |
| `node_modules/lodash.isinteger` | 4.0.4 | MIT |
| `node_modules/lodash.isnumber` | 3.0.3 | MIT |
| `node_modules/lodash.isplainobject` | 4.0.6 | MIT |
| `node_modules/lodash.isstring` | 4.0.1 | MIT |
| `node_modules/lodash.once` | 4.1.1 | MIT |
| `node_modules/math-intrinsics` | 1.1.0 | MIT |
| `node_modules/media-typer` | 1.1.0 | MIT |
| `node_modules/memory-pager` | 1.5.0 | MIT |
| `node_modules/merge-descriptors` | 2.0.0 | MIT |
| `node_modules/mime-db` | 1.54.0 | MIT |
| `node_modules/mime-types` | 3.0.2 | MIT |
| `node_modules/mongodb` | 7.9.1 | Apache-2.0 |
| `node_modules/mongodb-connection-string-url` | 7.0.3 | Apache-2.0 |
| `node_modules/mongoose` | 9.13.2 | MIT |
| `node_modules/mpath` | 0.9.0 | MIT |
| `node_modules/mquery` | 6.0.1 | MIT |
| `node_modules/ms` | 2.1.3 | MIT |
| `node_modules/negotiator` | 1.0.0 | MIT |
| `node_modules/node-addon-api` | 8.6.0 | MIT |
| `node_modules/node-gyp-build` | 4.8.4 | MIT |
| `node_modules/nodemailer` | 10.6.4 | MIT-0 |
| `node_modules/object-assign` | 4.1.1 | MIT |
| `node_modules/object-inspect` | 1.14.0 | MIT |
| `node_modules/on-finished` | 2.4.1 | MIT |
| `node_modules/once` | 1.4.0 | ISC |
| `node_modules/parseurl` | 1.3.3 | MIT |
| `node_modules/path-to-regexp` | 8.4.2 | MIT |
| `node_modules/proxy-addr` | 2.0.8 | MIT |
| `node_modules/punycode` | 2.3.1 | MIT |
| `node_modules/qs` | 6.17.1 | BSD-3-Clause |
| `node_modules/range-parser` | 1.2.1 | MIT |
| `node_modules/raw-body` | 3.0.2 | MIT |
| `node_modules/router` | 2.2.0 | MIT |
| `node_modules/safe-buffer` | 5.2.1 | MIT |
| `node_modules/safer-buffer` | 2.1.2 | MIT |
| `node_modules/semver` | 7.7.4 | ISC |
| `node_modules/send` | 1.2.1 | MIT |
| `node_modules/serve-static` | 2.2.1 | MIT |
| `node_modules/setprototypeof` | 1.2.0 | ISC |
| `node_modules/side-channel` | 1.1.1 | MIT |
| `node_modules/side-channel-list` | 1.0.1 | MIT |
| `node_modules/side-channel-map` | 1.0.1 | MIT |
| `node_modules/side-channel-weakmap` | 1.0.2 | MIT |
| `node_modules/sift` | 17.1.4 | MIT |
| `node_modules/sparse-bitfield` | 3.0.3 | MIT |
| `node_modules/statuses` | 2.0.2 | MIT |
| `node_modules/toidentifier` | 1.0.1 | MIT |
| `node_modules/tr46` | 6.0.0 | MIT |
| `node_modules/type-is` | 2.1.0 | MIT |
| `node_modules/type-is/node_modules/content-type` | 2.1.0 | MIT |
| `node_modules/unpipe` | 1.0.0 | MIT |
| `node_modules/vary` | 1.1.2 | MIT |
| `node_modules/webidl-conversions` | 8.0.1 | BSD-2-Clause |
| `node_modules/whatwg-url` | 15.1.0 | MIT |
| `node_modules/wrappy` | 1.0.2 | ISC |

Run 121 exposed a scanner naming gap for `sift`: upstream uses a prefixed license filename (`MIT-LICENSE.txt` in its published package layout). The generator now recognizes common SPDX-prefixed license filenames without relaxing the requirement for actual license text. Exact installed-version evidence remains subject to fresh CI.

## Verified artifact — 8 December 2026

CI run [122](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/48036913922) succeeded on `ed34c36a9c788bd6d36dc818fa832836debf5e54`, all seven jobs and raw logs reviewed. Run 121's dependency-audit and Docker failures both originated in Sift's unrecognized MIT-LICENSE.txt; corrected without weakening the license requirement. Run 122: 117 reported Node results (113 non-aggregate, four parents), zero failures/skips, 306 automated page/viewport/engine checks with no reported issues, original artwork and compatibility routes passed, six synthetic collections/records/index definitions restored and matched, zero npm audit findings, 500-request catalog p95 180 ms unpaginated and 62 ms paginated at concurrency 25. Docker generated the 108-entry bundle, verified project LICENSE and notices within the image and passed both lifecycle tests. Artifact [16156863043](https://github.com/KRISHNACHAITANYAC007/library-management-system/actions/runs/48036913922/artifacts/16156863043) downloaded and extracted independently; ZIP integrity passed and SHA-256 matched GitHub `ccf81bb0fb24ff259cd2c2f6687ec746c259906e895cf18c35a25b27a8e2760f`. The 189796-byte notice text had 108 distinct package entries with upstream attribution, matching license distribution; Sift MIT-LICENSE.txt present, nested cookie-signature 1.0.6 uses upstream Readme.md license text. Text SHA-256 `0b36cd93d3e3ac6c1c66e38193c0fb8ba5b61d486b45ee6d3b5e2720792d4f3e`. This is a locked npm file-based review, not certification of all legal obligations or production capacity.

The CI artifact is an expiring downloadable build output; regenerate from the locked install when needed. Preserve the actual upstream notices in distributed images. No base-image or external historical asset rights clearance is asserted.
