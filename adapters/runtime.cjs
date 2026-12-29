const { execFile, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { setTimeout: delay } = require('node:timers/promises');
const { codexQuota, antigravityQuota, deepSeekBalance } = require('./quota.cjs');

const home = process.env.USERPROFILE || process.env.HOME || '';
const dataRoot = process.env.APPDATA || process.env.LOCALAPPDATA || path.join(home,'.config');
const GEMINI_RELAY_ROOT = process.env.GEMINI_RELAY_ROOT || '';
const keyNames = {codex:'OPENAI_API_KEY',gemini:'GEMINI_API_KEY',claude:'ANTHROPIC_API_KEY',deepseek:'DEEPSEEK_API_KEY'};
// Local clients use their own sign-in. Do not leak unrelated provider keys
// into another client or let inherited keys override an account selection.
const privateNames = new Set([...Object.values(keyNames),'ANTHROPIC_AUTH_TOKEN','GOOGLE_API_KEY',
  'CODEX_API_KEY','ANTIGRAVITY_LS_ADDRESS','ANTIGRAVITY_CSRF_TOKEN','GH_TOKEN','GITHUB_TOKEN']);
function clientEnvironment(overrides = {}) {
  const env = {};
  for (const [name,value] of Object.entries(process.env)) {
    if (!privateNames.has(name.toUpperCase())) env[name]=value;
  }
  return {...env,...overrides};
}
let savedKey = () => '';
function setKeyProvider(read) { savedKey = read; }
async function apiKey(id) { return await savedKey(id) || process.env[keyNames[id]] || ''; }
async function connectionFor(id,requested,hasAccount) {
  if (id==='deepseek'||id==='claude') return 'api-key';
  if (requested==='api-key'||requested==='account-session') return requested;
  return hasAccount || !await apiKey(id) ? 'account-session' : 'api-key';
}
// Child processes need real filesystem paths outside the Electron archive.
const adapterDir = __dirname.replace(/([\\/])app\.asar(?=[\\/])/, '$1app.asar.unpacked');
const childCwd = path.resolve(adapterDir, '..');
const GEMINI_RELAY_BRIDGE = path.join(adapterDir, 'gemini-relay-bridge.py');
const CLAUDE_SETTINGS_PATH = path.join(home, '.claude', 'settings.json');
const PYTHON_CANDIDATES = [process.env.PYTHON_PATH, 'python', 'py'].filter(Boolean);
const ANTIGRAVITY_ROOT = path.join(home, '.gemini', 'antigravity');
const ANTIGRAVITY_THREADS_DIR = path.join(dataRoot, 'ModelJam');
const ANTIGRAVITY_THREADS_PATH = path.join(ANTIGRAVITY_THREADS_DIR, 'gemini-threads.json');
const antigravity = require('./antigravity.cjs');
let geminiSession = null;

// The desktop app and the CLI both authenticate through the same local Codex
// account session. Keep one app-server alive so ModelJam does not pay the CLI
// startup cost for every message.
let codexAppServer = null;
let startingCodex = null;
let antigravityConfigPromise = null;
const antigravityThreads = new Map(Object.entries(readJsonStore(ANTIGRAVITY_THREADS_PATH)));
const interruptedGemini = new Set();

const THREAD_STORE_DIR = path.join(dataRoot, 'ModelJam');
const THREAD_STORE_PATH = path.join(THREAD_STORE_DIR, 'codex-threads.json');

function readThreadStore() {
  try {
    const value = JSON.parse(fs.readFileSync(fs.existsSync(THREAD_STORE_PATH) ? THREAD_STORE_PATH :
      path.join(dataRoot,'Relay','codex-threads.json'), 'utf8'));
    return value && typeof value === 'object' ? value : {};
  } catch (_) {
    return {};
  }
}

function writeThreadStore(threads) {
  try {
    fs.mkdirSync(THREAD_STORE_DIR, { recursive: true });
    fs.writeFileSync(THREAD_STORE_PATH, JSON.stringify(threads, null, 2), 'utf8');
  } catch (_) {}
}

function readJsonStore(filePath) {
  try {
    const value = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return value && typeof value === 'object' ? value : {};
  } catch (_) {
    return {};
  }
}

function writeJsonStore(filePath, value) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(value, null, 2), 'utf8');
  } catch (_) {}
}

class CodexAppServerClient {
  constructor(executable) {
    this.executable = executable;
    this.child = null;
    this.buffer = '';
    this.nextId = 1;
    this.pending = new Map();
    this.runsByThread = new Map();
    this.runsByTurn = new Map();
    this.threads = new Map(Object.entries(readThreadStore()));
    this.resumedThreads = new Set();
    this.ready = null;
  }

  async start() {
    if (this.child && !this.child.killed) { await this.ready; return this; }
    this.child = spawn(this.executable, ['app-server', '--forced-login-method', 'chatgpt'], {
      cwd: childCwd,
      env: clientEnvironment(),
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe']
    });
    this.buffer = '';
    this.ready = this.initialize();
    this.child.stdout.setEncoding('utf8');
    this.child.stdout.on('data', chunk => this.consume(chunk));
    this.child.stderr.on('data', chunk => {
      // The app-server writes diagnostics to stderr. They are useful during
      // development but should not be rendered as adapter output.
      if (process.env.RELAY_DEBUG_ADAPTERS === '1') process.stderr.write(chunk);
    });
    this.child.on('error', error => this.fail(error));
    this.child.on('exit', (code, signal) => {
      this.fail(new Error(`Codex app-server exited (${code ?? signal ?? 'unknown'}).`));
      this.child = null;
      this.ready = null;
    });
    await this.ready;
    return this;
  }

  consume(chunk) {
    this.buffer += chunk;
    const lines = this.buffer.split(/\r?\n/);
    this.buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.trim()) continue;
      let event;
      try { event = JSON.parse(line); } catch (_) { continue; }
      if (Object.prototype.hasOwnProperty.call(event, 'id')) {
        const pending = this.pending.get(String(event.id));
        if (!pending) continue;
        this.pending.delete(String(event.id));
        if (event.error) pending.reject(new Error(event.error.message || 'Codex app-server request failed.'));
        else pending.resolve(event.result);
        continue;
      }
      this.handleNotification(event);
    }
  }

  handleNotification(event) {
    const params = event.params || {};
    const turnId = params.turnId || params.turn?.id;
    const context = (turnId && this.runsByTurn.get(turnId)) ||
      (params.threadId && this.runsByThread.get(params.threadId));
    if (!context || (turnId && context.turnId && turnId !== context.turnId)) return;
    if (turnId && !context.turnId && context.earlyEvents) {
      // The start response and the first deltas can arrive in the same chunk.
      // Wait for the id so a late event from an interrupted turn cannot be used.
      context.earlyEvents.push(event);
      return;
    }
    if (event.method === 'item/completed' && params.item?.type === 'agentMessage') {
      if (params.item.phase !== 'commentary' && params.item.text) context.finalText = params.item.text;
      return;
    }
    if (event.method === 'item/agentMessage/delta') {
      if (typeof params.delta === 'string') context.text += params.delta;
      return;
    }
    if (event.method === 'turn/completed') {
      const turn = params.turn || {};
      const answer = turn.items?.filter(item => item?.type === 'agentMessage' && item.phase !== 'commentary').at(-1);
      context.text = answer?.text || context.finalText || context.text;
      this.finishRun(context, turn.status === 'completed' && !turn.error, turn.error?.message || 'Codex turn did not complete.');
      return;
    }
    if (event.method === 'error' && params.willRetry !== true) {
      this.finishRun(context, false, params.error?.message || params.additionalDetails || 'Codex turn failed.');
    }
  }

  finishRun(context, ok, message) {
    if (context.finished) return;
    context.finished = true;
    if (this.runsByThread.get(context.threadId) === context) this.runsByThread.delete(context.threadId);
    if (context.turnId) this.runsByTurn.delete(context.turnId);
    clearTimeout(context.timeout);
    context.resolve(ok && context.text.trim() ? { ok: true, text: context.text.trim() } : { ok: false, code: ok ? 'empty' : 'process', message: ok ? 'Codex returned no text.' : message });
  }

  fail(error) {
    for (const pending of this.pending.values()) pending.reject(error);
    this.pending.clear();
    for (const context of this.runsByThread.values()) this.finishRun(context, false, error.message);
    this.runsByThread.clear();
    this.runsByTurn.clear();
  }

  request(method, params, timeout = 30000) {
    return new Promise((resolve, reject) => {
      if (!this.child || this.child.killed || !this.child.stdin.writable) {
        reject(new Error('Codex app-server is not running.'));
        return;
      }
      const id = String(this.nextId++);
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Codex app-server timed out on ${method}.`));
      }, timeout);
      this.pending.set(id, {
        resolve: value => { clearTimeout(timer); resolve(value); },
        reject: error => { clearTimeout(timer); reject(error); }
      });
      this.child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  }

  async initialize() {
    await this.request('initialize', { clientInfo: { name: 'modeljam', title: 'ModelJam', version: '0.1.0' } });
  }

  async listModels() {
    await this.start();
    const result = await this.request('model/list', { includeHidden: false, limit: 100 });
    return (result?.data || []).map(model => ({
      id: model.id,
      label: model.displayName || model.model || model.id,
        isDefault: model.isDefault === true,
      reasoningEfforts: (model.supportedReasoningEfforts || []).map(item => item.reasoningEffort).filter(Boolean),
      defaultReasoningEffort: model.defaultReasoningEffort || null
    })).filter(model => model.id);
  }

  async readLimits() {
    await this.start();
    return this.request('account/rateLimits/read', {}, 12000);
  }

  async run({ runId, prompt, model, effort, roomId, signal }) {
    await this.start();
    signal.throwIfAborted();
    // A room owns one conversation thread. Model changes are turn-level
    // overrides so the conversation context remains continuous when the user
    // switches between account-backed models.
    const threadKey = roomId || 'default';
    let threadId = this.threads.get(threadKey);
    if (threadId && !this.resumedThreads.has(threadId)) {
      try {
        await this.request('thread/resume', {
          threadId,
          cwd: childCwd,
          model: null,
          modelProvider: null,
          approvalPolicy: 'never',
          sandbox: 'read-only',
          excludeTurns: true
        });
        this.resumedThreads.add(threadId);
      } catch (_) {
        this.threads.delete(threadKey);
        writeThreadStore(Object.fromEntries(this.threads));
        threadId = null;
      }
    }
    signal.throwIfAborted();
    if (!threadId) {
      const thread = await this.request('thread/start', {
        cwd: childCwd,
        ephemeral: false,
        model: model || null,
        modelProvider: null,
        approvalPolicy: 'never',
        sandbox: 'read-only',
        threadSource: 'app'
      });
      threadId = thread?.thread?.id;
      if (threadId) {
        this.threads.set(threadKey, threadId);
        this.resumedThreads.add(threadId);
        writeThreadStore(Object.fromEntries(this.threads));
      }
    }
    if (!threadId) return { ok: false, code: 'protocol', message: 'Codex did not return a thread id.' };
    signal.throwIfAborted();
    if (this.runsByThread.has(threadId)) return { ok: false, code: 'busy', message: 'The previous Codex turn is still stopping. Try again in a moment.' };
    const context = { runId, threadId, turnId: null, text: '', earlyEvents: [], finished: false, resolve: null, timeout: null };
    const result = new Promise(resolve => { context.resolve = resolve; });
    context.timeout = setTimeout(() => this.finishRun(context, false, 'Codex turn timed out.'), 180000);
    this.runsByThread.set(threadId, context);
    const onAbort = () => { void this.interrupt(context); };
    try {
      const turn = await this.request('turn/start', {
        threadId,
        input: [{ type: 'text', text: prompt }],
        model: model || null,
        effort: effort || null,
        approvalPolicy: 'never',
        sandboxPolicy: { type: 'readOnly' }
      });
      context.turnId = turn?.turn?.id || null;
      const early = context.earlyEvents;
      context.earlyEvents = null;
      for (const event of early) this.handleNotification(event);
      if (!context.finished) {
        if (context.turnId) this.runsByTurn.set(context.turnId, context);
        if (signal.aborted) onAbort();
        else signal.addEventListener('abort', onAbort, { once: true });
      }
    } catch (error) {
      this.finishRun(context, false, error.message);
    }
    const response = await result;
    signal.removeEventListener('abort', onAbort);
    return response;
  }

  async interrupt(context) {
    if (!context?.threadId || !context?.turnId) {
      this.finishRun(context, false, 'Cancelled');
      return;
    }
    try { await this.request('turn/interrupt', { threadId: context.threadId, turnId: context.turnId }, 10000); } catch (_) {}
    this.finishRun(context, false, 'Cancelled');
  }

  close() {
    if (this.child && !this.child.killed) this.child.kill();
    this.child = null;
  }
}

async function getCodexAppServer(knownExecutable) {
  if (startingCodex) return startingCodex;
  if (codexAppServer?.child && !codexAppServer.child.killed) return codexAppServer;
  startingCodex = (async () => {
    const executable = knownExecutable || await findCodex();
    if (!executable) throw new Error('Codex CLI was not found on this computer.');
    const server = new CodexAppServerClient(executable.path);
    try {
      await server.start();
      codexAppServer = server;
      return server;
    } catch (error) {
      server.close();
      throw error;
    }
  })();
  try { return await startingCodex; }
  finally { startingCodex = null; }
}

function runExec(file, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, env: clientEnvironment(), timeout: options.timeout || 20000, maxBuffer: 1024 * 1024, ...options }, (error, stdout, stderr) => {
      if (error) {
        error.stdout = stdout;
        error.stderr = stderr;
        reject(error);
        return;
      }
      resolve({ stdout: stdout || '', stderr: stderr || '' });
    });
  });
}

async function findAntigravityConfig() {
  if (process.env.ANTIGRAVITY_LS_ADDRESS && process.env.ANTIGRAVITY_CSRF_TOKEN) {
    return {
      address: process.env.ANTIGRAVITY_LS_ADDRESS,
      csrfToken: process.env.ANTIGRAVITY_CSRF_TOKEN,
      executable: process.env.ANTIGRAVITY_AGENTAPI_EXE || path.join(process.env.LOCALAPPDATA || '', 'Programs', 'antigravity', 'resources', 'bin', 'language_server.exe')
    };
  }
  const daemonDir = path.join(ANTIGRAVITY_ROOT, 'daemon');
  let files = [];
  try { files = fs.readdirSync(daemonDir).filter(name => /^hub_\d+\.json$/.test(name)).sort().reverse(); } catch (_) { return null; }
  for (const name of files) {
    try {
      const hub = JSON.parse(fs.readFileSync(path.join(daemonDir, name), 'utf8'));
      const port=Number(hub?.httpPort);
      if (!Number.isInteger(port) || port<1 || port>65535 || !hub.csrfToken) continue;
      const response = await fetch(`http://127.0.0.1:${port}/healthz`, { redirect:'error',signal: AbortSignal.timeout(1200) });
      if (!response.ok) continue;
      return {
        address: `127.0.0.1:${port}`,
        csrfToken: hub.csrfToken,
        executable: process.env.ANTIGRAVITY_AGENTAPI_EXE || path.join(process.env.LOCALAPPDATA || '', 'Programs', 'antigravity', 'resources', 'bin', 'language_server.exe')
      };
    } catch (_) {}
  }
  return null;
}

async function getAntigravityConfig() {
  if (!antigravityConfigPromise) antigravityConfigPromise = findAntigravityConfig();
  const config = await antigravityConfigPromise;
  if (!config) antigravityConfigPromise = null;
  return config;
}

function antigravityCommand(config, args, timeout = 30000, signal) {
  signal?.throwIfAborted();
  return new Promise((resolve) => {
    const child = spawn(config.executable, ['agentapi', ...args], {
      cwd: childCwd,
      windowsHide: true, signal,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: clientEnvironment({ ANTIGRAVITY_LS_ADDRESS: config.address, ANTIGRAVITY_CSRF_TOKEN: config.csrfToken })
    });
    let stdout = '';
    const timer = setTimeout(() => {
      try { child.kill(); } catch (_) {}
      resolve({ ok: false, code: 'timeout', message: 'Antigravity agent timed out.' });
    }, timeout);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.resume();
    child.on('error', () => { clearTimeout(timer); resolve({ ok: false, code:'process',message:'Antigravity did not complete this turn.' }); });
    child.on('close', code => {
      clearTimeout(timer);
      if (code !== 0) return resolve({ok:false,code:'process',message:'Antigravity did not complete this turn.'});
      try {
        const result = JSON.parse(stdout.trim() || '{}');
        if (result.error) return resolve({ok:false,code:'provider',message:'Antigravity did not complete this turn.'});
        resolve({ ok: true, ...result });
      } catch (_) {
        resolve({ ok: false, code: 'protocol', message: 'Antigravity returned invalid output.' });
      }
    });
  });
}

async function readAntigravityResponse(dbPath, afterStep = -1, signal) {
  signal?.throwIfAborted();
  return antigravity.readStep(dbPath,afterStep,signal);
}

async function antigravityIdle(config, conversationId, signal) {
  const meta = await fetchJson(`http://${config.address}/product.v1.ConversationService/GetConversation`, {
    method: 'POST', signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    headers: { 'content-type': 'application/json', 'Connect-Protocol-Version': '1', 'x-antigravity-csrf-token': config.csrfToken },
    body: JSON.stringify({ conversationId })
  });
  return meta?.state?.runState === 'RUN_STATE_IDLE';
}

async function waitForAntigravityResponse(config, conversationId, afterStep, signal, timeout = 180000) {
  const dbPath = path.join(ANTIGRAVITY_ROOT, 'conversations', `${conversationId}.db`);
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const response = await readAntigravityResponse(dbPath, afterStep, signal);
    if (response?.ok && response.text) return response;
    try {
      if (response?.code === 'no-new-response' && await antigravityIdle(config, conversationId, signal)) {
        return { ok: false, code: 'empty', message: 'Antigravity returned no text.' };
      }
    } catch (_) {}
    await delay(700, undefined, { signal });
  }
  return { ok: false, code: 'timeout', message: 'Antigravity did not return a response in time.' };
}

async function runAntigravity({ prompt, model, roomId, signal }) {
  const config = await getAntigravityConfig();
  if (!config) return { ok: false, code: 'missing-config', message: 'Open Antigravity and sign in to Gemini first.' };
  // The local Antigravity agent accepts the model only at conversation creation.
  // Resume that model's own conversation when switching back to it.
  const requestedModel = model || 'pro';
  const key = JSON.stringify([roomId || 'default',requestedModel]);
  const previous=antigravityThreads.get(key);
  const conversationId=antigravity.isConversation(previous)?previous:null;
  // Stopping the local reader may not stop a turn already accepted by the
  // external app. Never use its late reply to start another handoff.
  if (conversationId && interruptedGemini.has(conversationId)) {
    if (!await antigravityIdle(config, conversationId, signal)) {
      return { ok: false, code: 'busy', message: 'The previous Gemini turn is still finishing. Try again shortly.' };
    }
    interruptedGemini.delete(conversationId);
  }
  const existingDb = conversationId ? path.join(ANTIGRAVITY_ROOT, 'conversations', `${conversationId}.db`) : '';
  const before = conversationId ? await readAntigravityResponse(existingDb, -1, signal) : { step: -1 };
  if (conversationId && !before.ok && before.code !== 'no-new-response') return before;
  let command;
  if (conversationId) {
    command = await antigravityCommand(config, ['send-message', conversationId, prompt], 30000, signal);
  } else {
    command = await antigravityCommand(config, ['new-conversation', `--model=${requestedModel}`, '--title=ModelJam', prompt], 30000, signal);
  }
  if (!command.ok) {
    if (conversationId && (signal.aborted || command.code === 'timeout')) interruptedGemini.add(conversationId);
    return command;
  }
  const id = conversationId || command.response?.newConversation?.conversationId;
  if (!antigravity.isConversation(id)) return {ok:false,code:'protocol',message:'Antigravity did not return a conversation id.'};
  if (!conversationId) {
    antigravityThreads.set(key, id);
    writeJsonStore(ANTIGRAVITY_THREADS_PATH, Object.fromEntries(antigravityThreads));
  }
  try {
    const response = await waitForAntigravityResponse(config, id, before.step ?? -1, signal);
    if (response.code === 'timeout') interruptedGemini.add(id);
    return response;
  } finally {
    if (signal.aborted) interruptedGemini.add(id);
  }
}

async function findPython() {
  for (const candidate of PYTHON_CANDIDATES) {
    try {
      await runExec(candidate, ['--version'], { timeout: 5000 });
      return candidate;
    } catch (_) {}
  }
  return null;
}

function claudeConfig(env) {
  const token=env?.ANTHROPIC_API_KEY || env?.ANTHROPIC_AUTH_TOKEN;
  if (!token) return null;
  const endpoint=new URL(env.ANTHROPIC_BASE_URL||'https://api.anthropic.com');
  const local=endpoint.protocol==='http:' && ['localhost','127.0.0.1','[::1]'].includes(endpoint.hostname);
  if ((!local && endpoint.protocol!=='https:') || endpoint.username || endpoint.password || endpoint.search || endpoint.hash)
    throw new Error('Invalid Claude endpoint');
  const baseUrl=endpoint.href.replace(/\/+$/,'').replace(/\/v1$/,'');
  return {token,baseUrl,bearer:!env.ANTHROPIC_API_KEY,gateway:endpoint.hostname==='api.anthropic.com'?undefined:endpoint.host};
}
function claudeHeaders(config) {
  return {'anthropic-version':'2023-06-01',...(config.bearer ?
    {authorization:'Bearer '+config.token} : {'x-api-key':config.token})};
}
async function readClaudeConfig() {
  const own=await savedKey('claude');
  if (own) return claudeConfig({ANTHROPIC_API_KEY:own});
  const override=claudeConfig(process.env);
  if(override) return override;
  let settings;
  try {settings=JSON.parse(fs.readFileSync(CLAUDE_SETTINGS_PATH,'utf8'));}
  catch {return null;}
  return claudeConfig(settings?.env);
}

function hasGeminiRelayConfig() {
  return Boolean(GEMINI_RELAY_ROOT && path.isAbsolute(GEMINI_RELAY_ROOT)) &&
    fs.existsSync(path.join(GEMINI_RELAY_ROOT, 'relay_runtime.py')) &&
    fs.existsSync(path.join(GEMINI_RELAY_ROOT, 'profile', 'relay-key.dpapi'));
}

async function runPythonBridge(payload, timeout = 120000, signal) {
  const python = await findPython();
  return new Promise(resolve => {
    if (!python) return resolve({ ok: false, code: 'missing-runtime', message: 'Python is required for the local Gemini account adapter.' });
    if (signal?.aborted) return resolve({ ok: false, code: 'cancelled', message: 'Stopped' });
    const child = spawn(python, [GEMINI_RELAY_BRIDGE], {
      cwd: childCwd, windowsHide: true, signal, stdio: ['pipe', 'pipe', 'pipe'],
      env: clientEnvironment({ GEMINI_RELAY_ROOT, PYTHONIOENCODING: 'utf-8' })
    });
    let stdout = '';
    const timer = setTimeout(() => {
      try { child.kill(); } catch (_) {}
      resolve({ ok: false, code: 'timeout', message: 'Gemini local account adapter timed out.' });
    }, timeout);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.resume();
    const fail=()=>{clearTimeout(timer);resolve({ok:false,code:'process',message:'Gemini local account adapter failed.'});};
    child.on('error',fail);
    child.stdin.on('error',fail);
    child.on('close', code => {
      clearTimeout(timer);
      if (code !== 0) return fail();
      try { resolve(JSON.parse(stdout.trim())); }
      catch (_) { resolve({ ok: false, code: 'protocol', message: 'Gemini bridge returned invalid output.' }); }
    });
    child.stdin.end(JSON.stringify(payload));
  });
}

async function findCodex() {
  const npm = process.env.APPDATA && path.join(process.env.APPDATA,'npm','node_modules','@openai','codex');
  const triple = process.arch==='arm64' ? 'aarch64-pc-windows-msvc' : 'x86_64-pc-windows-msvc';
  const candidates = [process.env.CODEX_CLI_PATH, 'codex',
    npm && path.join(npm,'node_modules','@openai','codex-win32-'+process.arch,'vendor',triple,'codex','codex.exe'),
    npm && path.join(npm,'vendor',triple,'codex','codex.exe'),
    home && path.join(home,'.local','bin',process.platform==='win32'?'codex.exe':'codex')];
  for (const candidate of candidates.filter(Boolean)) {
    try {
      const result = await runExec(candidate, ['--version'], { timeout: 6000 });
      return { path: candidate, version: result.stdout.trim() };
    } catch (_) {}
  }
  if (process.platform==='win32') try {
    const shell=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
    const {stdout}=await runExec(shell,['-NoProfile','-NonInteractive','-Command',
      '(Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1).InstallLocation'],{timeout:6500});
    if (path.isAbsolute(stdout.trim())) {
      const file=path.join(stdout.trim(),'app','resources','codex.exe');
      const version=await runExec(file,['--version'],{timeout:6000});
      return {path:file,version:version.stdout.trim()};
    }
  } catch {}
  return null;
}

async function codexHealth() {
  const executable = await findCodex();
  if (!executable) return { available: false, state: 'missing', label: 'Codex CLI not found' };
  try {
    const result = await runExec(executable.path, ['login', 'status'], { timeout: 10000 });
    const auth=`${result.stdout}\n${result.stderr}`;
    const loggedIn=/\blogged in\b/i.test(auth) && !/\bnot logged in\b|api[ -]?key/i.test(auth);
    if (!loggedIn) return { available: false, state: 'missing-config', label: 'Codex account needs sign-in', version: executable.version };
    try {
      const server=await getCodexAppServer(executable);
      const models=await server.listModels();
      return { available: true, state: 'connected', label: 'Codex account connected', version: executable.version, models };
    } catch (_) {
      return { available: true, state: 'connected', label: 'Codex account connected', version: executable.version };
    }
  } catch (_) {
    return { available: false, state: 'missing-config', label: 'Codex account needs sign-in', version: executable.version };
  }
}

async function apiHealth(id) {
  let present=false,gateway;
  try {
    if (id==='claude') {
      const config=await readClaudeConfig();
      gateway=config?.gateway;
      present=Boolean(config);
    } else present=Boolean(await apiKey(id));
  }
  catch {return {available:false,state:'missing-config',label:'Saved key unavailable'};}
  if (!present) return {available:false,state:'missing-config',label:'Add an API key'};
  try {
    const found=await discoverModels(id,'api-key');
    if (found.ok) return {available:true,state:'connected',source:'api-key',label:'API connected',models:found.models,gateway:found.gateway};
    return {available:false,state:'missing-config',label:'Add an API key'};
  } catch (error) {
    if (error.status===401) return {available:false,state:'missing-config',label:'API key rejected',gateway};
    if (error.status===403) return {available:false,state:'unavailable',label:'Model list access denied',gateway};
    // An authorized deployment can allow generation but disallow listing models.
    if ([404,405].includes(error.status)) return {available:true,state:'manual',source:'api-key',label:'Set a model ID'};
    return {available:false,state:'unavailable',label:'Could not reach the provider'};
  }
}
async function checkProvider(id, requested) {
  if (!Object.hasOwn(keyNames,id)) return {available:false,state:'missing-config',label:'Unknown adapter.'};
  if (id==='claude'||id==='deepseek'||requested==='api-key') return {...await apiHealth(id),access:'api-key'};
  let account;
  if (id==='codex') account=await codexHealth();
  else {
    antigravityConfigPromise=null;
    const config=await getAntigravityConfig();
    if (config && fs.existsSync(config.executable)) {
      account={available:true,state:'connected',label:'Gemini via Antigravity',source:'antigravity'};
    } else if (agyTool()) {
      // An installed CLI alone is not a connection. Only offer model IDs the
      // signed-in session actually returns. This check never sends a prompt.
      const found=await localGeminiModels();
      if (!found.aliases && found.models.length)
        account={available:true,state:'connected',label:'Gemini via Antigravity',source:'agy',models:found.models};
    }
    if (!account && hasGeminiRelayConfig()) {
      const python=await findPython();
      account=python?{available:true,state:'connected',label:'Gemini account connected',source:'local-session'}:
        {available:false,state:'missing',label:'Python 3 is required for the local account'};
    }
    account||={available:false,state:'missing-config',label:'Open Antigravity and sign in to Gemini first.'};
    geminiSession=account.source || null;
  }
  if (!account.available && !requested && await connectionFor(id,requested,false)==='api-key')
    return {...await apiHealth(id), access:'api-key'};
  return {...account,access:'account-session'};
}
async function health(access={}) {
  antigravityConfigPromise=null;
  const entries=await Promise.all(Object.keys(keyNames).map(async id=>{
    try {return [id, await checkProvider(id,access?.[id])];}
    catch {return [id,{available:false,state:'unavailable',label:'Could not reach the provider'}];}
  }));
  return Object.fromEntries(entries);
}
async function runCodex(payload) {
  try {
    const server = await getCodexAppServer();
    return await server.run(payload.model==='account-default' ? {...payload, model:null, effort:null} : payload);
  } catch (error) {
    return { ok: false, code: 'process', message: error.message };
  }
}

async function fetchJson(url, options) {
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12000),...options});
  if (!response.ok) {
    // Some providers echo a prefix of the supplied secret in their error body.
    const error=new Error(response.status===401?'API key rejected':
      response.status===403?'Provider denied the request.':
      response.status===429?'Rate limit reached. Try again later.':
      response.status===404?'The selected model or endpoint is unavailable.':
      'Provider returned HTTP '+response.status);
    error.status=response.status;
    throw error;
  }
  try {return JSON.parse(await response.text());}
  catch {throw new Error('Invalid provider response');}
}

async function runOpenAI({prompt,model,effort,signal}) {
  const key=await apiKey('codex');
  if (!key) return {ok:false,code:'missing-config',message:'Add an API key'};
  const request={model,input:prompt,store:false};
  if (supportsOpenAIReasoning(model) && ['low','medium','high'].includes(effort)) request.reasoning={effort};
  const body=await fetchJson('https://api.openai.com/v1/responses',{
    method:'POST',signal,headers:{'content-type':'application/json',authorization:'Bearer '+key},
    body:JSON.stringify(request)
  });
  const text=body.output?.filter(item=>item.type==='message'&&item.role==='assistant')
    .flatMap(item=>item.content||[]).filter(part=>part.type==='output_text').map(part=>part.text).join('\n').trim();
  return text?{ok:true,text}:{ok:false,code:'empty',message:'The model did not return a response.'};
}
function supportsOpenAIReasoning(model) { return /^(?:gpt-(?:[5-9]|\d{2,})|o[34])(?:[.-]|$)/.test(model); }

async function runGemini({prompt,model,roomId,signal,access}) {
  if (access!=='api-key') {
    if (access==='account-session' && geminiSession==='agy') {
      const tool=agyTool();
      if (!tool) return {ok:false,code:'missing-config',message:'Antigravity not found'};
      const threadKey=JSON.stringify(['agy',roomId||'default']);
      const reply=await antigravity.runHeadless({
        tool,dir:path.join(dataRoot,'ModelJam','workspace'),env:agyEnv(),model,prompt,signal,
        conversation:antigravityThreads.get(threadKey)
      });
      if(reply.ok && reply.thread) {
        antigravityThreads.set(threadKey,reply.thread);
        writeJsonStore(ANTIGRAVITY_THREADS_PATH,Object.fromEntries(antigravityThreads));
      }
      return reply.ok?{ok:true,text:reply.text}:reply;
    }
    if (await getAntigravityConfig()) return runAntigravity({prompt,model,roomId,signal});
    if ((access==='account-session'||!await apiKey('gemini')) && hasGeminiRelayConfig()) {
      return runPythonBridge({action:'run',prompt,model},120000,signal);
    }
    if (access==='account-session') return {ok:false,code:'missing-config',message:'Open Antigravity and sign in to Gemini first.'};
  }
  const key=await apiKey('gemini');
  if (!key) return {ok:false,code:'missing-config',message:'Add an API key'};
  const body = await fetchJson(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method:'POST',signal,headers:{'content-type':'application/json','x-goog-api-key':key},
    body:JSON.stringify({contents:[{role:'user',parts:[{text:prompt}]}]})
  });
  const text=body.candidates?.[0]?.content?.parts?.filter(part=>!part.thought).map(part=>part.text||'').join('').trim();
  return text ? {ok:true,text} : {ok:false,code:'empty',message:'Gemini returned no text.'};
}
async function runClaude({ prompt, model, signal }) {
  const config = await readClaudeConfig();
  if (!config) return { ok: false, code: 'missing-config', message: 'Connect a Claude account or set ANTHROPIC_API_KEY before using Claude.' };
  const body = await fetchJson(`${config.baseUrl}/v1/messages`, { method: 'POST', signal, headers: { 'content-type': 'application/json', ...claudeHeaders(config) }, body: JSON.stringify({ model: model || 'claude-sonnet-4-5', max_tokens: 2048, messages: [{ role: 'user', content: prompt }] }) });
  const text = body.content?.filter(part => part.type === 'text').map(part => part.text || '').join('')?.trim();
  return text ? { ok: true, text } : { ok: false, code: 'empty', message: 'Claude returned no text.' };
}

async function runDeepSeek({ prompt, model, signal }) {
  const key = await apiKey('deepseek');
  if (!key) return { ok: false, code: 'missing-config', message: 'Set DEEPSEEK_API_KEY before using DeepSeek.' };
  const body = await fetchJson('https://api.deepseek.com/chat/completions', { method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify({ model: model || 'deepseek-chat', messages: [{ role: 'user', content: prompt }], stream: false }) });
  const text = body.choices?.[0]?.message?.content?.trim();
  return text ? { ok: true, text } : { ok: false, code: 'empty', message: 'DeepSeek returned no text.' };
}

function agyTool() {
  const local=process.env.LOCALAPPDATA;
  return [
    process.env.ANTIGRAVITY_CLI_PATH,
    local && path.join(local,'agy','bin','agy.exe'),
    local && path.join(local,'ModelJam','tools','agy.exe'),
    local && path.join(local,'Conflux','tools','agy.exe'),
    path.join(home,'.local','bin',process.platform==='win32'?'agy.exe':'agy'),
    ...String(process.env.PATH||'').split(path.delimiter).filter(folder=>path.isAbsolute(folder))
      .map(folder=>path.join(folder,process.platform==='win32'?'agy.exe':'agy'))
  ].find(file=>file && path.isAbsolute(file) && fs.existsSync(file));
}
function agyEnv() {
  return clientEnvironment({ NO_COLOR:'1' });
}
function parseAntigravityModels(text) {
  const groups=new Map();
  for(const line of text.split(/\r?\n/)) {
    const row=/^\s*(gemini-[A-Za-z0-9_.-]+)\s+(.+?)\s*$/.exec(line);
    if (!row) continue;
    const [,id,name]=row;
    const variant=id.match(/-(low|medium|high|xhigh|max)$/);
    const base=variant?id.slice(0,-variant[0].length):id;
    if(!groups.has(base)) groups.set(base,{id,label:name.replace(/\s+\((low|medium|high|xhigh|max)\)$/i,''),variants:{}});
    if(variant) groups.get(base).variants[variant[1]]=id;
  }
  const order=['low','medium','high','xhigh','max'];
  return [...groups.values()].map(entry=>({...entry,reasoningEfforts:order.filter(e=>entry.variants[e]),
    defaultReasoningEffort:Object.keys(entry.variants)[0]}));
}
let pendingModelList;
async function localGeminiModels() {
  const tool=agyTool();
  if (tool) try {
    if (!pendingModelList) pendingModelList=runExec(tool,['models'],{cwd:childCwd,timeout:60000,env:agyEnv()})
      .then(({stdout})=>parseAntigravityModels(stdout)).finally(()=>{pendingModelList=null;});
    const models=await pendingModelList;
    if (models.length) return {ok:true,models};
  } catch {}
  // Aliases are accepted by Antigravity's local agent API even without agy.
  return {ok:true,aliases:true,models:[
    {id:'pro',label:'Gemini Pro'}, {id:'flash',label:'Gemini Flash'}, {id:'flash_lite',label:'Gemini Flash Lite'}
  ]};
}
// Validate a replacement against the official catalog before touching a working key.
// A proxy configured separately for another key must never receive this value.
async function validateKey(id,value) {
  if(!Object.hasOwn(keyNames,id) || typeof value!=='string' || !/^[!-~]{4,2048}$/.test(value))
    return {ok:false,label:'Enter a valid API key.'};
  try {
    const result=await discoverModels(id,'api-key',value);
    return result.ok?{ok:true,models:result.models}:{ok:false,label:'API key rejected'};
  } catch(error) {
    const label=error.status===401?'API key rejected':error.status===403?'Model list access denied':'Could not reach the provider';
    return {ok:false,label};
  }
}
async function discoverModels(agentId,access,candidate) {
  if (agentId==='codex' && access!=='api-key') {
    const server=await getCodexAppServer();
    return {ok:true,models:await server.listModels()};
  }
  if (agentId==='gemini' && access!=='api-key') {
    if (geminiSession==='agy' || await getAntigravityConfig()) return localGeminiModels();
    if (hasGeminiRelayConfig()) return runPythonBridge({action:'models'},30000);
    if (access==='account-session') return {ok:false,message:'Open Antigravity and sign in to Gemini first.'};
  }
  if (!Object.hasOwn(keyNames,agentId)) return {ok:false,message:'Unknown adapter.'};
  const claude=agentId==='claude'?(candidate?{token:candidate,baseUrl:'https://api.anthropic.com'}:await readClaudeConfig()):null;
  const key=agentId==='claude'?claude?.token:(candidate||await apiKey(agentId));
  if (!key) return {ok:false,code:'missing-config',message:'Add an API key'};
  if (agentId==='gemini') {
    const body=await fetchJson('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000',{ headers:{'x-goog-api-key':key} });
    const models=(body.models||[]).filter(model=>model.supportedGenerationMethods?.includes('generateContent'))
      .map(model=>({id:String(model.name||'').replace(/^models\//,''),label:model.displayName||model.name}))
      .filter(model=>model.id && !/image|audio|embedding|tts|robotics/i.test(model.id));
    return {ok:true,models};
  }
  const url=claude?claude.baseUrl+'/v1/models':agentId==='codex'?'https://api.openai.com/v1/models':'https://api.deepseek.com/models';
  const headers=claude?claudeHeaders(claude):{authorization:'Bearer '+key};
  const body=await fetchJson(url,{headers});
  let list=(body.data||[]).filter(row=>typeof row.id==='string' && row.id);
  if(agentId==='codex') list=list.filter(row=>/^(gpt-|o\d|codex-)/.test(row.id)&&
    !/transcribe|audio|realtime|image|tts|embedding|moderation|search-preview|^gpt-(3|4)-/.test(row.id));
  if(claude?.gateway && list.some(row=>/claude/i.test(row.id))) list=list.filter(row=>/claude/i.test(row.id));
  return {ok:true,gateway:claude?.gateway,models:list.map(row=>({id:row.id,label:row.display_name||row.displayName||row.id,
    reasoningEfforts:agentId==='codex' && supportsOpenAIReasoning(row.id)?['low','medium','high']:[]}))};
}

let pendingAntigravityUsage;
async function readAntigravityUsage(modelId) {
  if (geminiSession!=='agy' && !await getAntigravityConfig()) return {kind:'unknown',reason:'unsupported'};
  const tool = agyTool();
  if (!tool) return { kind: 'unknown', reason: 'missing-agy' };
  if (!pendingAntigravityUsage) {
    const env=agyEnv();
    pendingAntigravityUsage = runExec(tool, ['usage', '--json'], { cwd: childCwd, timeout: 35000, env })
      .then(({ stdout }) => JSON.parse(stdout))
      .finally(() => { pendingAntigravityUsage = null; });
  }
  return antigravityQuota(await pendingAntigravityUsage, modelId);
}

// Read-only calls. Never start a turn, read tokens from the renderer or infer
// account quota from a context window or a per-minute request allowance.
async function readQuota(agentId, access, modelId) {
  const unknown = reason => ({ kind: 'unknown', reason });
  if (typeof agentId !== 'string' || typeof modelId !== 'string' || modelId.length > 256) return unknown('unsupported');
  try {
    if (agentId === 'codex') {
      if (access !== 'account-session') return unknown('access');
      const server=await getCodexAppServer();
      return codexQuota(await server.readLimits(), modelId);
    }
    if (agentId === 'gemini' && access === 'account-session') {
      return await readAntigravityUsage(modelId);
    }
    if (agentId === 'deepseek') {
      if (access !== 'api-key') return unknown('access');
      const key = await apiKey('deepseek');
      if (!key) return unknown('setup');
      const data = await fetchJson('https://api.deepseek.com/user/balance', {
        method: 'GET', redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: { authorization: `Bearer ${key}` }
      });
      return deepSeekBalance(data);
    }
    return unknown('unsupported');
  } catch {
    return unknown('error');
  }
}

async function runAgent(agentId, payload, running = new Map()) {
  const runId = payload.runId;
  const adapters = { codex: payload.access==='api-key' ? runOpenAI : runCodex, gemini: runGemini, claude: runClaude, deepseek: runDeepSeek };
  if ((payload.access && !['api-key','account-session'].includes(payload.access)) ||
      (payload.access==='account-session' && ['deepseek','claude'].includes(agentId)))
    return {ok:false,code:'unsupported',message:'Choose an available connection.'};
  if (!Object.hasOwn(adapters, agentId)) return { ok: false, code: 'unknown-agent', message: 'Unknown adapter.' };
  if (running.has(runId)) return { ok: false, code: 'duplicate', message: 'This request is already running.' };
  // Register immediately, including during startup, so even a quick Stop can cancel.
  const controller = new AbortController();
  const entry = { cancel: () => controller.abort() };
  running.set(runId, entry);
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(240000)]);
  try {
    const result = await adapters[agentId]({ ...payload, signal });
    signal.throwIfAborted();
    return result;
  } catch (error) {
    if (signal.aborted) return { ok: false, code: 'cancelled', message: controller.signal.aborted ? 'Stopped' : 'Model request timed out.' };
    return { ok: false, code: 'adapter', message: error.message || 'Model request failed.' };
  } finally {
    if (running.get(runId) === entry) running.delete(runId);
  }
}

function shutdown() {
  codexAppServer?.close();
  codexAppServer = null;
}

module.exports = { health,checkProvider,validateKey,setKeyProvider,runAgent,discoverModels,readQuota,findCodex,shutdown,parseAntigravityModels };
