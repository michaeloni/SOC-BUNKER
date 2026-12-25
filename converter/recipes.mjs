// How an original becomes its web copies. The sizes and settings are the site's own (`pnpm add-media` in the site's
// repo), so something posted from BUNKER looks the same as something added by hand. Change them in both places.
//
// Every copy is upright (phones store sideways video plus a "turn me" note) and carries no location, camera or
// other hidden details. The original isn't touched.

import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { open, stat } from 'node:fs/promises';
import { join } from 'node:path';

const run = promisify(execFile);
const MINUTE = 60_000;

/** A problem with the file itself: trying again won't help. The text is shown to people as is. */
export class BadFile extends Error {}

/** Photos: longest side and JPG quality. 640 is for grids, 1280 for phones, 2048 is the full view. */
const PHOTO_SIZES = [
  [2048, 86],
  [1280, 80],
  [640, 76],
];

/** What the file really is, from its first bytes. Its name is never trusted. */
async function sniff(file) {
  const f = await open(file);
  const b = Buffer.alloc(16);
  try {
    await f.read(b, 0, 16, 0);
  } finally {
    await f.close();
  }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'photo';
  if (b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'photo';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'photo';
  if (b.toString('latin1', 4, 8) === 'ftyp') return /^(hei|hev|mif1|msf1|avif)/.test(b.toString('latin1', 8, 12)) ? 'photo' : 'clip';
  // Older .mov files can start with another part of the same format.
  if (/^(moov|mdat|wide|free|skip)$/.test(b.toString('latin1', 4, 8))) return 'clip';
  if (b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return 'clip'; // webm
  return null;
}

async function photo(input, dir, progress) {
  const files = [];
  for (const [i, [size, q]] of PHOTO_SIZES.entries()) {
    const name = `${size}.jpg`;
    const out = join(dir, name);
    try {
      // Turns it upright, changes iPhone's wide colours to the web's (sRGB) and never makes a small photo bigger.
      // A cut-off file is refused rather than shown half grey.
      const save = `${out}[Q=${q},keep=none,optimize-coding,interlace,background=255]`;
      const how = ['--height', size, '--size', 'down', '--output-profile', 'srgb', '--fail-on', 'truncated'];
      await run('vips', ['thumbnail', input, save, size, ...how].map(String), {
        timeout: 2 * MINUTE,
        killSignal: 'SIGKILL',
        maxBuffer: 1 << 24,
      });
    } catch (e) {
      if (e.killed) throw new BadFile('This photo took too long to open. Export a smaller JPG and try again.');
      console.error(e.stderr || e.message);
      throw new BadFile('This photo couldn’t be opened. It may be damaged; export it as a JPG and try again.');
    }
    files.push({ name, type: 'image/jpeg' });
    progress((i + 1) / PHOTO_SIZES.length);
  }
  const made = await sizeOf(join(dir, '2048.jpg'));
  const from = await sizeOf(input);
  return { files, ...made, seconds: null, from: upright(from, made) };
}

async function sizeOf(file) {
  const read = async (f) => Number((await run('vipsheader', ['-f', f, file])).stdout);
  return { w: await read('width'), h: await read('height') };
}

/** The original's size as you'd see it: sideways storage swapped to match the finished copy. */
const upright = (from, made) => (from.w > from.h === made.w > made.h ? from : { w: from.h, h: from.w });

// Only plain video files are opened, never playlists or anything that points at other files.
const SAFE_INPUT = ['-protocol_whitelist', 'file', '-format_whitelist', 'mov,mp4,m4a,3gp,3g2,mj2,matroska,webm'];

async function probe(file) {
  const { stdout } = await run('ffprobe', ['-v', 'error', ...SAFE_INPUT, '-show_streams', '-show_format', '-of', 'json', file], { timeout: MINUTE, maxBuffer: 1 << 24 });
  return JSON.parse(stdout);
}

/** Longest side for sideways video, shortest side for upright video; never bigger than the original. */
const fit = (wide, tall) => `scale=w='if(gt(iw,ih),min(${wide},iw),min(${tall},iw))':h=-2:flags=lanczos`;

// iPhone HDR video looks grey and washed out on ordinary screens, so its brightness is brought into the normal range.
// 203 is the brightness (nits) HDR uses for plain white; peak is how much brighter its highlights can go.
const HDR_TO_SDR =
  'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=mobius:param=0.5:desat=0:peak=4.9,zscale=t=bt709:m=bt709:r=tv,format=yuv420p';

function ffmpeg(args, seconds, progress) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-nostdin', '-y', '-v', 'error', '-progress', 'pipe:1', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    const limit = setTimeout(() => p.kill('SIGKILL'), 60 * MINUTE);
    let err = '';
    p.stdout.on('data', (d) => {
      const t = [...String(d).matchAll(/out_time_us=(\d+)/g)].pop();
      if (t && seconds) progress(Math.min(1, Number(t[1]) / 1e6 / seconds));
    });
    p.stderr.on('data', (d) => (err = (err + d).slice(-4000)));
    p.on('error', reject);
    p.on('close', (code) => {
      clearTimeout(limit);
      if (code === 0) resolve();
      else reject(new Error(err || `ffmpeg stopped (${code})`));
    });
  });
}

/** Opens a video and works out how to read it. Answers with `make`, which writes one copy of it. */
async function openVideo(input, dir) {
  let info;
  try {
    info = await probe(input);
  } catch (e) {
    console.error(e.stderr || e.message);
    throw new BadFile('This clip couldn’t be opened. It may be damaged or not fully saved; try sending it again.');
  }
  const video = info.streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic);
  if (!video) throw new BadFile('There’s no picture in this video file.');
  // An iPhone can store a second, spatial sound track that only Apple devices play; the first one is normal stereo.
  const audio = info.streams.find((s) => s.codec_type === 'audio' && s.codec_name);
  const seconds = Number(info.format?.duration ?? video.duration) || 0;
  const hdr = ['arib-std-b67', 'smpte2084'].includes(video.color_transfer);

  /** maxrate in kbit a second; sound in kbit a second, or 0 for a silent copy. */
  const make = (name, { wide, tall, crf, maxrate, sound }, progress) =>
    ffmpeg(
      [
        ...SAFE_INPUT, '-i', input, '-map', `0:${video.index}`, ...(audio && sound ? ['-map', `0:${audio.index}`] : []),
        '-vf', [fit(wide, tall), hdr ? HDR_TO_SDR : 'format=yuv420p'].join(','), '-fpsmax', '60',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', `${crf}`, '-maxrate', `${maxrate}k`, '-bufsize', `${maxrate * 2}k`, '-pix_fmt', 'yuv420p',
        ...(audio && sound ? ['-c:a', 'aac', '-b:a', `${sound}k`, '-ac', '2'] : []),
        '-movflags', '+faststart', '-map_metadata', '-1', '-map_chapters', '-1', join(dir, name),
      ],
      seconds,
      progress,
    );
  return { video, seconds, make };
}

/** One picture out of a finished copy. JPGs store colour a little differently from HD video (bt601); without saying so,
 *  the still's reds come out darker than the clip's. */
const still = (from, at, wide, tall, to) =>
  ffmpeg(['-ss', `${at}`, '-i', from, '-frames:v', '1', '-vf', `${fit(wide, tall)}:out_color_matrix=bt601:out_range=pc,format=yuvj420p`, '-q:v', '4', '-map_metadata', '-1', to], 0, () => {});

/** The finished copy's size and length, and the original's size. */
async function about(file, video) {
  const made = await probe(file);
  const v = made.streams.find((s) => s.codec_type === 'video');
  const size = { w: v.width, h: v.height };
  return { ...size, from: upright({ w: video.width, h: video.height }, size), seconds: Math.round(Number(made.format.duration) * 10) / 10 };
}

async function clip(input, dir, progress) {
  const { video, make } = await openVideo(input, dir);
  const out = join(dir, 'clip.mp4');
  await make('clip.mp4', { wide: 1600, tall: 1080, crf: 22, maxrate: 8000, sound: 160 }, (x) => progress(x * 0.97));
  await still(out, 0, 1280, 720, join(dir, 'poster.jpg')); // shown before it plays: its first picture
  progress(1);
  return {
    files: [
      { name: 'clip.mp4', type: 'video/mp4' },
      { name: 'poster.jpg', type: 'image/jpeg' },
    ],
    ...(await about(out, video)),
  };
}

/** A show's main video ("Watch"): sharper than a clip, with a phone copy, silent loops for behind the page, its first
 *  picture, and one from the middle for the button. "extras" leaves the clip itself as it is: that's for one copied from
 *  the site, where the web copy is all there is and making it again would only lose quality. */
async function mainVideo(input, dir, progress, extras) {
  const { video, seconds, make } = await openVideo(input, dir);
  const copies = [
    ...(extras ? [] : [['clip.mp4', { wide: 1920, tall: 1080, crf: 21, maxrate: 6500, sound: 192 }]]),
    ['phone.mp4', { wide: 1080, tall: 720, crf: 24, maxrate: 4000, sound: 128 }],
    ['loop.mp4', { wide: 1920, tall: 1080, crf: 26, maxrate: 3000, sound: 0 }],
    ['loop-phone.mp4', { wide: 854, tall: 540, crf: 29, maxrate: 800, sound: 0 }],
  ];
  for (const [i, [name, how]] of copies.entries()) await make(name, how, (x) => progress(((i + x) / copies.length) * 0.98));
  const best = extras ? input : join(dir, 'clip.mp4');
  await still(best, 0, 1920, 1080, join(dir, 'first.jpg'));
  await still(best, seconds / 2, 1280, 720, join(dir, 'poster.jpg'));
  progress(1);
  return {
    files: [...copies.map(([name]) => ({ name, type: 'video/mp4' })), ...['first.jpg', 'poster.jpg'].map((name) => ({ name, type: 'image/jpeg' }))],
    ...(await about(best, video)),
  };
}

/** Makes the web copies of `input` in `dir`. `progress` is called with 0 to 1. `make` is
 *  "main" or "extras" for a show's main video. `from` in the answer is the original's size. */
export async function convert(input, dir, progress, make) {
  const kind = await sniff(input);
  if (!kind) throw new BadFile('This isn’t a photo or video BUNKER can use. Photos: JPG, HEIC, PNG or WebP. Clips: MOV or MP4.');
  if (make && kind !== 'clip') throw new BadFile('Only a clip can be the main video.');
  const r = make ? await mainVideo(input, dir, progress, make === 'extras') : await (kind === 'photo' ? photo : clip)(input, dir, progress);
  for (const f of r.files) f.size = (await stat(join(dir, f.name))).size;
  return { kind, ...r };
}
