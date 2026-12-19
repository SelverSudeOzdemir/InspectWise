export async function readBatch<T>(
  stream: ReadableStream<Uint8Array<ArrayBuffer>>,
  accept: (rows: T[]) => void,
) {
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  const rows: T[] = [];
  while (true) {
    const piece = await reader.read();
    if (piece.done) break;
    buffer += piece.value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) if (line) rows.push(JSON.parse(line));
    if (rows.length) accept([...rows]);
  }
  if (buffer.trim() || rows.length !== 20) throw Error("Eksik mikro parti");
}
