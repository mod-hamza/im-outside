import { hear } from '../radio'
import { extension, maxAudio } from '../radio/rules'

type Stage = 'permission' | 'recording' | 'sending'
type Result = { text: string | null; networkMs: number }

const formats = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg']

/** One explicit recording. Stop finishes the clip, abort discards it at any stage. */
export function capture(signal: AbortSignal, status: (stage: Stage) => void) {
  let stream: MediaStream | undefined
  let recorder: MediaRecorder | undefined
  let timer: ReturnType<typeof setTimeout>
  let stopped = false
  let done = false
  let sentAt: number | undefined
  const chunks: Blob[] = []
  let size = 0

  let resolve!: (value: Result) => void
  const result = new Promise<Result>(accept => { resolve = accept })

  function release() {
    stream?.getTracks().forEach(track => track.stop())
    stream = undefined
  }

  function finish(text: string | null) {
    if (done) return
    done = true
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
    release()
    chunks.length = 0
    if (recorder) {
      recorder.ondataavailable = recorder.onstop = recorder.onerror = null
      recorder = undefined
    }
    resolve({ text, networkMs: sentAt === undefined ? 0 : performance.now() - sentAt })
  }

  function cancel() { finish(null) }

  // MediaRecorder queues final data and stop asynchronously. A cancelled or
  // interrupted recording must never be mistaken for a completed clip.
  function stop() {
    if (done || stopped) return
    if (recorder?.state !== 'recording') return cancel()
    stopped = true
    clearTimeout(timer)
    timer = setTimeout(cancel, 1000)
    try {
      recorder.stop()
      release()
    } catch { cancel() }
  }

  async function send() {
    if (done || !stopped || !recorder || !size) return cancel()
    clearTimeout(timer)
    try {
      const type = chunks[0].type || recorder.mimeType
      if (!extension(type)) return cancel()
      const clip = new Blob(chunks, { type })
      chunks.length = 0
      status('sending')
      if (done) return
      sentAt = performance.now()
      finish(await hear(clip, signal))
    } catch { cancel() }
  }

  async function begin() {
    if (signal.aborted || globalThis.isSecureContext === false ||
        globalThis.location?.hostname.endsWith('.github.io') ||
        !globalThis.navigator?.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === 'undefined') return cancel()
    const mimeType = formats.find(type => MediaRecorder.isTypeSupported(type))
    if (!mimeType) return cancel()

    signal.addEventListener('abort', cancel, { once: true })
    timer = setTimeout(cancel, 10_000)
    status('permission')
    if (done) return
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    // Browser permission requests cannot be aborted. Release even a late grant.
    if (done) return release()
    clearTimeout(timer)
    if (!stream.getAudioTracks().some(track => track.readyState === 'live')) return cancel()
    recorder = new MediaRecorder(stream, { mimeType })
    recorder.onerror = cancel
    recorder.ondataavailable = ({ data }) => {
      size += data.size
      if (size > maxAudio) return cancel()
      if (data.size) chunks.push(data)
    }
    recorder.onstop = send
    recorder.start()
    timer = setTimeout(stop, 5000)
    status('recording')
  }

  begin().catch(cancel)
  return { stop, result }
}
