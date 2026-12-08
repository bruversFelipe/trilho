import { useState } from 'react';
import { updateMe } from '../api/api.js';

/** Blocks the app until an account created before e-mails existed has one. */
export default function CompleteAccountModal({ account, onSaved, onLogout }) {
  const [name, setName] = useState(account.name);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      onSaved(await updateMe({ name, email }));
    } catch (err) {
      setError(err.message || 'Erro ao salvar');
      setBusy(false);
    }
  }

  return (
    <div className="modal-overlay auth-overlay">
      <div className="modal-panel" role="dialog" aria-label="Atualize sua conta">
        <div className="auth-heading">
          <h2>Atualize sua conta</h2>
          <p className="auth-subtitle">Adicione um e-mail para recuperar a senha se precisar.</p>
        </div>

        <form className="task-form" onSubmit={handleSubmit}>
          <label className="field">
            <span>Nome</span>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
          </label>

          <div className="slug-preview">
            <span className="slug-preview-label">Seu usuario</span>
            <span className="slug-preview-value">@{account.username}</span>
            <span className="slug-preview-note">Voce ainda pode entrar com ele, e agora com seu e-mail tambem.</span>
          </div>

          <label className="field">
            <span>E-mail</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              autoFocus
              required
            />
          </label>

          {error && <p className="auth-error">{error}</p>}

          <div className="modal-actions">
            <button type="submit" className="primary-btn" disabled={busy}>
              {busy ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>

        <button type="button" className="link-btn auth-switch" onClick={onLogout}>
          Sair
        </button>
      </div>
    </div>
  );
}
