// Makes the pictures in art/ with gpt-image (https://github.com/kvasdopil/img-tools), then cuts and packs them.
//   node tools/art.mjs photo crayon     make these sheets again
//   node tools/art.mjs --cut            only cut and pack the sheets made earlier
// Run it from a folder where gpt-image finds its key. Needs ffmpeg and cwebp. Every sheet is one paid request.
// All states of a picture are drawn in one request, so the sitter stays the same from one state to the next.
import { execFile } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile), RAW = process.env.ART_RAW || tmpdir() + '/bakery-art', OUT = fileURLToPath(new URL('../art', import.meta.url));
const STYLE = 'Storybook cartoon illustration, cel-shaded: thick even dark-brown ink outlines, two flat tones per colour, warm morning palette of cream, orange, mustard, teal and leaf green. Clean shapes, readable from far away. No text, no letters, no watermark.';
const sheet = (c, r) => `One image divided into exactly ${c * r} equal panels, ${c} across and ${r} down, that fill the whole image edge to edge with no gaps, gutters, borders or frames. Each panel is a complete picture, with its subject centred and well inside its own panel.`;
const LOAF = 'Loaf, a round chubby orange tabby cat with darker orange stripes, cream muzzle and chest, green eyes and a small terracotta neckerchief';

// grid: panels across and down in the sheet; size: of the sheet; panel: size of one panel in the packed strip; q: webp quality
const SHEETS = {
  manager: { grid: [2, 2], size: [1536, 1792], panel: [768, 896], prompt: `${sheet(2, 2)} Formal studio portraits of the same cat, head and chest, facing the viewer: ${LOAF}. Same cat, same size and same position in every panel. Panel 1: fast asleep sitting upright, both eyes shut, very dignified, warm golden backdrop. Panel 2: identical to panel 1, but one eye is open and looking at the viewer. Panel 3: on holiday, wearing black sunglasses and a yellow neckerchief, sea-blue backdrop. Panel 4: huge round eyes and the tip of the tongue sticking out, pink backdrop. ${STYLE}` },
  family: { grid: [3, 1], size: [2304, 896], panel: [640, 746], prompt: `${sheet(3, 1)} Three old-fashioned family portraits of three different cats, head and chest, facing the viewer, all the same size. Panel 1: a plump elderly grey cat with a cream muzzle, blue eyes, small round reading glasses and a pearl necklace, pale green backdrop. Panel 2: a stern dark-brown cat with a tan muzzle, amber eyes, a gold monocle on a chain, a curled dark moustache and a green cravat, ochre backdrop. Panel 3: a very fluffy young cream-coloured cat with big teal eyes and an orange bow on one ear, pink backdrop. ${STYLE}` },
  breads: { grid: [3, 1], size: [2304, 896], panel: [640, 746], prompt: `${sheet(3, 1)} Three formal portraits, but each sitter is a loaf of bread with no face, standing upright where a head would be, all the same size. Panel 1: a thick round toasted crumpet full of holes with a pat of melting butter, wearing small round reading glasses and a pearl necklace, pale green backdrop. Panel 2: a tall dark rye loaf dusted with flour, wearing a gold monocle on a chain, a curled dark moustache and a green cravat, ochre backdrop. Panel 3: a shiny golden sesame bun wearing an orange bow, pink backdrop. ${STYLE}` },
  photo: { grid: [1, 2], size: [1024, 1664], panel: [1024, 832], prompt: `${sheet(1, 2)} Two snapshots taken seconds apart at a cartoon child's fifth birthday party, same child, same room, same camera position. The child has light golden-tan skin (flat colour #F2AB68, with #E08F4C shading, clearly lighter than the hair), freckles, soft coral cheeks, very curly dark-brown hair (#4B2012) in two big puffs with an orange-red bandana (#F4631D) tied in a bow on top, a cream-white tee and deep forest-green dungarees (#417048). A teal striped wall and orange, cream, yellow and green bunting are behind. Upper panel: the child beams innocently behind a whole pink-frosted cake with five lit candles on a table. Lower panel: a big slice is missing from the cake, and the child has bulging cheeks and pink frosting around the mouth, looking sideways, delighted and not sorry. ${STYLE}` },
  crayon: { grid: [3, 1], size: [2304, 960], panel: [768, 960], white: 1, q: 58, prompt: `${sheet(3, 1)} The same child's drawing in wax crayon on plain white paper, three versions with the same layout: wobbly lines, scribbled filling, visible crayon grain, drawn by a five-year-old. Every panel has a yellow sun in the top left corner and a zigzag line of green grass at the bottom. Panel 1: a smiling orange cat standing sideways. Panel 2: the same cat, now with an open mouth, and a big brown spiral cinnamon roll beside it with little pink hearts above. Panel 3: the same cat, now hugely round and fat with closed happy eyes, only a few brown crumbs left. Crayon only, white paper background, no outlines in ink, no text, no letters.` },
  calendar: { grid: [4, 3], size: [1536, 1152], panel: [256, 256], whole: 1, prompt: `${sheet(4, 3)} The little scenes behind the twelve doors of an advent calendar, one object per panel, large and centred on a deep dusk-blue background with a soft glow. Row 1: a golden star; a golden bell with a red ribbon; a lit candle dripping red wax; a red heart. Row 2: a small decorated fir tree; a red and white candy cane; a red mitten with a white cuff; a smiling blue fish. Row 3: an iced cinnamon roll; a friendly grey mouse face; a teal present with a yellow ribbon; the smiling face of an orange tabby cat. ${STYLE}` },
};

// every panel loses a few pixels at the edge, where the sheet can have a seam; then they go side by side
async function pack(name) {
  const { grid: [c, r], size: [W, H], panel: [w, h], white, whole, q = 82 } = SHEETS[name], n = c * r, a = W / c, b = H / r, e = 6, ids = Array.from({ length: n }, (_, i) => i);
  const cut = ids.map(i => `[s${i}]crop=${a - 2 * e}:${b - 2 * e}:${i % c * a + e}:${(i / c | 0) * b + e},scale=${w}:${h}:flags=lanczos[p${i}]`), at = i => whole ? `${i % c * w}_${(i / c | 0) * h}` : `${i * w}_0`;
  const f = `[0]format=gbrp${white ? ',colorlevels=rimax=.95:gimax=.95:bimax=.95' : ''},split=${n}${ids.map(i => `[s${i}]`).join('')};${cut.join(';')};${ids.map(i => `[p${i}]`).join('')}xstack=inputs=${n}:layout=${ids.map(at).join('|')}`;
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${RAW}/${name}.png`, '-filter_complex', f, `${RAW}/${name}-strip.png`]);
  await run('cwebp', ['-quiet', '-q', String(q), '-m', '6', '-sharp_yuv', `${RAW}/${name}-strip.png`, '-o', `${OUT}/${name}.webp`]);
}

const args = process.argv.slice(2), only = args.filter(a => a !== '--cut'), names = only.length ? only : args.length ? Object.keys(SHEETS) : [];
if (!names.length || names.some(n => !SHEETS[n])) { console.log(`Which sheets? ${Object.keys(SHEETS).join(', ')}`); process.exit(1); }
mkdirSync(RAW, { recursive: true }); mkdirSync(OUT, { recursive: true });
await Promise.all(names.map(async n => {
  if (!args.includes('--cut')) await run('gpt-image', ['-p', SHEETS[n].prompt, '-o', `${RAW}/${n}.png`, '-s', SHEETS[n].size.join('x'), '-q', 'high'], { timeout: 580000 });
  await pack(n); console.log(n, 'done');
}));
