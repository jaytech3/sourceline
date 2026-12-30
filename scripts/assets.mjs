// Copies the PDF viewer's worker file into public/. Works the same on Windows, Mac and Linux.
import { copyFileSync } from 'node:fs';
copyFileSync('node_modules/pdfjs-dist/build/pdf.worker.min.mjs', 'public/pdf.worker.min.mjs');
