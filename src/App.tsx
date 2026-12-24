import React, { useState, useEffect } from 'react';
import { 
  Server, Shield, Activity, Database, Cpu, Terminal, Lock, Unlock, 
  RefreshCw, CheckCircle2, AlertTriangle, Send, Key, Search, Trash2, 
  Layers, Globe, HardDrive, Compass, ArrowRight, Play, Check, Download
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface ServiceItem {
  name: string;
  port: number;
  status: string;
  latency?: string;
  keysCount?: number;
  routing?: string;
}

interface RedisKey {
  key: string;
  ttl: number;
  value: any;
  created: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'headers' | 'dns' | 'services' | 'redis' | 'ai' | 'oidc' | 'loadtest'>('headers');
  
  // Status state
  const [systemStatus, setSystemStatus] = useState<{ status: string; services: ServiceItem[] } | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  // Headers Inspector state
  const [inputHeaders, setInputHeaders] = useState(
`Host: localhost:3000
User-Agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.secret_token_12345
Cookie: session_id=sid_987654321; secure_token=xyz999
X-Local-Debug: true`
  );
  const [applyPrivacyFilter, setApplyPrivacyFilter] = useState(true);
  const [headerResult, setHeaderResult] = useState<any>(null);
  const [analyzingHeaders, setAnalyzingHeaders] = useState(false);

  // DNS Inspector state
  const [targetHostname, setTargetHostname] = useState('localhost');
  const [dnsResult, setDnsResult] = useState<any>(null);
  const [checkingDns, setCheckingDns] = useState(false);

  // Redis state
  const [redisKeys, setRedisKeys] = useState<RedisKey[]>([]);
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newTtl, setNewTtl] = useState(300);
  const [loadingRedis, setLoadingRedis] = useState(false);

  // AI Diagnostic state
  const [aiPrompt, setAiPrompt] = useState('Analizar por qué el puerto 3000 muestra latencia intermitente en Docker bridge.');
  const [aiResponse, setAiResponse] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  // OIDC state
  const [oidcTokenData, setOidcTokenData] = useState<any>(null);
  const [oidcLoading, setOidcLoading] = useState(false);

  // Load Testing state
  const [loadEndpoint, setLoadEndpoint] = useState('/api/status');
  const [loadRps, setLoadRps] = useState(100);
  const [loadDuration, setLoadDuration] = useState(5);
  const [loadResult, setLoadResult] = useState<any>(null);
  const [runningLoadTest, setRunningLoadTest] = useState(false);

  const handleRunLoadTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setRunningLoadTest(true);
    setLoadResult(null);
    try {
      const res = await fetch('/api/load-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetEndpoint: loadEndpoint, rps: loadRps, durationSec: loadDuration })
      });
      const data = await res.json();
      setLoadResult(data);
    } catch (err) {
      console.error('Load test error:', err);
    } finally {
      setRunningLoadTest(false);
    }
  };

  // Docker Containers Ports state
  const [containers, setContainers] = useState<Array<{ id: string; name: string; containerPort: number; hostPort: number; status: string }>>([]);
  const [portEdits, setPortEdits] = useState<Record<string, number>>({});
  const [portMessage, setPortMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [savingPorts, setSavingPorts] = useState(false);

  useEffect(() => {
    fetchContainers();
  }, []);

  const fetchContainers = async () => {
    try {
      const res = await fetch('/api/services/containers');
      const data = await res.json();
      if (data.containers) {
        setContainers(data.containers);
        const edits: Record<string, number> = {};
        data.containers.forEach((c: any) => { edits[c.id] = c.hostPort; });
        setPortEdits(edits);
      }
    } catch (err) {
      console.error('Failed to fetch containers:', err);
    }
  };

  const handleSavePorts = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPorts(true);
    setPortMessage(null);
    try {
      const updates = Object.entries(portEdits).map(([id, hostPort]) => ({ id, hostPort: Number(hostPort) }));
      const res = await fetch('/api/services/ports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates })
      });
      const data = await res.json();
      if (!res.ok) {
        setPortMessage({ text: data.error || 'Error al actualizar puertos', isError: true });
      } else {
        setContainers(data.containers);
        setPortMessage({ text: data.message || 'Puertos actualizados correctamente sin conflictos', isError: false });
        fetchStatus();
      }
    } catch (err: any) {
      setPortMessage({ text: `Error: ${err.message}`, isError: true });
    } finally {
      setSavingPorts(false);
    }
  };

  // Fetch initial system status
  useEffect(() => {
    fetchStatus();
    fetchRedisKeys();
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      setSystemStatus(data);
    } catch (err) {
      console.error('Failed to fetch status:', err);
    } finally {
      setLoadingStatus(false);
    }
  };

  const fetchRedisKeys = async () => {
    try {
      const res = await fetch('/api/redis/keys');
      const data = await res.json();
      setRedisKeys(data.keys || []);
    } catch (err) {
      console.error('Failed to fetch Redis keys:', err);
    }
  };

  const handleAnalyzeHeaders = async () => {
    setAnalyzingHeaders(true);
    try {
      // Parse raw headers into object
      const parsed: Record<string, string> = {};
      inputHeaders.split('\n').forEach(line => {
        const idx = line.indexOf(':');
        if (idx !== -1) {
          const k = line.substring(0, idx).trim();
          const v = line.substring(idx + 1).trim();
          parsed[k] = v;
        }
      });

      const res = await fetch('/api/diagnose/headers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ headers: parsed, applyPrivacyFilter })
      });
      const data = await res.json();
      setHeaderResult(data);
    } catch (err) {
      console.error('Header analysis error:', err);
    } finally {
      setAnalyzingHeaders(false);
    }
  };

  const handleCheckDns = async () => {
    setCheckingDns(true);
    try {
      const res = await fetch('/api/diagnose/dns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostname: targetHostname })
      });
      const data = await res.json();
      setDnsResult(data);
    } catch (err) {
      console.error('DNS check error:', err);
    } finally {
      setCheckingDns(false);
    }
  };

  const handleAddRedisKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey) return;
    try {
      let parsedVal = newValue;
      try { parsedVal = JSON.parse(newValue); } catch {}

      await fetch('/api/redis/set', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: newKey, value: parsedVal, ttl: Number(newTtl) })
      });
      setNewKey('');
      setNewValue('');
      fetchRedisKeys();
      fetchStatus();
    } catch (err) {
      console.error('Redis set error:', err);
    }
  };

  const handleFlushRedis = async () => {
    if (!window.confirm('¿Desea vaciar el almacén efímero Redis volatile?')) return;
    try {
      await fetch('/api/redis/flush', { method: 'DELETE' });
      fetchRedisKeys();
      fetchStatus();
    } catch (err) {
      console.error('Flush redis error:', err);
    }
  };

  const handleAiAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    setAiResponse('');
    try {
      const res = await fetch('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiPrompt, context: 'Luminax Localhost Diagnostic Engine' })
      });
      const data = await res.json();
      if (data.error) {
        setAiResponse(`Error: ${data.error}`);
      } else {
        setAiResponse(data.response);
      }
    } catch (err: any) {
      setAiResponse(`Error de conexión con el motor IA: ${err.message}`);
    } finally {
      setAiLoading(false);
    }
  };

  const handleOidcLogin = async () => {
    setOidcLoading(true);
    try {
      const res = await fetch('/api/auth/oidc/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'auth_code_mock_99', clientId: 'luminax_dev_console' })
      });
      const data = await res.json();
      setOidcTokenData(data);
    } catch (err) {
      console.error('OIDC login error:', err);
    } finally {
      setOidcLoading(false);
    }
  };

  const handleExportJson = () => {
    const exportData = {
      engine: 'Luminax Localhost Diagnostic Engine',
      timestamp: new Date().toISOString(),
      systemStatus,
      containers,
      redisKeys,
      lastHeaderAnalysis: headerResult,
      lastDnsAudit: dnsResult,
      lastLoadTestResult: loadResult
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `luminax-diagnostic-report-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-cyan-500 selection:text-slate-950">
      
      {/* Top Bar Contract: Brand title - 4-5 nav links - 1 primary action */}
      <header className="flex items-center justify-between gap-8 px-6 py-4 border-b border-slate-800 bg-slate-900/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
            <Activity className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">Luminax</h1>
            <p className="text-xs text-slate-400 font-mono">Localhost Diagnostic Engine</p>
          </div>
        </div>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-400">
          <button 
            onClick={() => setActiveTab('headers')} 
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-white ${activeTab === 'headers' ? 'text-cyan-400 font-semibold' : ''}`}
          >
            01. HTTP Headers
          </button>
          <button 
            onClick={() => setActiveTab('dns')} 
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-white ${activeTab === 'dns' ? 'text-cyan-400 font-semibold' : ''}`}
          >
            02. DNS Integrity
          </button>
          <button 
            onClick={() => setActiveTab('services')} 
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-white ${activeTab === 'services' ? 'text-cyan-400 font-semibold' : ''}`}
          >
            03. Service Topology
          </button>
          <button 
            onClick={() => setActiveTab('redis')} 
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-white ${activeTab === 'redis' ? 'text-cyan-400 font-semibold' : ''}`}
          >
            04. Ephemeral Redis
          </button>
          <button 
            onClick={() => setActiveTab('ai')} 
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-white ${activeTab === 'ai' ? 'text-cyan-400 font-semibold' : ''}`}
          >
            05. AI Diagnostic
          </button>
          <button 
            onClick={() => setActiveTab('oidc')} 
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-white ${activeTab === 'oidc' ? 'text-cyan-400 font-semibold' : ''}`}
          >
            06. OIDC Auth
          </button>
          <button 
            onClick={() => setActiveTab('loadtest')} 
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-white ${activeTab === 'loadtest' ? 'text-cyan-400 font-semibold' : ''}`}
          >
            07. Load Testing
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button 
            onClick={fetchStatus}
            className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
            <span>Actualizar Estado</span>
          </button>
          <button 
            onClick={handleExportJson}
            className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 bg-slate-800 border border-slate-700 rounded-lg hover:bg-slate-700 transition-colors whitespace-nowrap"
            title="Exportar todos los resultados de diagnóstico y métricas de carga en formato JSON descargable"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Exportar JSON</span>
          </button>
          <button 
            onClick={() => setActiveTab('ai')}
            className="px-4 py-2 text-xs font-medium text-slate-950 bg-cyan-400 rounded-lg hover:bg-cyan-300 transition-colors whitespace-nowrap font-semibold shadow-md shadow-cyan-400/20"
          >
            Asistente IA
          </button>
        </div>
      </header>

      {/* Sub-nav for mobile screens */}
      <div className="flex lg:hidden overflow-x-auto gap-2 px-4 py-2 bg-slate-900 border-b border-slate-800 text-xs font-medium">
        {[
          { id: 'headers', label: 'Headers' },
          { id: 'dns', label: 'DNS' },
          { id: 'services', label: 'Servicios' },
          { id: 'redis', label: 'Redis' },
          { id: 'ai', label: 'IA Stack' },
          { id: 'oidc', label: 'OIDC' },
          { id: 'loadtest', label: 'Load Test' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`px-3 py-1.5 rounded-md whitespace-nowrap transition-colors ${activeTab === tab.id ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30' : 'text-slate-400 hover:text-white bg-slate-800/50'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        
        {/* Hero Banner / System Overview Strip */}
        <div className="mb-8 p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900/90 to-indigo-950/50 border border-slate-800 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-cyan-400 font-mono mb-2">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>ECOSISTEMA ACTIVO · SIN PERSISTENCIA DE INTENCIONES</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-white mb-1">Motor de Diagnóstico y Estructuración Local</h2>
            <p className="text-sm text-slate-400 max-w-2xl">
              Entorno resiliente para análisis de cabeceras en tiempo real, resolución DNS local, filtrado de privacidad ética (Mirroring) y orquestación de puertos de desarrollo.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 shrink-0 font-mono text-xs">
            <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800">
              <div className="text-slate-500 mb-1">ESTADO NGINX</div>
              <div className="text-emerald-400 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> 80 / Proxy Active
              </div>
            </div>
            <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800">
              <div className="text-slate-500 mb-1">REDIS VOLÁTIL</div>
              <div className="text-cyan-400 font-semibold flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" /> {redisKeys.length} claves activas
              </div>
            </div>
          </div>
        </div>

        {/* Tab 01: HTTP Headers Inspector & Ethical Privacy Mirroring */}
        {activeTab === 'headers' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-white">01. Análisis de Cabeceras HTTP & Filtro de Privacidad</h3>
                <p className="text-xs text-slate-400 mt-0.5">Normalización de entradas y enmascaramiento automático de tokens sensibles (Mirroring ético).</p>
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-300 bg-slate-900 border border-slate-800 px-3 py-2 rounded-lg cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={applyPrivacyFilter} 
                    onChange={e => setApplyPrivacyFilter(e.target.checked)}
                    className="rounded bg-slate-800 border-slate-700 text-cyan-500 focus:ring-0"
                  />
                  <span>Filtro de Privacidad Ética (Mirroring)</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="space-y-4 bg-slate-900/60 p-5 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400 uppercase tracking-wider">Cabeceras de Entrada (Raw Stream)</span>
                  <span className="text-xs text-slate-500">Formato HTTP/1.1</span>
                </div>
                <textarea
                  value={inputHeaders}
                  onChange={e => setInputHeaders(e.target.value)}
                  rows={10}
                  className="w-full bg-slate-950 font-mono text-xs text-cyan-300 p-4 rounded-lg border border-slate-800 focus:outline-none focus:border-cyan-500 transition-colors"
                  placeholder="Ingrese las cabeceras HTTP..."
                />
                <button
                  onClick={handleAnalyzeHeaders}
                  disabled={analyzingHeaders}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs rounded-lg transition-colors shadow-lg shadow-cyan-500/20 disabled:opacity-50"
                >
                  {analyzingHeaders ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Terminal className="w-4 h-4" />}
                  <span>Ejecutar Normalización y Análisis</span>
                </button>
              </div>

              <div className="space-y-4 bg-slate-900/60 p-5 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400 uppercase tracking-wider">Salida Normalizada y Espejo</span>
                  {headerResult && (
                    <span className="text-xs font-mono text-emerald-400">
                      {headerResult.detectedSensitiveKeys?.length} tokens enmascarados
                    </span>
                  )}
                </div>

                <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 font-mono text-xs min-h-[260px] max-h-[320px] overflow-y-auto">
                  {headerResult ? (
                    <div className="space-y-2">
                      <div className="text-slate-500 text-[11px] pb-2 border-b border-slate-800 flex justify-between">
                        <span>TIMESTAMP: {headerResult.timestamp}</span>
                        <span className="text-cyan-400">PRIVACY FILTER: {headerResult.privacyFilterApplied ? 'ACTIVE' : 'OFF'}</span>
                      </div>
                      <pre className="text-emerald-300 whitespace-pre-wrap">
                        {JSON.stringify(headerResult.normalizedHeaders, null, 2)}
                      </pre>
                      {headerResult.dnsIntegrity?.warnings?.length > 0 && (
                        <div className="mt-3 p-2.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px]">
                          ⚠️ {headerResult.dnsIntegrity.warnings[0]}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-600 py-16">
                      <Shield className="w-8 h-8 mb-2 opacity-40" />
                      <p>Ejecute el análisis para ver el flujo normalizado.</p>
                    </div>
                  )}
                </div>

                <div className="text-xs text-slate-400 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Sin almacenamiento permanente de registros personales (Cero huella persistente).</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 02: DNS Integrity & Local Resolution */}
        {activeTab === 'dns' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-white">02. Validación de Integridad de Host & DNS Local</h3>
              <p className="text-xs text-slate-400 mt-0.5">Detección de errores de resolución loopback y prevención de fallos de escritura en localhost.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="bg-slate-900/60 p-5 rounded-xl border border-slate-800 space-y-4">
                <label className="text-xs font-mono text-slate-400 uppercase tracking-wider block">Host a Sondear</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={targetHostname}
                    onChange={e => setTargetHostname(e.target.value)}
                    className="flex-1 bg-slate-950 text-white font-mono text-xs px-3 py-2 rounded-lg border border-slate-800 focus:outline-none focus:border-cyan-500"
                    placeholder="localhost"
                  />
                  <button
                    onClick={handleCheckDns}
                    disabled={checkingDns}
                    className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold rounded-lg transition-colors"
                  >
                    {checkingDns ? 'Validando...' : 'Comprobar'}
                  </button>
                </div>
                <div className="text-xs text-slate-500 pt-2 space-y-1">
                  <p>· Soporta dominios de desarrollo local (.local)</p>
                  <p>· Validación de asignación /etc/hosts y loopback IPv4/IPv6</p>
                </div>
              </div>

              <div className="lg:col-span-2 bg-slate-900/60 p-5 rounded-xl border border-slate-800">
                <div className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-4">Resultado de Diagnóstico de Red</div>
                {dnsResult ? (
                  <div className="space-y-4 font-mono text-xs">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                        <div className="text-slate-500 text-[11px]">ESTADO LOOPBACK</div>
                        <div className="text-emerald-400 font-semibold mt-1">{dnsResult.resolutionStatus}</div>
                      </div>
                      <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                        <div className="text-slate-500 text-[11px]">IPV4 ASIGNADA</div>
                        <div className="text-cyan-300 font-semibold mt-1">{dnsResult.ipv4}</div>
                      </div>
                      <div className="bg-slate-950 p-3 rounded-lg border border-slate-800">
                        <div className="text-slate-500 text-[11px]">LATENCIA SENSOR</div>
                        <div className="text-slate-200 font-semibold mt-1 tabular-nums">{dnsResult.latencyMs} ms</div>
                      </div>
                    </div>
                    <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 space-y-2">
                      <div className="text-slate-400 font-semibold">Puertos de Desarrollo Registrados:</div>
                      <div className="flex flex-wrap gap-2">
                        {dnsResult.portBindings?.map((p: number) => (
                          <span key={p} className="px-2.5 py-1 bg-slate-900 text-cyan-400 rounded border border-slate-800">
                            Port {p} : OK
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="h-40 flex flex-col items-center justify-center text-slate-600">
                    <Compass className="w-8 h-8 mb-2 opacity-40" />
                    <p>Pulse comprobar para auditar el stack DNS local.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 03: Service Topology & Port Mapping */}
        {activeTab === 'services' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-white">03. Mapeo de Servicios de Desarrollo & Puertos</h3>
              <p className="text-xs text-slate-400 mt-0.5">Supervisión en tiempo real de micro-servicios desacoplados (Frontend 3000, Gateway 8080, Redis 1947).</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {systemStatus?.services?.map((svc, idx) => (
                <div key={idx} className="bg-slate-900/60 p-5 rounded-xl border border-slate-800 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-mono px-2 py-1 rounded bg-slate-800 text-cyan-400 font-semibold">
                        PORT :{svc.port}
                      </span>
                      <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-mono">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                        {svc.status}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-white mb-1">{svc.name}</h4>
                    <p className="text-xs text-slate-400 font-mono">Latencia: {svc.latency || 'N/A'}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                    <span>Orquestación Nginx</span>
                    <span className="text-emerald-400 font-mono">Healthy</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Recharts Latency History Chart */}
            <div className="bg-slate-900/60 p-6 rounded-xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-white">Historial de Latencia de Microservicios en el Tiempo</h4>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">Métricas de respuesta en milisegundos (ms) a través del gateway Nginx.</p>
                </div>
                <span className="text-xs font-mono text-cyan-400 bg-cyan-950/50 px-2.5 py-1 rounded border border-cyan-800/50">
                  Live Telemetry
                </span>
              </div>
              <div className="h-[300px] w-full pt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={[
                    { time: '10:00', 'Vite (:3000)': 0.4, 'Gateway (:8080)': 1.2, 'Redis (:1947)': 0.2 },
                    { time: '10:05', 'Vite (:3000)': 0.6, 'Gateway (:8080)': 1.5, 'Redis (:1947)': 0.3 },
                    { time: '10:10', 'Vite (:3000)': 0.5, 'Gateway (:8080)': 1.1, 'Redis (:1947)': 0.2 },
                    { time: '10:15', 'Vite (:3000)': 0.8, 'Gateway (:8080)': 1.8, 'Redis (:1947)': 0.4 },
                    { time: '10:20', 'Vite (:3000)': 0.4, 'Gateway (:8080)': 1.3, 'Redis (:1947)': 0.2 },
                    { time: '10:25', 'Vite (:3000)': 0.5, 'Gateway (:8080)': 1.2, 'Redis (:1947)': 0.3 },
                    { time: '10:30', 'Vite (:3000)': 0.45, 'Gateway (:8080)': 1.15, 'Redis (:1947)': 0.25 },
                  ]}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="time" stroke="#64748b" fontSize={11} tickLine={false} />
                    <YAxis stroke="#64748b" fontSize={11} tickLine={false} unit="ms" />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px', fontSize: '12px' }}
                      itemStyle={{ color: '#e2e8f0' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                    <Line type="monotone" dataKey="Vite (:3000)" stroke="#06b6d4" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 6 }} />
                    <Line type="monotone" dataKey="Gateway (:8080)" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Redis (:1947)" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Docker Port Configuration & Conflict Validator */}
            <div className="bg-slate-900/60 p-6 rounded-xl border border-slate-800 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-white">Configuración y Reasignación de Puertos Docker (En Tiempo Real)</h4>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">Validador automático de conflictos y mapeo de puertos host para contenedores.</p>
                </div>
                <span className="text-xs font-mono text-emerald-400 bg-emerald-950/50 px-2.5 py-1 rounded border border-emerald-800/50">
                  Conflict-Free Engine
                </span>
              </div>

              {portMessage && (
                <div className={`p-3 rounded-lg text-xs font-mono flex items-center gap-2 ${portMessage.isError ? 'bg-red-500/10 border border-red-500/30 text-red-300' : 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300'}`}>
                  {portMessage.isError ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  <span>{portMessage.text}</span>
                </div>
              )}

              <form onSubmit={handleSavePorts} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {containers.map(c => (
                    <div key={c.id} className="bg-slate-950 p-4 rounded-xl border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-400 font-mono">{c.name}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-900 text-slate-300">
                          Container :{c.containerPort}
                        </span>
                      </div>
                      <div>
                        <label className="text-[11px] font-mono text-slate-500 block mb-1">Puerto Host (Mapeo)</label>
                        <input
                          type="number"
                          min="1024"
                          max="65535"
                          value={portEdits[c.id] !== undefined ? portEdits[c.id] : c.hostPort}
                          onChange={e => setPortEdits({ ...portEdits, [c.id]: Number(e.target.value) })}
                          className="w-full bg-slate-900 text-cyan-300 font-mono text-sm px-3 py-2 rounded-lg border border-slate-700 focus:outline-none focus:border-cyan-500 tabular-nums"
                          required
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingPorts}
                    className="flex items-center gap-2 px-5 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs rounded-lg transition-colors shadow-lg shadow-cyan-500/20 disabled:opacity-50"
                  >
                    {savingPorts ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Server className="w-4 h-4" />}
                    <span>Validar y Aplicar Reasignación de Puertos</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Tab 04: Volatile Ephemeral Redis Store */}
        {activeTab === 'redis' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-white">04. Gestión Volátil & Efímera (Redis Store)</h3>
                <p className="text-xs text-slate-400 mt-0.5">Almacén en memoria volátil sin persistencia de intenciones de usuario.</p>
              </div>
              <button
                onClick={handleFlushRedis}
                className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg hover:bg-red-500/20 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Vaciar Almacén (Flush)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form onSubmit={handleAddRedisKey} className="bg-slate-900/60 p-5 rounded-xl border border-slate-800 space-y-4">
                <div className="text-xs font-mono text-slate-400 uppercase tracking-wider">Inyectar Clave Volátil</div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Clave (Key)</label>
                  <input
                    type="text"
                    value={newKey}
                    onChange={e => setNewKey(e.target.value)}
                    className="w-full bg-slate-950 text-white font-mono text-xs px-3 py-2 rounded-lg border border-slate-800 focus:outline-none focus:border-cyan-500"
                    placeholder="ej: cache:metrics:01"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Valor (JSON / String)</label>
                  <textarea
                    value={newValue}
                    onChange={e => setNewValue(e.target.value)}
                    rows={3}
                    className="w-full bg-slate-950 text-white font-mono text-xs px-3 py-2 rounded-lg border border-slate-800 focus:outline-none focus:border-cyan-500"
                    placeholder='{"status": "ok"}'
                    required
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400 block mb-1">TTL (Segundos)</label>
                  <input
                    type="number"
                    value={newTtl}
                    onChange={e => setNewTtl(Number(e.target.value))}
                    className="w-full bg-slate-950 text-white font-mono text-xs px-3 py-2 rounded-lg border border-slate-800 focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs rounded-lg transition-colors"
                >
                  Establecer Clave Volátil
                </button>
              </form>

              <div className="lg:col-span-2 bg-slate-900/60 p-5 rounded-xl border border-slate-800">
                <div className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-4">Claves Activas en Memoria ({redisKeys.length})</div>
                <div className="space-y-3 max-h-[380px] overflow-y-auto">
                  {redisKeys.length > 0 ? (
                    redisKeys.map((item, idx) => (
                      <div key={idx} className="bg-slate-950 p-3.5 rounded-lg border border-slate-800 font-mono text-xs flex items-center justify-between gap-4">
                        <div className="space-y-1 overflow-hidden">
                          <div className="text-cyan-400 font-semibold truncate">{item.key}</div>
                          <div className="text-slate-400 truncate text-[11px]">
                            {typeof item.value === 'object' ? JSON.stringify(item.value) : String(item.value)}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="px-2 py-1 rounded bg-slate-900 text-amber-400 text-[10px]">
                            TTL: {item.ttl}s
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="h-32 flex flex-col items-center justify-center text-slate-600">
                      <Database className="w-8 h-8 mb-2 opacity-40" />
                      <p>No hay claves activas en el almacén volátil.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 05: AI Diagnostic Assistant */}
        {activeTab === 'ai' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-white">05. Asistente IA de Diagnóstico Resiliente</h3>
              <p className="text-xs text-slate-400 mt-0.5">Análisis inteligente de errores de red y stack técnico mediante Gemini (`gemini-helium`).</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form onSubmit={handleAiAnalyze} className="bg-slate-900/60 p-5 rounded-xl border border-slate-800 space-y-4">
                <label className="text-xs font-mono text-slate-400 uppercase tracking-wider block">Consulta o Traza de Error</label>
                <textarea
                  value={aiPrompt}
                  onChange={e => setAiPrompt(e.target.value)}
                  rows={6}
                  className="w-full bg-slate-950 text-white font-mono text-xs px-3 py-2 rounded-lg border border-slate-800 focus:outline-none focus:border-cyan-500"
                  placeholder="Describa el fallo o consulta de arquitectura..."
                  required
                />
                <button
                  type="submit"
                  disabled={aiLoading}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs rounded-lg transition-colors shadow-lg shadow-cyan-500/20 disabled:opacity-50"
                >
                  {aiLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>Ejecutar Diagnóstico IA</span>
                </button>
              </form>

              <div className="lg:col-span-2 bg-slate-900/60 p-5 rounded-xl border border-slate-800">
                <div className="text-xs font-mono text-slate-400 uppercase tracking-wider mb-4">Informe Técnico Generado</div>
                <div className="bg-slate-950 p-5 rounded-lg border border-slate-800 font-mono text-xs min-h-[280px] max-h-[400px] overflow-y-auto leading-relaxed">
                  {aiLoading ? (
                    <div className="h-full flex flex-col items-center justify-center text-cyan-400 py-16 gap-3">
                      <RefreshCw className="w-6 h-6 animate-spin" />
                      <p>Analizando ecos de red y stack con Gemini...</p>
                    </div>
                  ) : aiResponse ? (
                    <div className="text-slate-200 whitespace-pre-wrap">
                      {aiResponse}
                    </div>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-600 py-16">
                      <Terminal className="w-8 h-8 mb-2 opacity-40" />
                      <p>Envíe una consulta para recibir recomendaciones de estructuración.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 06: OIDC / OAuth2 Authentication Gateway */}
        {activeTab === 'oidc' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-white">06. Pasarela de Autenticación OAuth2 & OIDC</h3>
              <p className="text-xs text-slate-400 mt-0.5">Gestión de sesiones de operador con tokens firmados y verificación de claims.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              <div className="bg-slate-900/60 p-5 rounded-xl border border-slate-800 space-y-4">
                <div className="text-xs font-mono text-slate-400 uppercase tracking-wider">Simulador de Inicio de Sesión OIDC</div>
                <p className="text-xs text-slate-400">
                  Inicie flujo de autenticación OpenID Connect para obtener credenciales efímeras con permisos de diagnóstico sobre el entorno local.
                </p>
                <button
                  onClick={handleOidcLogin}
                  disabled={oidcLoading}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-lg transition-colors shadow-lg shadow-indigo-600/20"
                >
                  {oidcLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                  <span>Autenticar con Proveedor OIDC Local</span>
                </button>
              </div>

              <div className="bg-slate-900/60 p-5 rounded-xl border border-slate-800 space-y-4">
                <div className="text-xs font-mono text-slate-400 uppercase tracking-wider">Inspección de Token JWT</div>
                <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 font-mono text-xs min-h-[220px] overflow-y-auto">
                  {oidcTokenData ? (
                    <pre className="text-emerald-400 whitespace-pre-wrap">
                      {JSON.stringify(oidcTokenData, null, 2)}
                    </pre>
                  ) : (
                    <div className="h-full flex flex-col items-center justify-center text-slate-600 py-12">
                      <Key className="w-8 h-8 mb-2 opacity-40" />
                      <p>Sin token activo. Realice la autenticación OIDC.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 07: Load Testing (Prueba de Estrés) */}
        {activeTab === 'loadtest' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-white">07. Módulo de Prueba de Estrés (Load Testing)</h3>
              <p className="text-xs text-slate-400 mt-0.5">Auditoría de rendimiento concurrente por segundo para microservicios y endpoints locales.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <form onSubmit={handleRunLoadTest} className="bg-slate-900/60 p-5 rounded-xl border border-slate-800 space-y-4">
                <div className="text-xs font-mono text-slate-400 uppercase tracking-wider">Parámetros de Prueba</div>
                
                <div>
                  <label className="text-xs text-slate-400 block mb-1">Endpoint Objetivo</label>
                  <select
                    value={loadEndpoint}
                    onChange={e => setLoadEndpoint(e.target.value)}
                    className="w-full bg-slate-950 text-white font-mono text-xs px-3 py-2 rounded-lg border border-slate-800 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="/api/status">/api/status (Health & Services)</option>
                    <option value="/api/redis/keys">/api/redis/keys (Redis Ephemeral)</option>
                    <option value="/api/diagnose/dns">/api/diagnose/dns (DNS Resolution)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-slate-400 block mb-1">Peticiones Concurrentes por Segundo (RPS): {loadRps}</label>
                  <input
                    type="range"
                    min="10"
                    max="500"
                    step="10"
                    value={loadRps}
                    onChange={e => setLoadRps(Number(e.target.value))}
                    className="w-full accent-cyan-400 bg-slate-950"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                    <span>10 RPS</span>
                    <span>250 RPS</span>
                    <span>500 RPS</span>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-slate-400 block mb-1">Duración (Segundos): {loadDuration}s</label>
                  <input
                    type="range"
                    min="1"
                    max="15"
                    value={loadDuration}
                    onChange={e => setLoadDuration(Number(e.target.value))}
                    className="w-full accent-cyan-400 bg-slate-950"
                  />
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                    <span>1s</span>
                    <span>7s</span>
                    <span>15s</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={runningLoadTest}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs rounded-lg transition-colors shadow-lg shadow-cyan-500/20 disabled:opacity-50"
                >
                  {runningLoadTest ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                  <span>Ejecutar Prueba de Estrés ({loadRps * loadDuration} peticiones total)</span>
                </button>
              </form>

              <div className="lg:col-span-2 bg-slate-900/60 p-5 rounded-xl border border-slate-800 space-y-4">
                <div className="text-xs font-mono text-slate-400 uppercase tracking-wider">Resultados y Auditoría de Throughput</div>

                {runningLoadTest ? (
                  <div className="h-64 flex flex-col items-center justify-center text-cyan-400 gap-3 font-mono text-xs">
                    <RefreshCw className="w-8 h-8 animate-spin" />
                    <p>Ejecutando prueba de carga concurrente a {loadRps} RPS...</p>
                  </div>
                ) : loadResult ? (
                  <div className="space-y-4 font-mono text-xs">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                      <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800">
                        <div className="text-slate-500 text-[11px]">TOTAL PETICIONES</div>
                        <div className="text-white font-semibold mt-1 text-sm tabular-nums">{loadResult.metrics.totalRequests}</div>
                      </div>
                      <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800">
                        <div className="text-slate-500 text-[11px]">EXITOSAS (200 OK)</div>
                        <div className="text-emerald-400 font-semibold mt-1 text-sm tabular-nums">{loadResult.metrics.successCount}</div>
                      </div>
                      <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800">
                        <div className="text-slate-500 text-[11px]">TASA DE ERROR</div>
                        <div className={`font-semibold mt-1 text-sm tabular-nums ${loadResult.metrics.errorRate > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                          {loadResult.metrics.errorRate}%
                        </div>
                      </div>
                      <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800">
                        <div className="text-slate-500 text-[11px]">LATENCIA PROMEDIO</div>
                        <div className="text-cyan-300 font-semibold mt-1 text-sm tabular-nums">{loadResult.metrics.avgLatencyMs} ms</div>
                      </div>
                      <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800">
                        <div className="text-slate-500 text-[11px]">P95 LATENCIA</div>
                        <div className="text-indigo-300 font-semibold mt-1 text-sm tabular-nums">{loadResult.metrics.p95LatencyMs} ms</div>
                      </div>
                      <div className="bg-slate-950 p-3.5 rounded-lg border border-slate-800">
                        <div className="text-slate-500 text-[11px]">THROUGHPUT REAL</div>
                        <div className="text-emerald-300 font-semibold mt-1 text-sm tabular-nums">{loadResult.metrics.throughputRps} RPS</div>
                      </div>
                    </div>

                    <div className="bg-slate-950 p-4 rounded-lg border border-slate-800 flex items-center justify-between">
                      <div className="text-slate-400">Endpoint Auditado: <span className="text-cyan-400">{loadResult.targetEndpoint}</span></div>
                      <span className="text-emerald-400 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> Auditoría Superada</span>
                    </div>
                  </div>
                ) : (
                  <div className="h-64 flex flex-col items-center justify-center text-slate-600 font-mono text-xs">
                    <Activity className="w-8 h-8 mb-2 opacity-40" />
                    <p>Configure los parámetros y ejecute la prueba de estrés.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-slate-800 bg-slate-900/50 py-6 px-6 text-center text-xs text-slate-500 font-mono">
        <p>Luminax Localhost Diagnostic Engine · Ecosistema resiliente sin persistencia de intenciones personales.</p>
      </footer>
    </div>
  );
}
