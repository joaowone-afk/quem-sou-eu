// Servidor que imita a API de IA, só para testes. O jogo nunca o usa.
import { createServer } from 'node:http';
export async function mockApi(respond) {
  const calls = [];
  const server = createServer(async (req, res) => {
    let body = ''; for await (const c of req) body += c;
    const call = { url: req.url, headers: req.headers, body: JSON.parse(body) };
    calls.push(call);
    const r = respond(call, calls.length);
    res.writeHead(r.status ?? 200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(r.json ?? { id: 'msg_1', type: 'message', role: 'assistant', model: call.body.model, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, stop_reason: r.stop ?? 'end_turn', content: r.stop === 'refusal' ? [] : [{ type: 'text', text: typeof r.text === 'string' ? r.text : JSON.stringify(r.text) }] }));
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  return { url: `http://127.0.0.1:${server.address().port}`, calls, close: () => server.close() };
}
