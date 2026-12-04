import { config } from '../config.js';
import { translateQueryForRetrieval } from './multilingualEngine.js';

export function createSpeechOrchestrator({
  bhashiniAdapter = null,
  browserSttAvailable = false,
  browserTtsAvailable = false,
} = {}) {
  const bhashiniConfigured = Boolean(
    typeof bhashiniAdapter === 'function' || (config.bhashiniApiKey && config.bhashiniUserId)
  );

  return {
    id: 'haq_modular_speech_orchestrator',

    getCapabilities() {
      return {
        adapters: {
          browser_web_speech: { stt: browserSttAvailable, tts: browserTtsAvailable },
          bhashini_ulca: { configured: bhashiniConfigured },
          typed_fallback: { always_available: true },
        },
        stores_voice_recordings: false,
        default_fallback: 'typed_input',
      };
    },

    async transcribe({ audioBase64 = '', audioBytes = 0, language = 'hi' } = {}) {
      const byteSize = audioBytes || Buffer.byteLength(String(audioBase64 || ''), 'utf8');
      if (byteSize === 0 && typeof bhashiniAdapter !== 'function') {
        return {
          ok: false,
          adapter_used: 'typed_fallback',
          fallback_mode: 'typed_input',
          voice_recording_stored: false,
          language,
          text: '',
          reason: 'No audio payload provided or browser speech API unavailable; switch cleanly to typed input.',
        };
      }

      if (typeof bhashiniAdapter === 'function') {
        try {
          const out = await bhashiniAdapter({ audioBase64, language });
          if (out && typeof out.text === 'string' && out.text.trim()) {
            const bridge = translateQueryForRetrieval(out.text, language);
            return {
              ok: true,
              adapter_used: 'bhashini_ulca_adapter',
              fallback_mode: null,
              voice_recording_stored: false,
              language: bridge.detected_language,
              text: out.text.trim(),
              retrieval_query: bridge.retrieval_query,
            };
          }
        } catch (err) {
          return {
            ok: false,
            adapter_used: 'typed_fallback',
            fallback_mode: 'typed_input',
            voice_recording_stored: false,
            language,
            text: '',
            reason: `Speech adapter failed (${err?.message || 'unavailable'}); please type your query directly.`,
          };
        }
      }

      return {
        ok: false,
        adapter_used: 'typed_fallback',
        fallback_mode: 'typed_input',
        voice_recording_stored: false,
        language,
        text: '',
        reason: bhashiniConfigured
          ? 'BHASHINI credentials configured; external ULCA runtime disabled in offline/local mode — use browser Web Speech or typed input.'
          : 'BHASHINI API credentials not configured; typed input fallback active without storing audio.',
      };
    },

    synthesize({ text = '', language = 'hi' } = {}) {
      if (!browserTtsAvailable) {
        return {
          ok: false,
          adapter_used: 'visual_text_fallback',
          fallback_mode: 'visual_text_display',
          voice_recording_stored: false,
          language,
          reason: 'Server-side audio synthesis unavailable; render readable text directly.',
        };
      }
      return {
        ok: true,
        adapter_used: 'browser_web_speech',
        text_length: String(text || '').length,
        voice_recording_stored: false,
        language,
      };
    },
  };
}

export function buildLowBandwidthResponse(
  items = [],
  { page = 1, pageSize = 5, compact = true, isPrivate = false } = {}
) {
  const safePage = Math.max(1, Number(page) || 1);
  const safePageSize = Math.max(1, Math.min(25, Number(pageSize) || 5));
  const total = Array.isArray(items) ? items.length : 0;
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const slice = (items || []).slice((safePage - 1) * safePageSize, safePage * safePageSize);

  const optimizedItems = compact
    ? slice.map((item) => {
        const out = { ...item };
        if (typeof out.content_en === 'string' && out.content_en.length > 220) {
          out.content_en = `${out.content_en.slice(0, 217)}...`;
        }
        if (typeof out.content_hi_plain === 'string' && out.content_hi_plain.length > 220) {
          out.content_hi_plain = `${out.content_hi_plain.slice(0, 217)}...`;
        }
        delete out.passages;
        delete out.version_history;
        return out;
      })
    : slice;

  return {
    low_bandwidth_mode: compact,
    cache_policy: isPrivate ? 'private_no_store' : 'public_safe_only',
    retry_recommended_on_network_drop: true,
    page: safePage,
    page_size: safePageSize,
    total,
    total_pages: totalPages,
    items: optimizedItems,
  };
}
