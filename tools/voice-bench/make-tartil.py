"""Tartil recordings for the follow bench (docs/DECISIONS.md, D79): slow recitation with long
pauses, made from the bench's own recordings. Each verse is slowed with ffmpeg's `atempo` (it keeps
the pitch: the bench's tempo variants of D70 use it), and 2 to 4 s of room quiet go between verses.
The verse times and the words' reference times follow, so the follow bench scores them as any other
recording.

Nothing it writes may enter the repository: run it with an output directory outside it.

    python3 -I tools/voice-bench/make-tartil.py <streams dir> <refs.json> <out dir> <cond> <stream>...

<streams dir> holds `manifest.json` and `clean/<stream>.wav` (prepare-clips.py); <refs.json> the
reference times of the follow bench. Writes in <out dir>: `audio/<stream>~tartil.wav`,
`manifest.json` (the input's streams, plus the new ones), `refs.json` (likewise) and
`jobs-<cond>.jsonl`. A stream without verse times (the ordinary readers) is cut midway between the
reference times of the last word of a verse and the first of the next.
"""
import json
import os
import random
import struct
import subprocess
import sys

SAMPLE_RATE = 16000
BYTES_PER_SECOND = 2 * SAMPLE_RATE
TEMPO = 0.7
PAUSES_S = [2.0, 3.0, 4.0, 2.5, 3.5]
#: The room's quiet between verses: a faint noise, never digital silence.
QUIET_AMPLITUDE = 20
SEED = 3


def read_pcm(path):
    raw = open(path, 'rb').read()
    at = raw.find(b'data')
    size = struct.unpack('<I', raw[at + 4:at + 8])[0]
    return raw[at + 8:at + 8 + size]


def write_wav(path, pcm):
    header = (b'RIFF' + struct.pack('<I', 36 + len(pcm)) + b'WAVEfmt ' +
              struct.pack('<IHHIIHH', 16, 1, 1, SAMPLE_RATE, BYTES_PER_SECOND, 2, 16) +
              b'data' + struct.pack('<I', len(pcm)))
    with open(path, 'wb') as out:
        out.write(header + pcm)


def cut(pcm, start_s, end_s):
    return pcm[int(round(start_s * SAMPLE_RATE)) * 2:int(round(end_s * SAMPLE_RATE)) * 2]


def quiet(seconds, rng):
    count = int(seconds * SAMPLE_RATE)
    return b''.join(struct.pack('<h', rng.randint(-QUIET_AMPLITUDE, QUIET_AMPLITUDE))
                    for _ in range(count))


def slowed(pcm, work, name):
    source, target = os.path.join(work, f'{name}-in.wav'), os.path.join(work, f'{name}-out.wav')
    write_wav(source, pcm)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', source, '-filter:a',
                    f'atempo={TEMPO}', '-ar', str(SAMPLE_RATE), '-ac', '1', '-c:a', 'pcm_s16le',
                    target], check=True)
    result = read_pcm(target)
    os.remove(source)
    os.remove(target)
    return result


def verse_bounds(stream, words):
    """Where each verse starts and ends in the recording (s)."""
    verses = stream['verses']
    if all(v['start'] is not None and v['end'] is not None for v in verses):
        return [(v['start'], v['end']) for v in verses]
    keys = [f"{v['surah']}:{v['verse']}" for v in verses]
    edges = [0.0] + [(words[keys[i]][-1][1] + words[keys[i + 1]][0][0]) / 2
                     for i in range(len(keys) - 1)] + [stream['seconds']]
    return list(zip(edges[:-1], edges[1:]))


def main():
    streams_dir, refs_file, out_dir, cond, names = (sys.argv[1], sys.argv[2], sys.argv[3],
                                                    sys.argv[4], sys.argv[5:])
    repo = os.path.realpath(os.path.join(os.path.dirname(__file__), '..', '..'))
    if os.path.realpath(out_dir).startswith(repo):
        sys.exit('refusing to write audio inside the repository')
    audio_dir = os.path.join(out_dir, 'audio')
    os.makedirs(audio_dir, exist_ok=True)
    manifest = json.load(open(os.path.join(streams_dir, 'manifest.json')))
    by_id = {s['id']: s for s in manifest['streams']}
    refs = json.load(open(refs_file))
    rng = random.Random(SEED)
    jobs = []
    for k, name in enumerate(names):
        stream, words = by_id[name], refs[name]
        pcm = read_pcm(os.path.join(streams_dir, 'clean', f'{name}.wav'))
        new_id = f'{name}~tartil'
        out, verses, new_words = b'', [], {}
        for i, (verse, (start, end)) in enumerate(zip(stream['verses'],
                                                      verse_bounds(stream, words))):
            if i > 0:
                out += quiet(PAUSES_S[(k + i) % len(PAUSES_S)], rng)
            at = len(out) / BYTES_PER_SECOND
            out += slowed(cut(pcm, start, end), audio_dir, f'{name}-{i}')
            verses.append({'surah': verse['surah'], 'verse': verse['verse'], 'start': at,
                           'end': len(out) / BYTES_PER_SECOND})
            key = f"{verse['surah']}:{verse['verse']}"
            if key in words:
                new_words[key] = [[round((t0 - start) / TEMPO + at, 3),
                                   round((t1 - start) / TEMPO + at, 3)] for t0, t1 in words[key]]
        wav = os.path.join(audio_dir, f'{new_id}.wav')
        write_wav(wav, out)
        refs[new_id] = new_words
        matched = refs.get('__matched', {})
        if name in matched:
            matched[new_id] = matched[name]
        manifest['streams'].append({**stream, 'id': new_id,
                                    'seconds': len(out) / BYTES_PER_SECOND, 'verses': verses})
        jobs.append({'id': f'{new_id}|{cond}', 'stream': new_id, 'wav': wav, 'cond': cond,
                     'category': 'decent' if stream['professional'] else 'phone',
                     'tempo': 1.0, 'edit': {'kind': 'orig'}})
        print(new_id, round(len(out) / BYTES_PER_SECOND, 1), 's')
    json.dump(manifest, open(os.path.join(out_dir, 'manifest.json'), 'w'))
    json.dump(refs, open(os.path.join(out_dir, 'refs.json'), 'w'))
    with open(os.path.join(out_dir, f'jobs-{cond}.jsonl'), 'w') as out:
        out.write(''.join(json.dumps(job) + '\n' for job in jobs))


if __name__ == '__main__':
    main()
