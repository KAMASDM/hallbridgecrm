// Model and Python dependencies are used only when producing the videos.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { writeFile, readFile, rename, mkdtemp, rm } from 'node:fs/promises'

const exec = promisify(execFile)
const narrator = fileURLToPath(new URL('./narrate.py', import.meta.url))

export async function prepareSpeech(lessons, folder) {
  const plan = lessons.map(({ id, steps }) => ({ id, chapters: steps.map(([text]) => ({ text })) }))
  const path = join(folder, 'narration.json')
  await writeFile(path, JSON.stringify(plan))
  await exec(process.env.TUTORIAL_PYTHON || 'python3', [narrator, path, folder])
}

export async function revoice(lessons, folder, out) {
  const catalogue = JSON.parse(await readFile('src/tutorialCatalogue.json', 'utf8'))
  const work = await mkdtemp(join(out, '.voice-'))
  try {
    for (const lesson of lessons) {
      const prior = catalogue.find((l) => l.id === lesson.id)
      if (
        !prior ||
        prior.chapters.length !== lesson.steps.length ||
        prior.chapters.some((c, i) => c.text !== lesson.steps[i][0])
      ) {
        throw Error('Record the changed script before replacing narration: ' + lesson.id)
      }
      const source = join(out, lesson.id + '.mp4')
      const input = ['-i', source]
      const filters = []
      let frames = 0,
        vtt = 'WEBVTT\n\n'
      const timestamp = (frame) =>
        new Date(Math.round((frame * 1000) / 12)).toISOString().slice(11, 23)
      for (const [i, chapter] of prior.chapters.entries()) {
        const wav = join(folder, lesson.id, i + '.wav')
        const duration = Number(
          (
            await exec('ffprobe', [
              '-v',
              'error',
              '-show_entries',
              'format=duration',
              '-of',
              'csv=p=0',
              wav,
            ])
          ).stdout,
        )
        if (!Number.isFinite(duration) || duration <= 0) throw Error('Invalid narration: ' + wav)
        const count = Math.ceil((duration + 0.35) * 12)
        const start = Math.round(chapter.start * 12)
        const end = Math.round((prior.chapters[i + 1]?.start ?? prior.duration) * 12)
        const scale = Math.min(1, count / (end - start))
        input.push('-i', wav)
        const video = `[0:v]trim=start_frame=${start}:end_frame=${end},setpts=(PTS-STARTPTS)*${scale},fps=12,tpad=stop_mode=clone:stop_duration=${count / 12},trim=end_frame=${count}[v${i}]`
        const audio = `[${i + 1}:a]aresample=24000,apad,atrim=end_sample=${count * 2000},asetpts=PTS-STARTPTS[a${i}]`
        filters.push(video, audio)
        vtt +=
          timestamp(frames) + ' --> ' + timestamp(frames + count) + '\n' + chapter.text + '\n\n'
        frames += count
      }
      filters.push(
        prior.chapters.map((_, i) => '[v' + i + '][a' + i + ']').join('') +
          'concat=n=' +
          prior.chapters.length +
          ':v=1:a=1[v][a]',
      )
      const videoOut = join(work, lesson.id + '.mp4')
      await exec('ffmpeg', [
        '-v',
        'error',
        '-y',
        ...input,
        '-filter_complex_threads',
        '2',
        '-filter_complex',
        filters.join(';'),
        '-map',
        '[v]',
        '-map',
        '[a]',
        '-c:v',
        'libx264',
        '-threads',
        '2',
        '-preset',
        'veryfast',
        '-crf',
        '19',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '80k',
        '-movflags',
        '+faststart',
        videoOut,
      ])
      const metadata = JSON.parse(
        (
          await exec('ffprobe', [
            '-v',
            'error',
            '-show_entries',
            'stream=codec_type,duration,nb_frames',
            '-of',
            'json',
            videoOut,
          ])
        ).stdout,
      ).streams
      if (
        Number(metadata.find((s) => s.codec_type === 'video')?.nb_frames) !== frames ||
        Math.abs(Number(metadata.find((s) => s.codec_type === 'audio')?.duration) - frames / 12) >
          0.06
      )
        throw Error('Timing mismatch: ' + lesson.id)
      await writeFile(join(work, lesson.id + '.vtt'), vtt)
      console.log('Revoiced ' + lesson.id)
    }
    for (const lesson of lessons) {
      for (const extension of ['.mp4', '.vtt']) {
        const name = lesson.id + extension
        await rename(join(work, name), join(out, name))
      }
    }
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}
