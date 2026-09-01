// =============================================================================
// Nivara Image Model Dynamic Selector Component
// Meets exact specification: Qwen 3.6 27B preferred, handles all states
// =============================================================================

import React from 'react';
import { Eye, RefreshCw, AlertTriangle } from 'lucide-react';
import { ModelInfo } from '../../services/ai/groqService';

interface ImageModelSelectorProps {
  selectedModel: string;
  onModelSelect: (modelId: string) => void;
  onOpenSettings?: () => void;
  compact?: boolean;
}

export const ImageModelSelector: React.FC<ImageModelSelectorProps> = ({
  selectedModel,
  onModelSelect,
  onOpenSettings,
}) => {
  const [models, setModels] = React.useState<ModelInfo[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [apiKeyMissing, setApiKeyMissing] = React.useState(false);
  const [qwenAvailable, setQwenAvailable] = React.useState(false);

  const fetchModels = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    setApiKeyMissing(false);

    try {
      const res = await fetch('/api/ai/models');
      const data = await res.json();

      if (data.error === 'GROQ_API_KEY_MISSING') {
        setApiKeyMissing(true);
        setModels([]);
        return;
      }

      if (!data.success) {
        setError(data.message || data.error || 'Unable to retrieve available models');
        setModels([]);
        return;
      }

      const returnedModels: ModelInfo[] = Array.isArray(data.models) ? data.models : [];
      setModels(returnedModels);

      const hasQwen = returnedModels.some((m) => m.isPreferredQwen);
      setQwenAvailable(hasQwen);

      // Vision models
      const visionList = returnedModels.filter((m) => m.capabilities.supportsVision);

      if (visionList.length > 0) {
        if (!selectedModel || !visionList.some((m) => m.id === selectedModel)) {
          const qwenModel = visionList.find((m) => m.isPreferredQwen);
          const chosen = qwenModel ? qwenModel.id : visionList[0].id;
          onModelSelect(chosen);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load models');
      setModels([]);
    } finally {
      setLoading(false);
    }
  }, [selectedModel, onModelSelect]);

  React.useEffect(() => {
    fetchModels();
  }, []);

  const visionModels = models.filter((m) => m.capabilities.supportsVision);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
      <label
        style={{
          fontSize: '11px',
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          color: 'var(--text-secondary)',
          display: 'flex',
          alignItems: 'center',
          gap: '5px',
        }}
      >
        <Eye size={12} color="var(--primary)" />
        <span>IMAGE MODEL</span>
      </label>

      {/* State 1: Loading */}
      {loading && (
        <div
          style={{
            height: '38px',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            backgroundColor: 'var(--surface-subtle)',
            padding: '0 12px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '13px',
            color: 'var(--text-muted)',
          }}
        >
          <RefreshCw size={13} className="spin" />
          <span>[ Loading models... ]</span>
        </div>
      )}

      {/* State 2: API Key Missing */}
      {!loading && apiKeyMissing && (
        <div
          onClick={onOpenSettings}
          style={{
            height: '38px',
            border: '1px dashed var(--border-strong)',
            borderRadius: '6px',
            backgroundColor: 'var(--surface-subtle)',
            padding: '0 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '13px',
            color: 'var(--primary)',
            cursor: onOpenSettings ? 'pointer' : 'default',
            fontWeight: 500,
          }}
        >
          <span>[ Configure AI provider ]</span>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>API key required →</span>
        </div>
      )}

      {/* State 3: Request Error */}
      {!loading && !apiKeyMissing && error && (
        <div
          style={{
            border: '1px solid #FECACA',
            borderRadius: '6px',
            backgroundColor: 'var(--danger-subtle)',
            padding: '8px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '13px',
            color: 'var(--danger)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertTriangle size={14} />
            <span>[ Unable to load models ]</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={fetchModels}
            style={{ padding: '2px 8px', fontSize: '11px', height: '26px' }}
          >
            Retry
          </button>
        </div>
      )}

      {/* State 4: No Vision Models Available */}
      {!loading && !apiKeyMissing && !error && models.length > 0 && visionModels.length === 0 && (
        <div
          style={{
            height: '38px',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            backgroundColor: 'var(--warning-subtle)',
            padding: '0 12px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '12px',
            color: 'var(--warning)',
            fontWeight: 500,
          }}
        >
          <AlertTriangle size={13} />
          <span>No compatible vision models available.</span>
        </div>
      )}

      {/* State 5: Populated Dynamic Select */}
      {!loading && !apiKeyMissing && !error && visionModels.length > 0 && (
        <div>
          <div style={{ position: 'relative' }}>
            <select
              className="form-select mono"
              value={selectedModel}
              onChange={(e) => onModelSelect(e.target.value)}
              style={{
                fontSize: '13px',
                paddingRight: '28px',
                height: '38px',
                cursor: 'pointer',
              }}
            >
              {visionModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName || m.id} {m.contextWindow ? `(${Math.round(m.contextWindow / 1024)}k ctx)` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Subtext info */}
          <div
            style={{
              fontSize: '11px',
              color: 'var(--text-muted)',
              marginTop: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>Vision-capable model · Provider: Groq Cloud</span>
            <span style={{ color: 'var(--success)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--success)' }}></span>
              Connected
            </span>
          </div>

          {/* Qwen 3.6 27B availability notice */}
          {!qwenAvailable && (
            <div
              style={{
                marginTop: '4px',
                fontSize: '11px',
                color: 'var(--text-muted)',
                backgroundColor: 'var(--surface-subtle)',
                border: '1px solid var(--border)',
                borderRadius: '4px',
                padding: '4px 8px',
              }}
            >
              Qwen 3.6 27B is not available from this provider. Using available compatible model:{' '}
              <strong className="mono">{selectedModel}</strong>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
