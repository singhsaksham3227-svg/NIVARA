// =============================================================================
// AI Settings & Provider Configuration Modal — "Precision Operations"
// Dynamic Model Discovery from Provider API (Zero Hardcoded Models)
// =============================================================================

import React from 'react';
import {
  X,
  RefreshCw,
  Lock,
  ExternalLink,
} from 'lucide-react';
import {
  getRocketRideProviderType,
  setRocketRideProviderType,
  ProviderType,
} from '../../services/rocketride';
import { ModelInfo } from '../../services/ai/groqService';

interface AiSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AiSettingsModal: React.FC<AiSettingsModalProps> = ({ isOpen, onClose }) => {
  const [currentMode, setCurrentMode] = React.useState<ProviderType>(getRocketRideProviderType());
  const [apiKey, setApiKey] = React.useState('');
  const [maskedKey, setMaskedKey] = React.useState<string | null>(null);
  const [configured, setConfigured] = React.useState(false);

  // Dynamic models state
  const [models, setModels] = React.useState<ModelInfo[]>([]);
  const [modelsLoading, setModelsLoading] = React.useState(false);
  const [modelError, setModelError] = React.useState<string | null>(null);
  const [qwenAvailable, setQwenAvailable] = React.useState(false);

  // Selected model IDs
  const [selectedModel, setSelectedModel] = React.useState<string>('');
  const [selectedVisionModel, setSelectedVisionModel] = React.useState<string>('');

  const [testing, setTesting] = React.useState(false);
  const [testResult, setTestResult] = React.useState<{ success: boolean; message: string; modelUsed?: string } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [saveSuccess, setSaveSuccess] = React.useState(false);

  const fetchLiveModels = React.useCallback(async (keyOverride?: string) => {
    setModelsLoading(true);
    setModelError(null);
    try {
      let res: Response;
      if (keyOverride && keyOverride.trim()) {
        res = await fetch('/api/ai/models/fetch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apiKey: keyOverride.trim() }),
        });
      } else {
        res = await fetch('/api/ai/models');
      }

      const data = await res.json();
      if (data.success && Array.isArray(data.models)) {
        setModels(data.models);
        setModelError(null);
        setConfigured(true);

        const hasQwen = data.models.some((m: ModelInfo) => m.isPreferredQwen);
        setQwenAvailable(hasQwen);

        if (data.selectedModel) {
          setSelectedModel(data.selectedModel);
        } else if (data.models.length > 0) {
          const textCandidate = data.models.find((m: ModelInfo) => m.capabilities.supportsText && !m.capabilities.supportsVision) || data.models[0];
          setSelectedModel(textCandidate.id);
        }

        if (data.selectedVisionModel) {
          setSelectedVisionModel(data.selectedVisionModel);
        } else {
          const qwenCandidate = data.models.find((m: ModelInfo) => m.isPreferredQwen);
          const visionCandidate = qwenCandidate || data.models.find((m: ModelInfo) => m.capabilities.supportsVision);
          setSelectedVisionModel(visionCandidate ? visionCandidate.id : '');
        }
      } else {
        setModels([]);
        setModelError(data.message || data.error || 'Unable to retrieve available models');
        if (data.error === 'GROQ_API_KEY_MISSING') {
          setConfigured(false);
        }
      }
    } catch (err: any) {
      setModels([]);
      setModelError(err.message || 'Unable to retrieve available models');
    } finally {
      setModelsLoading(false);
    }
  }, []);

  const fetchStatus = React.useCallback(async () => {
    try {
      const res = await fetch('/api/ai/status');
      if (res.ok) {
        const data = await res.json();
        setConfigured(Boolean(data.configured));
        if (data.maskedKey) setMaskedKey(data.maskedKey);
        if (data.model) setSelectedModel(data.model);
        if (data.visionModel) setSelectedVisionModel(data.visionModel);

        if (data.configured) {
          fetchLiveModels();
        }
      }
    } catch {
      // ignore
    }
  }, [fetchLiveModels]);

  React.useEffect(() => {
    if (isOpen) {
      setCurrentMode(getRocketRideProviderType());
      fetchStatus();
      setTestResult(null);
      setSaveSuccess(false);
      setModelError(null);
    }
  }, [isOpen, fetchStatus]);

  if (!isOpen) return null;

  const handleValidateAndFetchModels = async () => {
    if (!apiKey.trim() && !maskedKey) {
      setModelError('Please enter a Groq API key to discover models.');
      return;
    }
    await fetchLiveModels(apiKey.trim() || undefined);
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/ai/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: apiKey.trim() || undefined,
          model: selectedModel || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setTestResult({
          success: true,
          message: `Connected successfully. Model active: ${data.modelUsed}`,
          modelUsed: data.modelUsed,
        });
      } else {
        setTestResult({
          success: false,
          message: data.message || data.error || 'Connection check failed.',
        });
      }
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'Network error while testing connection.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);
    try {
      const res = await fetch('/api/ai/configure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: apiKey.trim() || undefined,
          model: selectedModel || undefined,
          visionModel: selectedVisionModel || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setConfigured(Boolean(data.configured));
        if (data.maskedKey) setMaskedKey(data.maskedKey);
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  const handleModeChange = (mode: ProviderType) => {
    setCurrentMode(mode);
    setRocketRideProviderType(mode);
  };

  // Filter models dynamically based on capabilities
  const visionModels = models.filter((m) => m.capabilities.supportsVision);
  const textModels = models.filter((m) => m.capabilities.supportsText);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-content"
        style={{ maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="card-header">
          <div>
            <span className="card-title">AI Engine & Provider Configuration</span>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              Discover real models dynamically from provider API using credentials
            </div>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Mode Selector */}
          <div>
            <label className="form-label">Execution Mode</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              {/* Option 1: Development Mode */}
              <div
                onClick={() => handleModeChange('mock')}
                style={{
                  border: `1px solid ${currentMode === 'mock' ? 'var(--primary)' : 'var(--border)'}`,
                  backgroundColor: currentMode === 'mock' ? 'var(--primary-subtle)' : 'var(--surface-subtle)',
                  borderRadius: '8px',
                  padding: '14px',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 650, color: 'var(--text-primary)' }}>
                    DEVELOPMENT MODE
                  </span>
                  <span className="badge badge-neutral">LOCAL</span>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0 }}>
                  Deterministic heuristic simulation. No API key or cloud network required.
                </p>
              </div>

              {/* Option 2: Cloud Inference */}
              <div
                onClick={() => handleModeChange('real')}
                style={{
                  border: `1px solid ${currentMode === 'real' ? 'var(--success)' : 'var(--border)'}`,
                  backgroundColor: currentMode === 'real' ? 'var(--success-subtle)' : 'var(--surface-subtle)',
                  borderRadius: '8px',
                  padding: '14px',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '13px', fontWeight: 650, color: 'var(--text-primary)' }}>
                    CLOUD INFERENCE
                  </span>
                  <span className={`badge ${configured ? 'badge-success' : 'badge-warning'}`}>
                    {configured ? 'READY' : 'KEY NEEDED'}
                  </span>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0 }}>
                  Live multi-modal vision and reasoning powered by Groq Cloud inference.
                </p>
              </div>
            </div>
          </div>

          {/* Credentials Form */}
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div className="form-group">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label className="form-label" style={{ margin: 0 }}>Groq API Key</label>
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: '12px', color: 'var(--primary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}
                >
                  <span>Get Groq Key</span>
                  <ExternalLink size={11} />
                </a>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Lock size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    type="password"
                    className="form-input mono"
                    style={{ paddingLeft: '28px', fontSize: '12px' }}
                    placeholder={maskedKey || 'gsk_••••••••••••••••••••••••'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleValidateAndFetchModels}
                  disabled={modelsLoading}
                >
                  {modelsLoading ? <RefreshCw size={13} className="spin" /> : 'Fetch Models'}
                </button>
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                Key is sent to the backend to discover real available models. Never bundled into client builds.
              </div>
            </div>

            {/* Error Notification */}
            {modelError && (
              <div style={{ padding: '10px 12px', backgroundColor: 'var(--danger-subtle)', border: '1px solid #FECACA', borderRadius: '6px', fontSize: '12px', color: 'var(--danger)' }}>
                <div style={{ fontWeight: 600 }}>Unable to retrieve available models</div>
                <div style={{ marginTop: '2px' }}>{modelError}</div>
              </div>
            )}

            {/* Dynamic Model Dropdowns (When models exist) */}
            {models.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '14px', backgroundColor: 'var(--surface-subtle)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                {/* Vision Model Dropdown */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">
                    IMAGE MODEL (Vision & Document OCR)
                  </label>
                  {visionModels.length > 0 ? (
                    <select
                      className="form-select mono"
                      value={selectedVisionModel}
                      onChange={(e) => setSelectedVisionModel(e.target.value)}
                      style={{ fontSize: '12px' }}
                    >
                      {visionModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.displayName || m.id} {m.contextWindow ? `(${Math.round(m.contextWindow / 1024)}k ctx)` : ''}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div style={{ padding: '8px 12px', backgroundColor: 'var(--warning-subtle)', border: '1px solid var(--border)', borderRadius: '6px', fontSize: '12px', color: 'var(--warning)' }}>
                      No compatible vision models available.
                    </div>
                  )}

                  {!qwenAvailable && (
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                      Qwen 3.6 27B is not available from this provider. Using compatible model: <strong className="mono">{selectedVisionModel}</strong>
                    </div>
                  )}
                </div>

                {/* Reasoning Model Dropdown */}
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">
                    REASONING MODEL (Cross-Examination & Adjudication)
                  </label>
                  <select
                    className="form-select mono"
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    style={{ fontSize: '12px' }}
                  >
                    {textModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.displayName || m.id} {m.contextWindow ? `(${Math.round(m.contextWindow / 1024)}k ctx)` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Test Connection Banner */}
            {testResult && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  backgroundColor: testResult.success ? 'var(--success-subtle)' : 'var(--danger-subtle)',
                  border: `1px solid ${testResult.success ? '#A7F3D0' : '#FECACA'}`,
                  color: testResult.success ? 'var(--success)' : 'var(--danger)',
                }}
              >
                <div style={{ fontWeight: 600 }}>{testResult.success ? '✓ Connection Verified' : '✕ Connection Test Failed'}</div>
                <div style={{ marginTop: '2px' }}>{testResult.message}</div>
              </div>
            )}

            {saveSuccess && (
              <div style={{ padding: '10px 12px', backgroundColor: 'var(--success-subtle)', border: '1px solid #A7F3D0', borderRadius: '6px', color: 'var(--success)', fontSize: '12px' }}>
                ✓ Configuration and selected models saved successfully.
              </div>
            )}

            {/* Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleTestConnection}
                disabled={testing}
              >
                {testing ? <RefreshCw size={12} className="spin" /> : 'Test Connection'}
              </button>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  {saving ? 'Saving...' : 'Save & Apply'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
