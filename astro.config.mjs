// @ts-check
import { defineConfig } from 'astro/config';
import yaml from '@rollup/plugin-yaml';
import { literalsHtmlCssMinifier } from '@literals/rollup-plugin-html-css-minifier';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadEnv } from 'vite';

// The filestore is a folder shared across computers and served as
// filestore.scoutmasterbucky.com on the live site. The dev server serves the merit
// badge history photos from this computer's copy instead, at /filestore-history/
// (see historyPhoto() in src/utils/merit-badge-history.ts).
//
// The copy is found at FILESTORE_DIR (set in the shell or in a .env file), or else
// at the first of C:/filestore and ~/filestore that exists.
const findFilestore = () => {
    const configured = loadEnv('development', process.cwd(), 'FILESTORE_').FILESTORE_DIR;
    if (configured) {
        return path.resolve(configured.replace(/^~(?=$|[\\/])/, os.homedir()));
    }
    return ['C:/filestore', path.join(os.homedir(), 'filestore')].find(dir => fs.existsSync(dir));
};
const FILESTORE = findFilestore();
const HISTORY_PHOTOS = FILESTORE && path.join(FILESTORE, 'history', 'web');

/** @type {import('vite').Plugin} */
const localHistoryPhotos = {
    name: 'local-history-photos',
    configureServer(server) {
        if (!HISTORY_PHOTOS || !fs.existsSync(HISTORY_PHOTOS)) {
            server.config.logger.warn(
                `No history photos at ${HISTORY_PHOTOS ?? 'C:/filestore or ~/filestore'}, so they won't show. ` +
                    'Set FILESTORE_DIR to the local filestore folder.'
            );
            return;
        }
        server.middlewares.use('/filestore-history', (req, res, next) => {
            const file = path.join(HISTORY_PHOTOS, decodeURIComponent((req.url ?? '').split('?')[0]));
            if (!file.startsWith(HISTORY_PHOTOS) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
                return next();
            }
            res.setHeader('Content-Type', file.endsWith('.webp') ? 'image/webp' : 'application/octet-stream');
            fs.createReadStream(file).pipe(res);
        });
    },
};

// https://astro.build/config
export default defineConfig({
    vite: {
        plugins: [literalsHtmlCssMinifier(), yaml(), localHistoryPhotos],
    },
});
