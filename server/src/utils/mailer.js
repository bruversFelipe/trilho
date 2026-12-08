// Transactional e-mail through Resend's HTTP API.
const FROM = 'Trilho <nao-responda@trilho.me>';

export async function sendResetEmail({ to, name, link }, fetchImpl = fetch) {
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_SECRET}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: FROM,
      to: [to],
      subject: 'Redefinir sua senha do Trilho',
      // Plain text, so the name needs no escaping.
      text: `Oi, ${name}!\n\nPara criar uma senha nova, abra este link:\n${link}\n\nEle vale por 1 hora e funciona uma vez. Se não foi você que pediu, ignore este e-mail.`,
    }),
    signal: AbortSignal.timeout(8000),
  });
  // Status only: the response body is not ours to log.
  if (!res.ok) throw new Error(`Falha ao enviar e-mail (${res.status})`);
}
