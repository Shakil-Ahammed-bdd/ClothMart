// frontend/src/features/admin/components/CourierSettingsSection.jsx
// Admin -> Settings -> Courier Integration (Steadfast & Pathao).
// Credentials are stored encrypted on the backend and never returned in plaintext.

import { useState, useEffect, useCallback } from 'react';
import {
  Truck,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
  Save,
  Wifi,
  Copy,
} from 'lucide-react';
import {
  getCourierSettings,
  updateCourierSettings,
  testCourierConnection,
} from '../services/adminService.js';
import Button from '../../../components/common/Button.jsx';
import Input from '../../../components/common/Input.jsx';
import { API_BASE_URL } from '../../../services/api.js';

export default function CourierSettingsSection({ onFeedback }) {
  const [configs, setConfigs] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState({});
  const [testing, setTesting] = useState({});
  const [testResults, setTestResults] = useState({});

  const [steadfastForm, setSteadfastForm] = useState({
    isEnabled: false,
    environment: 'SANDBOX',
    apiKey: '',
    secretKey: '',
    webhookToken: '',
  });

  const [pathaoForm, setPathaoForm] = useState({
    isEnabled: false,
    environment: 'SANDBOX',
    clientId: '',
    clientSecret: '',
    username: '',
    password: '',
    storeId: '',
    webhookSecret: '',
  });

  const apiBase = API_BASE_URL;

  const loadConfigs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getCourierSettings();
      const list = res.data || [];
      const map = {};
      list.forEach((c) => {
        map[c.provider] = c;
      });
      setConfigs(map);

      if (map.STEADFAST) {
        setSteadfastForm({
          isEnabled: Boolean(map.STEADFAST.isEnabled),
          environment: map.STEADFAST.environment || 'SANDBOX',
          apiKey: '',
          secretKey: '',
          webhookToken: '',
        });
      }
      if (map.PATHAO) {
        setPathaoForm({
          isEnabled: Boolean(map.PATHAO.isEnabled),
          environment: map.PATHAO.environment || 'SANDBOX',
          clientId: '',
          clientSecret: '',
          username: map.PATHAO.maskedCredentials?.username || '',
          password: '',
          storeId: map.PATHAO.maskedCredentials?.storeId || map.PATHAO.defaultPickupStoreId || '',
          webhookSecret: '',
        });
      }
    } catch (err) {
      onFeedback?.({
        type: 'error',
        message: err.response?.data?.message || 'Failed to load courier settings.',
      });
    } finally {
      setLoading(false);
    }
  }, [onFeedback]);

  useEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  const handleSave = async (provider, e) => {
    e.preventDefault();
    setSaving((p) => ({ ...p, [provider]: true }));
    onFeedback?.(null);
    try {
      const payload =
        provider === 'STEADFAST'
          ? {
              isEnabled: steadfastForm.isEnabled,
              environment: steadfastForm.environment,
              credentials: {
                ...(steadfastForm.apiKey ? { apiKey: steadfastForm.apiKey } : {}),
                ...(steadfastForm.secretKey ? { secretKey: steadfastForm.secretKey } : {}),
                ...(steadfastForm.webhookToken ? { webhookToken: steadfastForm.webhookToken } : {}),
              },
            }
          : {
              isEnabled: pathaoForm.isEnabled,
              environment: pathaoForm.environment,
              defaultPickupStoreId: pathaoForm.storeId,
              credentials: {
                ...(pathaoForm.clientId ? { clientId: pathaoForm.clientId } : {}),
                ...(pathaoForm.clientSecret ? { clientSecret: pathaoForm.clientSecret } : {}),
                username: pathaoForm.username,
                ...(pathaoForm.password ? { password: pathaoForm.password } : {}),
                storeId: pathaoForm.storeId,
                ...(pathaoForm.webhookSecret ? { webhookSecret: pathaoForm.webhookSecret } : {}),
              },
            };

      await updateCourierSettings(provider, payload);
      onFeedback?.({
        type: 'success',
        message: `${provider} courier settings saved securely.`,
      });
      await loadConfigs();
    } catch (err) {
      onFeedback?.({
        type: 'error',
        message: err.response?.data?.message || `Failed to save ${provider} settings.`,
      });
    } finally {
      setSaving((p) => ({ ...p, [provider]: false }));
    }
  };

  const handleTest = async (provider) => {
    setTesting((p) => ({ ...p, [provider]: true }));
    setTestResults((p) => ({ ...p, [provider]: null }));
    try {
      const res = await testCourierConnection(provider);
      setTestResults((p) => ({ ...p, [provider]: { ok: true, ...res.data } }));
      await loadConfigs();
    } catch (err) {
      setTestResults((p) => ({
        ...p,
        [provider]: {
          ok: false,
          message: err.response?.data?.message || `${provider} connection test failed.`,
        },
      }));
      await loadConfigs();
    } finally {
      setTesting((p) => ({ ...p, [provider]: false }));
    }
  };

  const copyWebhookUrl = (provider) => {
    const url = `${apiBase}/courier/webhooks/${provider.toLowerCase()}`;
    navigator.clipboard?.writeText(url);
    onFeedback?.({ type: 'success', message: `Copied ${provider} webhook URL to clipboard.` });
  };

  if (loading) {
    return (
      <div className="card p-6 bg-white border border-gray-100 rounded-3xl text-xs text-gray-500">
        Loading courier integration settings...
      </div>
    );
  }

  const sfCfg = configs.STEADFAST || {};
  const ptCfg = configs.PATHAO || {};

  return (
    <div
      id="courier-integration"
      className="card p-6 bg-white border border-gray-100 shadow-sm rounded-3xl space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <Truck className="text-purple-600" size={18} />
          <div>
            <h2 className="text-base font-bold text-gray-900">Courier Integration (Steadfast &amp; Pathao)</h2>
            <p className="text-[11px] text-gray-500">
              Configure merchant API credentials and sandbox/production mode. Secrets are encrypted on the backend and never exposed after saving.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
          <ShieldCheck size={12} /> Server-side Encrypted
        </span>
      </div>

      {/* Steadfast Courier Card */}
      <form
        onSubmit={(e) => handleSave('STEADFAST', e)}
        className="p-4 sm:p-5 rounded-2xl border border-gray-200 bg-gray-50/60 space-y-4 text-xs sm:text-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-black text-gray-900 text-sm sm:text-base">Steadfast Courier (Packzy API v1)</h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  sfCfg.source === 'UNCONFIGURED'
                    ? 'bg-gray-200 text-gray-700'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {sfCfg.source === 'UNCONFIGURED' ? 'Not Configured' : `Configured (${sfCfg.source})`}
              </span>
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Uses `Api-Key` and `Secret-Key` headers against `https://portal.packzy.com/api/v1`.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <select
              value={steadfastForm.environment}
              onChange={(e) => setSteadfastForm((p) => ({ ...p, environment: e.target.value }))}
              className="input py-1.5 text-xs bg-white w-auto"
            >
              <option value="SANDBOX">Sandbox Mode</option>
              <option value="PRODUCTION">Production Mode</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={steadfastForm.isEnabled}
                onChange={(e) => setSteadfastForm((p) => ({ ...p, isEnabled: e.target.checked }))}
                className="rounded text-purple-600"
              />
              Enabled
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label={`API Key ${sfCfg.configuredFields?.apiKey ? `(${sfCfg.maskedCredentials?.apiKey})` : ''}`}
            type="password"
            value={steadfastForm.apiKey}
            onChange={(e) => setSteadfastForm((p) => ({ ...p, apiKey: e.target.value }))}
            placeholder={sfCfg.configuredFields?.apiKey ? 'Leave blank to keep saved key' : 'Enter Steadfast Api-Key'}
          />
          <Input
            label={`Secret Key ${sfCfg.configuredFields?.secretKey ? `(${sfCfg.maskedCredentials?.secretKey})` : ''}`}
            type="password"
            value={steadfastForm.secretKey}
            onChange={(e) => setSteadfastForm((p) => ({ ...p, secretKey: e.target.value }))}
            placeholder={sfCfg.configuredFields?.secretKey ? 'Leave blank to keep saved secret' : 'Enter Steadfast Secret-Key'}
          />
          <Input
            label={`Webhook Bearer Token ${sfCfg.configuredFields?.webhookToken ? `(${sfCfg.maskedCredentials?.webhookToken})` : ''}`}
            type="password"
            value={steadfastForm.webhookToken}
            onChange={(e) => setSteadfastForm((p) => ({ ...p, webhookToken: e.target.value }))}
            placeholder="Optional webhook bearer token"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-gray-500">
          <div className="flex items-center gap-2">
            <span>Webhook URL:</span>
            <code className="bg-white border border-gray-200 px-2 py-0.5 rounded text-gray-700">
              {apiBase}/courier/webhooks/steadfast
            </code>
            <button
              type="button"
              onClick={() => copyWebhookUrl('STEADFAST')}
              className="text-purple-600 hover:text-purple-800 inline-flex items-center gap-1 font-semibold"
            >
              <Copy size={12} /> Copy
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={testing.STEADFAST}
              onClick={() => handleTest('STEADFAST')}
            >
              <Wifi size={13} /> Test Connection
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={saving.STEADFAST}>
              <Save size={13} /> Save Steadfast
            </Button>
          </div>
        </div>

        {(testResults.STEADFAST || sfCfg.lastTestStatus) && (
          <div
            className={`p-2.5 rounded-xl text-xs flex items-center gap-2 ${
              (testResults.STEADFAST ? testResults.STEADFAST.ok : sfCfg.lastTestStatus === 'SUCCESS')
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            {(testResults.STEADFAST ? testResults.STEADFAST.ok : sfCfg.lastTestStatus === 'SUCCESS') ? (
              <CheckCircle2 size={14} />
            ) : (
              <AlertCircle size={14} />
            )}
            <span>{testResults.STEADFAST?.message || sfCfg.lastTestMessage}</span>
          </div>
        )}
      </form>

      {/* Pathao Courier Card */}
      <form
        onSubmit={(e) => handleSave('PATHAO', e)}
        className="p-4 sm:p-5 rounded-2xl border border-gray-200 bg-gray-50/60 space-y-4 text-xs sm:text-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-black text-gray-900 text-sm sm:text-base">Pathao Courier (Aladdin Merchant API)</h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  ptCfg.source === 'UNCONFIGURED'
                    ? 'bg-gray-200 text-gray-700'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {ptCfg.source === 'UNCONFIGURED' ? 'Not Configured' : `Configured (${ptCfg.source})`}
              </span>
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">
              OAuth2 password grant (`issue-token`). Sandbox: `courier-api-sandbox.pathao.com` · Production: `api-hermes.pathao.com`.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <select
              value={pathaoForm.environment}
              onChange={(e) => setPathaoForm((p) => ({ ...p, environment: e.target.value }))}
              className="input py-1.5 text-xs bg-white w-auto"
            >
              <option value="SANDBOX">Sandbox Mode</option>
              <option value="PRODUCTION">Production Mode</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={pathaoForm.isEnabled}
                onChange={(e) => setPathaoForm((p) => ({ ...p, isEnabled: e.target.checked }))}
                className="rounded text-purple-600"
              />
              Enabled
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            label={`Client ID ${ptCfg.configuredFields?.clientId ? `(${ptCfg.maskedCredentials?.clientId})` : ''}`}
            type="password"
            value={pathaoForm.clientId}
            onChange={(e) => setPathaoForm((p) => ({ ...p, clientId: e.target.value }))}
            placeholder={ptCfg.configuredFields?.clientId ? 'Leave blank to keep saved' : 'Pathao Client ID'}
          />
          <Input
            label={`Client Secret ${ptCfg.configuredFields?.clientSecret ? `(${ptCfg.maskedCredentials?.clientSecret})` : ''}`}
            type="password"
            value={pathaoForm.clientSecret}
            onChange={(e) => setPathaoForm((p) => ({ ...p, clientSecret: e.target.value }))}
            placeholder={ptCfg.configuredFields?.clientSecret ? 'Leave blank to keep saved' : 'Pathao Client Secret'}
          />
          <Input
            label="Default Store ID"
            value={pathaoForm.storeId}
            onChange={(e) => setPathaoForm((p) => ({ ...p, storeId: e.target.value }))}
            placeholder="e.g. 12345"
          />
          <Input
            label="Merchant Username (Email)"
            value={pathaoForm.username}
            onChange={(e) => setPathaoForm((p) => ({ ...p, username: e.target.value }))}
            placeholder="merchant@example.com"
          />
          <Input
            label={`Merchant Password ${ptCfg.configuredFields?.password ? `(${ptCfg.maskedCredentials?.password})` : ''}`}
            type="password"
            value={pathaoForm.password}
            onChange={(e) => setPathaoForm((p) => ({ ...p, password: e.target.value }))}
            placeholder={ptCfg.configuredFields?.password ? 'Leave blank to keep saved' : 'Pathao account password'}
          />
          <Input
            label={`Webhook Secret ${ptCfg.configuredFields?.webhookSecret ? `(${ptCfg.maskedCredentials?.webhookSecret})` : ''}`}
            type="password"
            value={pathaoForm.webhookSecret}
            onChange={(e) => setPathaoForm((p) => ({ ...p, webhookSecret: e.target.value }))}
            placeholder="X-Pathao-Merchant-Webhook-Integration-Secret"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-gray-500">
          <div className="flex items-center gap-2">
            <span>Webhook URL:</span>
            <code className="bg-white border border-gray-200 px-2 py-0.5 rounded text-gray-700">
              {apiBase}/courier/webhooks/pathao
            </code>
            <button
              type="button"
              onClick={() => copyWebhookUrl('PATHAO')}
              className="text-purple-600 hover:text-purple-800 inline-flex items-center gap-1 font-semibold"
            >
              <Copy size={12} /> Copy
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={testing.PATHAO}
              onClick={() => handleTest('PATHAO')}
            >
              <RefreshCw size={13} /> Test Connection
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={saving.PATHAO}>
              <Save size={13} /> Save Pathao
            </Button>
          </div>
        </div>

        {(testResults.PATHAO || ptCfg.lastTestStatus) && (
          <div
            className={`p-2.5 rounded-xl text-xs space-y-1 ${
              (testResults.PATHAO ? testResults.PATHAO.ok : ptCfg.lastTestStatus === 'SUCCESS')
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-red-50 text-red-700 border border-red-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {(testResults.PATHAO ? testResults.PATHAO.ok : ptCfg.lastTestStatus === 'SUCCESS') ? (
                <CheckCircle2 size={14} />
              ) : (
                <AlertCircle size={14} />
              )}
              <span>{testResults.PATHAO?.message || ptCfg.lastTestMessage}</span>
            </div>
            {Array.isArray(testResults.PATHAO?.stores) && testResults.PATHAO.stores.length > 0 && (
              <div className="pl-5 text-[11px]">
                Available stores:{' '}
                {testResults.PATHAO.stores.map((s) => `${s.storeName} (ID: ${s.storeId})`).join(', ')}
              </div>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
