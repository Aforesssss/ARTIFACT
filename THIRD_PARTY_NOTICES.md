# Third-party notices

ARTIFACT code is licensed under MIT; the license does not replace any upstream license, notice or attribution. The inventory below describes the source lockfile, including development and optional platform packages. It is not a claim that every row is shipped in the Windows ZIP.

## Runtime and assets

- Electron (MIT) embeds Chromium and other components under separate notices. Keep the unmodified runtime LICENSE and LICENSES.chromium.html with the Windows build.
- Preserve original licenses accompanying native binaries, JavaScript bundles and production dependencies. Bundled UI license texts: [UI dependencies](public/licenses/ui-dependencies.txt); [phone client](public/licenses/phone-dependencies.txt).
- Orbit, Arc and Phase are original procedural geometric studies dedicated under CC0 1.0 Universal. The field and mark PNGs have the same dedication. See [asset notice](public/assets/NOTICE.txt).
- No AI model weights are distributed. If the user enables installation of optional local inference, [CLIP](https://huggingface.co/Xenova/clip-vit-base-patch32) and [WD](https://huggingface.co/SmilingWolf/wd-vit-tagger-v3) are obtained separately and remain subject to the applicable model notices and upstream license terms. The presence of inference code does not license weights.

## Locked npm packages

Version and license declarations come from package-lock.json. Some package licenses refer to more than one component. The upstream package at the pinned version is linked for its authoritative text.

| Package | Version | Declared license | Dependency type |
|---|---|---|---|
| [@babel/code-frame](https://www.npmjs.com/package/@babel/code-frame/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/compat-data](https://www.npmjs.com/package/@babel/compat-data/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/core](https://www.npmjs.com/package/@babel/core/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/generator](https://www.npmjs.com/package/@babel/generator/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/helper-compilation-targets](https://www.npmjs.com/package/@babel/helper-compilation-targets/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/helper-globals](https://www.npmjs.com/package/@babel/helper-globals/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/helper-module-imports](https://www.npmjs.com/package/@babel/helper-module-imports/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/helper-module-transforms](https://www.npmjs.com/package/@babel/helper-module-transforms/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/helper-plugin-utils](https://www.npmjs.com/package/@babel/helper-plugin-utils/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/helper-string-parser](https://www.npmjs.com/package/@babel/helper-string-parser/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/helper-validator-identifier](https://www.npmjs.com/package/@babel/helper-validator-identifier/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/helper-validator-option](https://www.npmjs.com/package/@babel/helper-validator-option/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/helpers](https://www.npmjs.com/package/@babel/helpers/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/parser](https://www.npmjs.com/package/@babel/parser/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/plugin-transform-react-jsx-self](https://www.npmjs.com/package/@babel/plugin-transform-react-jsx-self/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/plugin-transform-react-jsx-source](https://www.npmjs.com/package/@babel/plugin-transform-react-jsx-source/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/template](https://www.npmjs.com/package/@babel/template/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/traverse](https://www.npmjs.com/package/@babel/traverse/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@babel/types](https://www.npmjs.com/package/@babel/types/v/7.29.7) | 7.29.7 | MIT | dev dependency |
| [@electron-internal/extract-zip](https://www.npmjs.com/package/@electron-internal/extract-zip/v/1.0.5) | 1.0.5 | BSD-2-Clause | dev dependency |
| [@electron/asar](https://www.npmjs.com/package/@electron/asar/v/4.3.1) | 4.3.1 | MIT | dev dependency |
| [@electron/get](https://www.npmjs.com/package/@electron/get/v/5.1.0) | 5.1.0 | MIT | dev dependency |
| [semver](https://www.npmjs.com/package/semver/v/7.8.5) | 7.8.5 | ISC | dependency |
| [@electron/notarize](https://www.npmjs.com/package/@electron/notarize/v/3.1.2) | 3.1.2 | MIT | dev dependency |
| [@electron/osx-sign](https://www.npmjs.com/package/@electron/osx-sign/v/2.7.1) | 2.7.1 | BSD-2-Clause | dev dependency |
| [semver](https://www.npmjs.com/package/semver/v/7.8.5) | 7.8.5 | ISC | dependency |
| [@electron/packager](https://www.npmjs.com/package/@electron/packager/v/20.3.0) | 20.3.0 | BSD-2-Clause | dev dependency |
| [semver](https://www.npmjs.com/package/semver/v/7.8.5) | 7.8.5 | ISC | dependency |
| [@electron/universal](https://www.npmjs.com/package/@electron/universal/v/3.0.6) | 3.0.6 | MIT | dev dependency |
| [@electron/windows-sign](https://www.npmjs.com/package/@electron/windows-sign/v/2.1.0) | 2.1.0 | BSD-2-Clause | dev dependency |
| [@emnapi/runtime](https://www.npmjs.com/package/@emnapi/runtime/v/1.11.3) | 1.11.3 | MIT | optional dependency |
| [@esbuild/aix-ppc64](https://www.npmjs.com/package/@esbuild/aix-ppc64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/android-arm](https://www.npmjs.com/package/@esbuild/android-arm/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/android-arm64](https://www.npmjs.com/package/@esbuild/android-arm64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/android-x64](https://www.npmjs.com/package/@esbuild/android-x64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/darwin-arm64](https://www.npmjs.com/package/@esbuild/darwin-arm64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/darwin-x64](https://www.npmjs.com/package/@esbuild/darwin-x64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/freebsd-arm64](https://www.npmjs.com/package/@esbuild/freebsd-arm64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/freebsd-x64](https://www.npmjs.com/package/@esbuild/freebsd-x64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/linux-arm](https://www.npmjs.com/package/@esbuild/linux-arm/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/linux-arm64](https://www.npmjs.com/package/@esbuild/linux-arm64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/linux-ia32](https://www.npmjs.com/package/@esbuild/linux-ia32/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/linux-loong64](https://www.npmjs.com/package/@esbuild/linux-loong64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/linux-mips64el](https://www.npmjs.com/package/@esbuild/linux-mips64el/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/linux-ppc64](https://www.npmjs.com/package/@esbuild/linux-ppc64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/linux-riscv64](https://www.npmjs.com/package/@esbuild/linux-riscv64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/linux-s390x](https://www.npmjs.com/package/@esbuild/linux-s390x/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/linux-x64](https://www.npmjs.com/package/@esbuild/linux-x64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/netbsd-arm64](https://www.npmjs.com/package/@esbuild/netbsd-arm64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/netbsd-x64](https://www.npmjs.com/package/@esbuild/netbsd-x64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/openbsd-arm64](https://www.npmjs.com/package/@esbuild/openbsd-arm64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/openbsd-x64](https://www.npmjs.com/package/@esbuild/openbsd-x64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/openharmony-arm64](https://www.npmjs.com/package/@esbuild/openharmony-arm64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/sunos-x64](https://www.npmjs.com/package/@esbuild/sunos-x64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/win32-arm64](https://www.npmjs.com/package/@esbuild/win32-arm64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/win32-ia32](https://www.npmjs.com/package/@esbuild/win32-ia32/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@esbuild/win32-x64](https://www.npmjs.com/package/@esbuild/win32-x64/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [@huggingface/jinja](https://www.npmjs.com/package/@huggingface/jinja/v/0.5.10) | 0.5.10 | MIT | dependency |
| [@huggingface/transformers](https://www.npmjs.com/package/@huggingface/transformers/v/3.8.1) | 3.8.1 | Apache-2.0 | dependency |
| [@img/colour](https://www.npmjs.com/package/@img/colour/v/1.1.0) | 1.1.0 | MIT | dependency |
| [@img/sharp-darwin-arm64](https://www.npmjs.com/package/@img/sharp-darwin-arm64/v/0.34.5) | 0.34.5 | Apache-2.0 | optional dependency |
| [@img/sharp-darwin-x64](https://www.npmjs.com/package/@img/sharp-darwin-x64/v/0.34.5) | 0.34.5 | Apache-2.0 | optional dependency |
| [@img/sharp-libvips-darwin-arm64](https://www.npmjs.com/package/@img/sharp-libvips-darwin-arm64/v/1.2.4) | 1.2.4 | LGPL-3.0-or-later | optional dependency |
| [@img/sharp-libvips-darwin-x64](https://www.npmjs.com/package/@img/sharp-libvips-darwin-x64/v/1.2.4) | 1.2.4 | LGPL-3.0-or-later | optional dependency |
| [@img/sharp-libvips-linux-arm](https://www.npmjs.com/package/@img/sharp-libvips-linux-arm/v/1.2.4) | 1.2.4 | LGPL-3.0-or-later | optional dependency |
| [@img/sharp-libvips-linux-arm64](https://www.npmjs.com/package/@img/sharp-libvips-linux-arm64/v/1.2.4) | 1.2.4 | LGPL-3.0-or-later | optional dependency |
| [@img/sharp-libvips-linux-ppc64](https://www.npmjs.com/package/@img/sharp-libvips-linux-ppc64/v/1.2.4) | 1.2.4 | LGPL-3.0-or-later | optional dependency |
| [@img/sharp-libvips-linux-riscv64](https://www.npmjs.com/package/@img/sharp-libvips-linux-riscv64/v/1.2.4) | 1.2.4 | LGPL-3.0-or-later | optional dependency |
| [@img/sharp-libvips-linux-s390x](https://www.npmjs.com/package/@img/sharp-libvips-linux-s390x/v/1.2.4) | 1.2.4 | LGPL-3.0-or-later | optional dependency |
| [@img/sharp-libvips-linux-x64](https://www.npmjs.com/package/@img/sharp-libvips-linux-x64/v/1.2.4) | 1.2.4 | LGPL-3.0-or-later | optional dependency |
| [@img/sharp-libvips-linuxmusl-arm64](https://www.npmjs.com/package/@img/sharp-libvips-linuxmusl-arm64/v/1.2.4) | 1.2.4 | LGPL-3.0-or-later | optional dependency |
| [@img/sharp-libvips-linuxmusl-x64](https://www.npmjs.com/package/@img/sharp-libvips-linuxmusl-x64/v/1.2.4) | 1.2.4 | LGPL-3.0-or-later | optional dependency |
| [@img/sharp-linux-arm](https://www.npmjs.com/package/@img/sharp-linux-arm/v/0.34.5) | 0.34.5 | Apache-2.0 | optional dependency |
| [@img/sharp-linux-arm64](https://www.npmjs.com/package/@img/sharp-linux-arm64/v/0.34.5) | 0.34.5 | Apache-2.0 | optional dependency |
| [@img/sharp-linux-ppc64](https://www.npmjs.com/package/@img/sharp-linux-ppc64/v/0.34.5) | 0.34.5 | Apache-2.0 | optional dependency |
| [@img/sharp-linux-riscv64](https://www.npmjs.com/package/@img/sharp-linux-riscv64/v/0.34.5) | 0.34.5 | Apache-2.0 | optional dependency |
| [@img/sharp-linux-s390x](https://www.npmjs.com/package/@img/sharp-linux-s390x/v/0.34.5) | 0.34.5 | Apache-2.0 | optional dependency |
| [@img/sharp-linux-x64](https://www.npmjs.com/package/@img/sharp-linux-x64/v/0.34.5) | 0.34.5 | Apache-2.0 | optional dependency |
| [@img/sharp-linuxmusl-arm64](https://www.npmjs.com/package/@img/sharp-linuxmusl-arm64/v/0.34.5) | 0.34.5 | Apache-2.0 | optional dependency |
| [@img/sharp-linuxmusl-x64](https://www.npmjs.com/package/@img/sharp-linuxmusl-x64/v/0.34.5) | 0.34.5 | Apache-2.0 | optional dependency |
| [@img/sharp-wasm32](https://www.npmjs.com/package/@img/sharp-wasm32/v/0.34.5) | 0.34.5 | Apache-2.0 AND LGPL-3.0-or-later AND MIT | optional dependency |
| [@img/sharp-win32-arm64](https://www.npmjs.com/package/@img/sharp-win32-arm64/v/0.34.5) | 0.34.5 | Apache-2.0 AND LGPL-3.0-or-later | optional dependency |
| [@img/sharp-win32-ia32](https://www.npmjs.com/package/@img/sharp-win32-ia32/v/0.34.5) | 0.34.5 | Apache-2.0 AND LGPL-3.0-or-later | optional dependency |
| [@img/sharp-win32-x64](https://www.npmjs.com/package/@img/sharp-win32-x64/v/0.34.5) | 0.34.5 | Apache-2.0 AND LGPL-3.0-or-later | optional dependency |
| [@isaacs/fs-minipass](https://www.npmjs.com/package/@isaacs/fs-minipass/v/4.0.1) | 4.0.1 | ISC | dependency |
| [@jridgewell/gen-mapping](https://www.npmjs.com/package/@jridgewell/gen-mapping/v/0.3.13) | 0.3.13 | MIT | dev dependency |
| [@jridgewell/remapping](https://www.npmjs.com/package/@jridgewell/remapping/v/2.3.5) | 2.3.5 | MIT | dev dependency |
| [@jridgewell/resolve-uri](https://www.npmjs.com/package/@jridgewell/resolve-uri/v/3.1.2) | 3.1.2 | MIT | dev dependency |
| [@jridgewell/sourcemap-codec](https://www.npmjs.com/package/@jridgewell/sourcemap-codec/v/1.5.5) | 1.5.5 | MIT | dev dependency |
| [@jridgewell/trace-mapping](https://www.npmjs.com/package/@jridgewell/trace-mapping/v/0.3.31) | 0.3.31 | MIT | dev dependency |
| [@malept/cross-spawn-promise](https://www.npmjs.com/package/@malept/cross-spawn-promise/v/2.0.0) | 2.0.0 | Apache-2.0 | dev dependency |
| [@noble/hashes](https://www.npmjs.com/package/@noble/hashes/v/2.4.0) | 2.4.0 | MIT | dependency |
| [@protobufjs/aspromise](https://www.npmjs.com/package/@protobufjs/aspromise/v/1.1.2) | 1.1.2 | BSD-3-Clause | dependency |
| [@protobufjs/base64](https://www.npmjs.com/package/@protobufjs/base64/v/1.1.2) | 1.1.2 | BSD-3-Clause | dependency |
| [@protobufjs/codegen](https://www.npmjs.com/package/@protobufjs/codegen/v/2.0.5) | 2.0.5 | BSD-3-Clause | dependency |
| [@protobufjs/eventemitter](https://www.npmjs.com/package/@protobufjs/eventemitter/v/1.1.1) | 1.1.1 | BSD-3-Clause | dependency |
| [@protobufjs/fetch](https://www.npmjs.com/package/@protobufjs/fetch/v/1.1.1) | 1.1.1 | BSD-3-Clause | dependency |
| [@protobufjs/float](https://www.npmjs.com/package/@protobufjs/float/v/1.0.2) | 1.0.2 | BSD-3-Clause | dependency |
| [@protobufjs/path](https://www.npmjs.com/package/@protobufjs/path/v/1.1.2) | 1.1.2 | BSD-3-Clause | dependency |
| [@protobufjs/pool](https://www.npmjs.com/package/@protobufjs/pool/v/1.1.0) | 1.1.0 | BSD-3-Clause | dependency |
| [@protobufjs/utf8](https://www.npmjs.com/package/@protobufjs/utf8/v/1.1.2) | 1.1.2 | BSD-3-Clause | dependency |
| [@rolldown/pluginutils](https://www.npmjs.com/package/@rolldown/pluginutils/v/1.0.0-beta.38) | 1.0.0-beta.38 | MIT | dev dependency |
| [@rollup/rollup-android-arm-eabi](https://www.npmjs.com/package/@rollup/rollup-android-arm-eabi/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-android-arm64](https://www.npmjs.com/package/@rollup/rollup-android-arm64/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-darwin-arm64](https://www.npmjs.com/package/@rollup/rollup-darwin-arm64/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-darwin-x64](https://www.npmjs.com/package/@rollup/rollup-darwin-x64/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-freebsd-arm64](https://www.npmjs.com/package/@rollup/rollup-freebsd-arm64/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-freebsd-x64](https://www.npmjs.com/package/@rollup/rollup-freebsd-x64/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-linux-arm-gnueabihf](https://www.npmjs.com/package/@rollup/rollup-linux-arm-gnueabihf/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-linux-arm-musleabihf](https://www.npmjs.com/package/@rollup/rollup-linux-arm-musleabihf/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-linux-arm64-gnu](https://www.npmjs.com/package/@rollup/rollup-linux-arm64-gnu/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-linux-arm64-musl](https://www.npmjs.com/package/@rollup/rollup-linux-arm64-musl/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-linux-loong64-gnu](https://www.npmjs.com/package/@rollup/rollup-linux-loong64-gnu/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-linux-loong64-musl](https://www.npmjs.com/package/@rollup/rollup-linux-loong64-musl/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-linux-ppc64-gnu](https://www.npmjs.com/package/@rollup/rollup-linux-ppc64-gnu/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-linux-ppc64-musl](https://www.npmjs.com/package/@rollup/rollup-linux-ppc64-musl/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-linux-riscv64-gnu](https://www.npmjs.com/package/@rollup/rollup-linux-riscv64-gnu/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-linux-riscv64-musl](https://www.npmjs.com/package/@rollup/rollup-linux-riscv64-musl/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-linux-s390x-gnu](https://www.npmjs.com/package/@rollup/rollup-linux-s390x-gnu/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-linux-x64-gnu](https://www.npmjs.com/package/@rollup/rollup-linux-x64-gnu/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-linux-x64-musl](https://www.npmjs.com/package/@rollup/rollup-linux-x64-musl/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-openbsd-x64](https://www.npmjs.com/package/@rollup/rollup-openbsd-x64/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-openharmony-arm64](https://www.npmjs.com/package/@rollup/rollup-openharmony-arm64/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-win32-arm64-msvc](https://www.npmjs.com/package/@rollup/rollup-win32-arm64-msvc/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-win32-ia32-msvc](https://www.npmjs.com/package/@rollup/rollup-win32-ia32-msvc/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-win32-x64-gnu](https://www.npmjs.com/package/@rollup/rollup-win32-x64-gnu/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@rollup/rollup-win32-x64-msvc](https://www.npmjs.com/package/@rollup/rollup-win32-x64-msvc/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [@tabler/icons](https://www.npmjs.com/package/@tabler/icons/v/3.49.0) | 3.49.0 | MIT | dev dependency |
| [@tabler/icons-react](https://www.npmjs.com/package/@tabler/icons-react/v/3.49.0) | 3.49.0 | MIT | dev dependency |
| [@types/babel__core](https://www.npmjs.com/package/@types/babel__core/v/7.20.5) | 7.20.5 | MIT | dev dependency |
| [@types/babel__generator](https://www.npmjs.com/package/@types/babel__generator/v/7.27.0) | 7.27.0 | MIT | dev dependency |
| [@types/babel__template](https://www.npmjs.com/package/@types/babel__template/v/7.4.4) | 7.4.4 | MIT | dev dependency |
| [@types/babel__traverse](https://www.npmjs.com/package/@types/babel__traverse/v/7.28.0) | 7.28.0 | MIT | dev dependency |
| [@types/estree](https://www.npmjs.com/package/@types/estree/v/1.0.9) | 1.0.9 | MIT | dev dependency |
| [@types/node](https://www.npmjs.com/package/@types/node/v/24.19.2) | 24.19.2 | MIT | dependency |
| [@vitejs/plugin-react](https://www.npmjs.com/package/@vitejs/plugin-react/v/5.0.4) | 5.0.4 | MIT | dev dependency |
| [@xmldom/xmldom](https://www.npmjs.com/package/@xmldom/xmldom/v/0.9.12) | 0.9.12 | MIT | dev dependency |
| [ansi-regex](https://www.npmjs.com/package/ansi-regex/v/5.0.1) | 5.0.1 | MIT | dependency |
| [ansi-styles](https://www.npmjs.com/package/ansi-styles/v/4.3.0) | 4.3.0 | MIT | dependency |
| [balanced-match](https://www.npmjs.com/package/balanced-match/v/4.0.4) | 4.0.4 | MIT | dev dependency |
| [base64-js](https://www.npmjs.com/package/base64-js/v/1.5.1) | 1.5.1 | MIT | dev dependency |
| [baseline-browser-mapping](https://www.npmjs.com/package/baseline-browser-mapping/v/2.10.42) | 2.10.42 | Apache-2.0 | dev dependency |
| [boolean](https://www.npmjs.com/package/boolean/v/3.2.0) | 3.2.0 | MIT | dependency |
| [brace-expansion](https://www.npmjs.com/package/brace-expansion/v/5.0.12) | 5.0.12 | MIT | dev dependency |
| [browserslist](https://www.npmjs.com/package/browserslist/v/4.28.5) | 4.28.5 | MIT | dev dependency |
| [camelcase](https://www.npmjs.com/package/camelcase/v/5.3.1) | 5.3.1 | MIT | dependency |
| [caniuse-lite](https://www.npmjs.com/package/caniuse-lite/v/1.0.30001803) | 1.0.30001803 | CC-BY-4.0 | dev dependency |
| [chownr](https://www.npmjs.com/package/chownr/v/3.0.0) | 3.0.0 | BlueOak-1.0.0 | dependency |
| [cliui](https://www.npmjs.com/package/cliui/v/6.0.0) | 6.0.0 | ISC | dependency |
| [color-convert](https://www.npmjs.com/package/color-convert/v/2.0.1) | 2.0.1 | MIT | dependency |
| [color-name](https://www.npmjs.com/package/color-name/v/1.1.4) | 1.1.4 | MIT | dependency |
| [commander](https://www.npmjs.com/package/commander/v/9.5.0) | 9.5.0 | MIT | dev dependency |
| [convert-source-map](https://www.npmjs.com/package/convert-source-map/v/2.0.0) | 2.0.0 | MIT | dev dependency |
| [cross-spawn](https://www.npmjs.com/package/cross-spawn/v/7.0.6) | 7.0.6 | MIT | dev dependency |
| [debug](https://www.npmjs.com/package/debug/v/4.4.3) | 4.4.3 | MIT | dev dependency |
| [decamelize](https://www.npmjs.com/package/decamelize/v/1.2.0) | 1.2.0 | MIT | dependency |
| [define-data-property](https://www.npmjs.com/package/define-data-property/v/1.1.4) | 1.1.4 | MIT | dependency |
| [define-properties](https://www.npmjs.com/package/define-properties/v/1.2.1) | 1.2.1 | MIT | dependency |
| [detect-libc](https://www.npmjs.com/package/detect-libc/v/2.1.2) | 2.1.2 | Apache-2.0 | dependency |
| [detect-node](https://www.npmjs.com/package/detect-node/v/2.1.0) | 2.1.0 | MIT | dependency |
| [dijkstrajs](https://www.npmjs.com/package/dijkstrajs/v/1.0.3) | 1.0.3 | MIT | dependency |
| [electron](https://www.npmjs.com/package/electron/v/44.7.0) | 44.7.0 | MIT | dev dependency |
| [electron-to-chromium](https://www.npmjs.com/package/electron-to-chromium/v/1.5.389) | 1.5.389 | ISC | dev dependency |
| [emoji-regex](https://www.npmjs.com/package/emoji-regex/v/8.0.0) | 8.0.0 | MIT | dependency |
| [env-paths](https://www.npmjs.com/package/env-paths/v/3.0.0) | 3.0.0 | MIT | dev dependency |
| [err-code](https://www.npmjs.com/package/err-code/v/2.0.3) | 2.0.3 | MIT | dev dependency |
| [es-define-property](https://www.npmjs.com/package/es-define-property/v/1.0.1) | 1.0.1 | MIT | dependency |
| [es-errors](https://www.npmjs.com/package/es-errors/v/1.3.0) | 1.3.0 | MIT | dependency |
| [es6-error](https://www.npmjs.com/package/es6-error/v/4.1.1) | 4.1.1 | MIT | dependency |
| [esbuild](https://www.npmjs.com/package/esbuild/v/0.25.12) | 0.25.12 | MIT | dev dependency |
| [escalade](https://www.npmjs.com/package/escalade/v/3.2.0) | 3.2.0 | MIT | dev dependency |
| [escape-string-regexp](https://www.npmjs.com/package/escape-string-regexp/v/4.0.0) | 4.0.0 | MIT | dependency |
| [fdir](https://www.npmjs.com/package/fdir/v/6.5.0) | 6.5.0 | MIT | dev dependency |
| [filename-reserved-regex](https://www.npmjs.com/package/filename-reserved-regex/v/3.0.0) | 3.0.0 | MIT | dev dependency |
| [filenamify](https://www.npmjs.com/package/filenamify/v/6.0.0) | 6.0.0 | MIT | dev dependency |
| [find-up](https://www.npmjs.com/package/find-up/v/4.1.0) | 4.1.0 | MIT | dependency |
| [flatbuffers](https://www.npmjs.com/package/flatbuffers/v/25.9.23) | 25.9.23 | Apache-2.0 | dependency |
| [flora-colossus](https://www.npmjs.com/package/flora-colossus/v/3.0.2) | 3.0.2 | MIT | dev dependency |
| [fsevents](https://www.npmjs.com/package/fsevents/v/2.3.3) | 2.3.3 | MIT | dev dependency |
| [galactus](https://www.npmjs.com/package/galactus/v/2.0.2) | 2.0.2 | MIT | dev dependency |
| [gensync](https://www.npmjs.com/package/gensync/v/1.0.0-beta.2) | 1.0.0-beta.2 | MIT | dev dependency |
| [get-caller-file](https://www.npmjs.com/package/get-caller-file/v/2.0.5) | 2.0.5 | ISC | dependency |
| [glob](https://www.npmjs.com/package/glob/v/13.0.6) | 13.0.6 | BlueOak-1.0.0 | dev dependency |
| [global-agent](https://www.npmjs.com/package/global-agent/v/3.0.0) | 3.0.0 | BSD-3-Clause | dependency |
| [semver](https://www.npmjs.com/package/semver/v/7.8.5) | 7.8.5 | ISC | dependency |
| [globalthis](https://www.npmjs.com/package/globalthis/v/1.0.4) | 1.0.4 | MIT | dependency |
| [gopd](https://www.npmjs.com/package/gopd/v/1.2.0) | 1.2.0 | MIT | dependency |
| [graceful-fs](https://www.npmjs.com/package/graceful-fs/v/4.2.11) | 4.2.11 | ISC | dev dependency |
| [guid-typescript](https://www.npmjs.com/package/guid-typescript/v/1.0.9) | 1.0.9 | ISC | dependency |
| [has-property-descriptors](https://www.npmjs.com/package/has-property-descriptors/v/1.0.2) | 1.0.2 | MIT | dependency |
| [is-fullwidth-code-point](https://www.npmjs.com/package/is-fullwidth-code-point/v/3.0.0) | 3.0.0 | MIT | dependency |
| [isbinaryfile](https://www.npmjs.com/package/isbinaryfile/v/4.0.10) | 4.0.10 | MIT | dev dependency |
| [isexe](https://www.npmjs.com/package/isexe/v/2.0.0) | 2.0.0 | ISC | dev dependency |
| [js-tokens](https://www.npmjs.com/package/js-tokens/v/4.0.0) | 4.0.0 | MIT | dev dependency |
| [jsesc](https://www.npmjs.com/package/jsesc/v/3.1.0) | 3.1.0 | MIT | dev dependency |
| [json-stringify-safe](https://www.npmjs.com/package/json-stringify-safe/v/5.0.1) | 5.0.1 | ISC | dependency |
| [json5](https://www.npmjs.com/package/json5/v/2.2.3) | 2.2.3 | MIT | dev dependency |
| [junk](https://www.npmjs.com/package/junk/v/4.0.1) | 4.0.1 | MIT | dev dependency |
| [locate-path](https://www.npmjs.com/package/locate-path/v/5.0.0) | 5.0.0 | MIT | dependency |
| [long](https://www.npmjs.com/package/long/v/5.3.2) | 5.3.2 | Apache-2.0 | dependency |
| [lru-cache](https://www.npmjs.com/package/lru-cache/v/5.1.1) | 5.1.1 | ISC | dev dependency |
| [matcher](https://www.npmjs.com/package/matcher/v/3.0.0) | 3.0.0 | MIT | dependency |
| [minimatch](https://www.npmjs.com/package/minimatch/v/10.2.6) | 10.2.6 | BlueOak-1.0.0 | dev dependency |
| [minipass](https://www.npmjs.com/package/minipass/v/7.1.3) | 7.1.3 | BlueOak-1.0.0 | dependency |
| [minizlib](https://www.npmjs.com/package/minizlib/v/3.1.0) | 3.1.0 | MIT | dependency |
| [ms](https://www.npmjs.com/package/ms/v/2.1.3) | 2.1.3 | MIT | dev dependency |
| [nanoid](https://www.npmjs.com/package/nanoid/v/3.3.15) | 3.3.15 | MIT | dev dependency |
| [node-releases](https://www.npmjs.com/package/node-releases/v/2.0.50) | 2.0.50 | MIT | dev dependency |
| [object-keys](https://www.npmjs.com/package/object-keys/v/1.1.1) | 1.1.1 | MIT | dependency |
| [onnxruntime-common](https://www.npmjs.com/package/onnxruntime-common/v/1.21.0) | 1.21.0 | MIT | dependency |
| [onnxruntime-node](https://www.npmjs.com/package/onnxruntime-node/v/1.21.0) | 1.21.0 | MIT | dependency |
| [onnxruntime-web](https://www.npmjs.com/package/onnxruntime-web/v/1.22.0-dev.20250409-89f8206ba4) | 1.22.0-dev.20250409-89f8206ba4 | MIT | dependency |
| [onnxruntime-common](https://www.npmjs.com/package/onnxruntime-common/v/1.22.0-dev.20250409-89f8206ba4) | 1.22.0-dev.20250409-89f8206ba4 | MIT | dependency |
| [p-limit](https://www.npmjs.com/package/p-limit/v/2.3.0) | 2.3.0 | MIT | dependency |
| [p-locate](https://www.npmjs.com/package/p-locate/v/4.1.0) | 4.1.0 | MIT | dependency |
| [p-try](https://www.npmjs.com/package/p-try/v/2.2.0) | 2.2.0 | MIT | dependency |
| [path-exists](https://www.npmjs.com/package/path-exists/v/4.0.0) | 4.0.0 | MIT | dependency |
| [path-key](https://www.npmjs.com/package/path-key/v/3.1.1) | 3.1.1 | MIT | dev dependency |
| [path-scurry](https://www.npmjs.com/package/path-scurry/v/2.0.2) | 2.0.2 | BlueOak-1.0.0 | dev dependency |
| [lru-cache](https://www.npmjs.com/package/lru-cache/v/11.5.3) | 11.5.3 | BlueOak-1.0.0 | dev dependency |
| [pe-library](https://www.npmjs.com/package/pe-library/v/1.0.1) | 1.0.1 | MIT | dev dependency |
| [picocolors](https://www.npmjs.com/package/picocolors/v/1.1.1) | 1.1.1 | ISC | dev dependency |
| [picomatch](https://www.npmjs.com/package/picomatch/v/4.0.5) | 4.0.5 | MIT | dev dependency |
| [platform](https://www.npmjs.com/package/platform/v/1.3.6) | 1.3.6 | MIT | dependency |
| [plist](https://www.npmjs.com/package/plist/v/3.1.1) | 3.1.1 | MIT | dev dependency |
| [pngjs](https://www.npmjs.com/package/pngjs/v/5.0.0) | 5.0.0 | MIT | dependency |
| [postcss](https://www.npmjs.com/package/postcss/v/8.5.16) | 8.5.16 | MIT | dev dependency |
| [postject](https://www.npmjs.com/package/postject/v/1.0.0-alpha.6) | 1.0.0-alpha.6 | MIT | dev dependency |
| [progress](https://www.npmjs.com/package/progress/v/2.0.3) | 2.0.3 | MIT | dev dependency |
| [promise-retry](https://www.npmjs.com/package/promise-retry/v/2.0.1) | 2.0.1 | MIT | dev dependency |
| [protobufjs](https://www.npmjs.com/package/protobufjs/v/7.6.6) | 7.6.6 | BSD-3-Clause | dependency |
| [qrcode](https://www.npmjs.com/package/qrcode/v/1.5.4) | 1.5.4 | MIT | dependency |
| [react](https://www.npmjs.com/package/react/v/19.2.0) | 19.2.0 | MIT | dev dependency |
| [react-dom](https://www.npmjs.com/package/react-dom/v/19.2.0) | 19.2.0 | MIT | dev dependency |
| [react-refresh](https://www.npmjs.com/package/react-refresh/v/0.17.0) | 0.17.0 | MIT | dev dependency |
| [require-directory](https://www.npmjs.com/package/require-directory/v/2.1.1) | 2.1.1 | MIT | dependency |
| [require-main-filename](https://www.npmjs.com/package/require-main-filename/v/2.0.0) | 2.0.0 | ISC | dependency |
| [resedit](https://www.npmjs.com/package/resedit/v/2.0.3) | 2.0.3 | MIT | dev dependency |
| [retry](https://www.npmjs.com/package/retry/v/0.12.0) | 0.12.0 | MIT | dev dependency |
| [roarr](https://www.npmjs.com/package/roarr/v/2.15.4) | 2.15.4 | BSD-3-Clause | dependency |
| [rollup](https://www.npmjs.com/package/rollup/v/4.62.2) | 4.62.2 | MIT | dev dependency |
| [scheduler](https://www.npmjs.com/package/scheduler/v/0.27.0) | 0.27.0 | MIT | dev dependency |
| [semver](https://www.npmjs.com/package/semver/v/6.3.1) | 6.3.1 | ISC | dev dependency |
| [semver-compare](https://www.npmjs.com/package/semver-compare/v/1.0.0) | 1.0.0 | MIT | dependency |
| [serialize-error](https://www.npmjs.com/package/serialize-error/v/7.0.1) | 7.0.1 | MIT | dependency |
| [set-blocking](https://www.npmjs.com/package/set-blocking/v/2.0.0) | 2.0.0 | ISC | dependency |
| [sharp](https://www.npmjs.com/package/sharp/v/0.34.5) | 0.34.5 | Apache-2.0 | dependency |
| [semver](https://www.npmjs.com/package/semver/v/7.8.5) | 7.8.5 | ISC | dependency |
| [shebang-command](https://www.npmjs.com/package/shebang-command/v/2.0.0) | 2.0.0 | MIT | dev dependency |
| [shebang-regex](https://www.npmjs.com/package/shebang-regex/v/3.0.0) | 3.0.0 | MIT | dev dependency |
| [source-map-js](https://www.npmjs.com/package/source-map-js/v/1.2.1) | 1.2.1 | BSD-3-Clause | dev dependency |
| [sprintf-js](https://www.npmjs.com/package/sprintf-js/v/1.1.3) | 1.1.3 | BSD-3-Clause | dependency |
| [string-width](https://www.npmjs.com/package/string-width/v/4.2.3) | 4.2.3 | MIT | dependency |
| [strip-ansi](https://www.npmjs.com/package/strip-ansi/v/6.0.1) | 6.0.1 | MIT | dependency |
| [sumchecker](https://www.npmjs.com/package/sumchecker/v/3.0.1) | 3.0.1 | Apache-2.0 | dev dependency |
| [tar](https://www.npmjs.com/package/tar/v/7.5.22) | 7.5.22 | BlueOak-1.0.0 | dependency |
| [yallist](https://www.npmjs.com/package/yallist/v/5.0.0) | 5.0.0 | BlueOak-1.0.0 | dependency |
| [tinyglobby](https://www.npmjs.com/package/tinyglobby/v/0.2.17) | 0.2.17 | MIT | dev dependency |
| [tslib](https://www.npmjs.com/package/tslib/v/2.8.1) | 2.8.1 | 0BSD | optional dependency |
| [type-fest](https://www.npmjs.com/package/type-fest/v/0.13.1) | 0.13.1 | (MIT OR CC0-1.0) | dependency |
| [undici](https://www.npmjs.com/package/undici/v/7.30.0) | 7.30.0 | MIT | dev dependency |
| [undici-types](https://www.npmjs.com/package/undici-types/v/7.24.6) | 7.24.6 | MIT | dependency |
| [update-browserslist-db](https://www.npmjs.com/package/update-browserslist-db/v/1.2.3) | 1.2.3 | MIT | dev dependency |
| [vite](https://www.npmjs.com/package/vite/v/6.4.2) | 6.4.2 | MIT | dev dependency |
| [which](https://www.npmjs.com/package/which/v/2.0.2) | 2.0.2 | ISC | dev dependency |
| [which-module](https://www.npmjs.com/package/which-module/v/2.0.1) | 2.0.1 | ISC | dependency |
| [wrap-ansi](https://www.npmjs.com/package/wrap-ansi/v/6.2.0) | 6.2.0 | MIT | dependency |
| [xmlbuilder](https://www.npmjs.com/package/xmlbuilder/v/15.1.1) | 15.1.1 | MIT | dev dependency |
| [y18n](https://www.npmjs.com/package/y18n/v/4.0.3) | 4.0.3 | ISC | dependency |
| [yallist](https://www.npmjs.com/package/yallist/v/3.1.1) | 3.1.1 | ISC | dev dependency |
| [yargs](https://www.npmjs.com/package/yargs/v/15.4.1) | 15.4.1 | MIT | dependency |
| [yargs-parser](https://www.npmjs.com/package/yargs-parser/v/22.0.0) | 22.0.0 | ISC | dev dependency |
| [yargs-parser](https://www.npmjs.com/package/yargs-parser/v/18.1.3) | 18.1.3 | ISC | dependency |
