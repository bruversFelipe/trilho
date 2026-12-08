import { useState } from 'react';
import { resetPassword, saveSession } from '../api/api.js';

/** Opened by the link in the reset e-mail (?reset=<token>). */
export default function ResetPasswordModal({ token, onDone, onCancel }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await resetPassword(token, password);
      saveSession(data);
      onDone(data.user);
    } catch (err) {
      setError(err.message || 'Nao foi possivel continuar.');
      setBusy(false);
    }
  }

  return (
    <div className="modal-overlay auth-overlay">
      <div className="modal-panel" role="dialog" aria-label="Criar senha nova">
        <div className="auth-heading">
          <h2>Criar senha nova</h2>
        </div>
        <form className="task-form" onSubmit={handleSubmit}>
          <label className="field">
            <span>Senha nova</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="pelo menos 6 caracteres"
              minLength={6}
              autoFocus
              required
            />
          </label>
          {error && <p className="auth-error">{error}</p>}
          <div className="modal-actions">
            <button type="submit" className="primary-btn" disabled={busy}>
              {busy ? 'Aguarde...' : 'Salvar e entrar'}
            </button>
          </div>
        </form>
        <button type="button" className="link-btn auth-switch" onClick={onCancel}>
          Voltar
        </button>
      </div>
    </div>
  );
}
