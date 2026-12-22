// Server-only boundary. The browser always has the local controls.
export default function interpret() {
  return Response.json({ status: 'local' }, { status: 503 })
}
