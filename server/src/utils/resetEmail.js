// HTML of the password reset e-mail. E-mail clients only handle tables and inline
// styles, and Gmail drops SVG: the logo is a PNG served by the site.
const LOGO = 'https://trilho.me/logo-email.png';
const FONT = "Inter,-apple-system,'Segoe UI',Roboto,Arial,sans-serif";

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function resetEmailHtml({ name, link }) {
  const href = escapeHtml(link);
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Redefinir sua senha do Trilho</title>
</head>
<body style="margin:0;padding:0;background:#fafafa;">
<div style="display:none;max-height:0;overflow:hidden;">O link para criar sua senha nova vale por 1 hora.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fafafa;">
<tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;font-family:${FONT};color:#1c1917;">
    <tr><td align="center" style="padding:32px 32px 0;">
      <img src="${LOGO}" width="48" height="48" alt="" style="display:block;border:0;">
      <div style="margin-top:8px;font-size:13px;font-weight:700;letter-spacing:4px;color:#78716c;">TRILHO</div>
    </td></tr>
    <tr><td align="center" style="padding:24px 32px 0;">
      <h1 style="margin:0;font-size:22px;line-height:1.3;">Criar uma senha nova</h1>
      <p style="margin:12px 0 0;font-size:15px;line-height:1.6;color:#57534e;">Oi, ${escapeHtml(name)}! Recebemos um pedido para redefinir a senha da sua conta.</p>
    </td></tr>
    <tr><td align="center" style="padding:24px 32px 0;">
      <a href="${href}" style="display:inline-block;background:#1c1917;color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 28px;border-radius:10px;">Redefinir senha</a>
    </td></tr>
    <tr><td align="center" style="padding:20px 32px 32px;">
      <p style="margin:0;font-size:13px;line-height:1.6;color:#78716c;">O link vale por 1 hora e funciona uma vez. Se não foi você que pediu, ignore este e-mail: sua senha continua a mesma.</p>
      <p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#a8a29e;word-break:break-all;">Se o botão não funcionar, copie este endereço:<br><a href="${href}" style="color:#6366f1;">${href}</a></p>
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}
