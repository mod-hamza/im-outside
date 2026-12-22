import { extension, maxAudio } from '../src/radio/rules.js'
import { endpoint, fail } from '../src/radio/server/proxy.js'

// Cheap container and track checks on an already bounded upload. Avoid invoking
// media decoders on the server. These checks cannot prove duration or playability.
async function hasAudio(file: File, ext: NonNullable<ReturnType<typeof extension>>) {
  if (file.size < 64) return false
  const bytes = new Uint8Array(await file.arrayBuffer())
  const tags = new TextDecoder('latin1').decode(bytes)
  if (ext === 'webm') {
    return bytes[0] === 26 && bytes[1] === 69 && bytes[2] === 223 && bytes[3] === 163
      && tags.includes('webm') && /A_OPUS|A_VORBIS/.test(tags) && !/V_VP[89]|V_AV1|V_MPEG/.test(tags)
  }
  if (ext === 'ogg') {
    return tags.startsWith('OggS') && bytes[4] === 0 && tags.includes('OggS', 27)
      && /OpusHead|vorbis/.test(tags) && !tags.includes('theora')
  }
  return tags.slice(4, 8) === 'ftyp' && tags.includes('soun') && tags.includes('mdat')
    && /mp4a|Opus/.test(tags) && !tags.includes('vide')
}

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
  if (!await hasAudio(audio, ext)) return fail(415)

  const form = new FormData()
  form.append('file', audio, 'call.' + ext)
  form.append('model', 'whisper-large-v3-turbo')
  form.append('language', 'en')
  form.append('response_format', 'json')
  form.append('temperature', '0')
  return { id: headers.get('X-Turn-Id') ?? '', body: form, decode: transcript }
})
