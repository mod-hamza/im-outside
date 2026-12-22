export default function hear() {
  return Response.json({ status: 'local' }, { status: 503 })
}
