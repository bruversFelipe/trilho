import { useEffect, useState } from 'react';
import { getCalendar, saveCalendar, removeCalendar, syncCalendar } from '../api/api.js';

/** Connect/disconnect Google Calendar through its secret iCal link. The link is
 * write-only: the server never sends it back. */
export default function CalendarSettings({ onClose, onSynced }) {
  const [status, setStatus] = useState(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    getCalendar().then(setStatus).catch((err) => setError(err.message));
  }, []);

  async function run(action) {
    setBusy(true);
    setError('');
    try {
      await action();
      setStatus(await getCalendar());
    } catch (err) {
      setError(err.message || 'Erro ao salvar');
    } finally {
      setBusy(false);
    }
  }

  function handleConnect(e) {
    e.preventDefault();
    run(async () => {
      await saveCalendar(url.trim());
      setUrl('');
      const { changed } = await syncCalendar();
      if (changed) onSynced();
    });
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-panel"
        role="dialog"
        aria-label="Google Agenda"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Google Agenda</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>

        {status?.connected ? (
          <div className="task-form">
            <p>Google Agenda conectada.</p>
            {status.lastSyncAt && (
              <p className="calendar-note">
                Ultima atualizacao: {new Date(status.lastSyncAt).toLocaleString('pt-BR')}
              </p>
            )}
            {(error || status.lastError) && <p className="calendar-error">{error || status.lastError}</p>}
            <div className="modal-actions">
              <button type="button" className="danger-btn" disabled={busy} onClick={() => run(removeCalendar)}>
                Desconectar
              </button>
            </div>
          </div>
        ) : (
          <form className="task-form" onSubmit={handleConnect}>
            <ol className="calendar-note calendar-steps">
              <li>No Google Agenda (no computador), abra as Configuracoes.</li>
              <li>Clique na sua agenda, na lateral.</li>
              <li>Em "Integrar agenda", copie o "Endereco secreto no formato iCal".</li>
            </ol>
            <label className="field">
              <span>Endereco secreto</span>
              <input
                type="password"
                autoComplete="off"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
              />
            </label>
            {error && <p className="calendar-error">{error}</p>}
            <div className="modal-actions">
              <button type="submit" className="primary-btn" disabled={busy}>
                {busy ? 'Conectando...' : 'Conectar'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
