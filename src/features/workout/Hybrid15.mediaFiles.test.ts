import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

const files = [
  {
    "key": "warm-1",
    "file": "flow-marcha-no-lugar-narrado.mp4",
    "sha256": "1b6f6727f08ae04cc6eecc2104e6a66fcef5834d852b5d6e6319ffb0e7a6f6f6",
    "size": 2106477
  },
  {
    "key": "warm-3",
    "file": "flow-passo-lateral-narrado.mp4",
    "sha256": "fe3971c4fc19a3e68d7a94fe4eeb8ecdb421ac1e6a11db03f2355cccb23797e9",
    "size": 1845843
  },
  {
    "key": "station-1",
    "file": "flow-agachamento-cadeira-narrado.mp4",
    "sha256": "3bda76ea056e21ec2933614bbd5485c14b207993d3e3c8bd6230e329b0ddc4c9",
    "size": 1178631
  },
  {
    "key": "station-2",
    "file": "flow-flexao-inclinada-narrado.mp4",
    "sha256": "cf4b3ebd0b2b62e5b796fb073261de921fe92d1851a52ef29a2c5df59eb452fc",
    "size": 1195707
  },
  {
    "key": "station-3",
    "file": "flow-remada-mochila-narrado.mp4",
    "sha256": "49afdc9c83ea9b0196439b0109e6a3d86f7140ef2a71f9b9d2d685dc6856daee",
    "size": 1809360
  },
  {
    "key": "station-4",
    "file": "flow-marcha-rapida-narrado.mp4",
    "sha256": "d11ec35b87f73bb4b948c149f58eccaf6bb9ba3708aff93f512c2e5601571505",
    "size": 1995244
  },
  {
    "key": "cool-1",
    "file": "flow-panturrilha-narrado.mp4",
    "sha256": "407021fe3f66bf00fdf898475239eb7a651b38637c760094782e6160a7f062c4",
    "size": 1143851
  }
];
describe('Arquivos originais aprovados do Híbrido 15', () => {
  for (const file of files) {
    it(file.file + ' corresponde ao MP4 aprovado', () => {
      const path = resolve(process.cwd(), 'public/hybrid15-media', file.file);
      expect(existsSync(path), 'Falta o MP4 original: ' + file.file).toBe(true);
      const bytes = readFileSync(path);
      expect(bytes.byteLength).toBe(file.size);
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(file.sha256);
    });
  }
});
