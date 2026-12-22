import { extension, maxAudio } from '../src/radio/rules.js'
import { endpoint, fail } from '../src/radio/server/proxy.js'

const signatures = { webm: [26, 69, 223, 163], ogg: [79, 103, 103, 83], mp4: [102, 116, 121, 112] }

function transcript(result: unknown) {
  if (!result || typeof result !== 'object' || !('text' in result) || typeof result.text !== 'string') return null
  const text = result.text.trim().replace(/\s+/g, ' ')
  return text && text.length <= 140 ? { text } : null
}

export const POST = endpoint('audio/transcriptions', 'multipart/form-data', maxAudio + 2048, async (body, headers) => {
  const data = await body.formData()
  const audio = data.get('audio')
  if (!(audio instanceof File) || [...data.keys()].length !== 1 || !audio.size) return fail(400)
  if (audio.size > maxAudio) return fail(413)
  const ext = extension(audio.type)
  if (!ext || !audio.name.toLowerCase().endsWith('.' + ext)) return fail(415)
  const bytes = new Uint8Array(await audio.slice(0, 8).arrayBuffer())
  const offset = ext === 'mp4' ? 4 : 0 // MP4's ftyp follows the box length.
  if (!signatures[ext].every((byte, i) => bytes[i + offset] === byte)) return fail(415)

  const form = new FormData()
  form.append('file', audio, 'call.' + ext)
  form.append('model', 'whisper-large-v3-turbo')
  form.append('language', 'en')
  form.append('response_format', 'json')
  form.append('temperature', '0')
  return { id: headers.get('X-Turn-Id') ?? '', body: form, decode: transcript }
})
