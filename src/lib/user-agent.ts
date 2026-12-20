import { version } from '../../package.json';

// Environment signals from @vercel/detect-agent. Never forward raw values.
const agents = new Map([
  ['claude-code', 'claude-code'], ['claude', 'claude-code'],
  ['cursor', 'cursor'], ['cursor-cli', 'cursor'], ['codex', 'codex'],
  ['gemini-cli', 'gemini-cli'], ['gemini', 'gemini-cli'], ['opencode', 'opencode'],
  ['augment', 'augment'], ['augment-cli', 'augment'], ['replit', 'replit'],
  ['devin', 'devin'], ['windsurf', 'windsurf'], ['copilot', 'copilot'],
  ['github-copilot', 'copilot'], ['github-copilot-cli', 'copilot'],
]);

function detectAgent(env: NodeJS.ProcessEnv): string | undefined {
  if (env.DO_NOT_TRACK === '1' || env.OXARCHIVE_NO_AGENT_DETECT === '1') return;
  const name = env.AI_AGENT?.trim().toLowerCase();
  if (name) return agents.get(name) ?? 'other';
  if (env.CURSOR_TRACE_ID || env.CURSOR_AGENT || env.CURSOR_EXTENSION_HOST_ROLE === 'agent-exec') return 'cursor';
  if (env.GEMINI_CLI) return 'gemini-cli';
  if (env.CODEX_SANDBOX || env.CODEX_CI || env.CODEX_THREAD_ID) return 'codex';
  if (env.AUGMENT_AGENT) return 'augment';
  if (env.OPENCODE === '1' || env.OPENCODE_CLIENT) return 'opencode';
  if ((env.CLAUDECODE || env.CLAUDE_CODE) && !env.CLAUDE_CODE_IS_COWORK) return 'claude-code';
  if (env.COPILOT_CLI || env.COPILOT_AGENT_SESSION_ID) return 'copilot';
}

export function buildUserAgent(integration?: string, env = process.env): string {
  const agent = detectAgent(env);
  const tag = (integration ?? env.OXARCHIVE_INTEGRATION ?? '')
    .replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 40).toLowerCase();
  const base = `0xarchive-cli/${version} (node/${process.versions.node}; ${process.platform}/${process.arch})`;
  return base + (agent ? ` agent/${agent}` : '') + (tag ? ` integration/${tag}` : '');
}

// One selection per command, shared by SDK-backed and direct REST calls.
let selected: string | undefined;

export function configureUserAgent(options: { integration?: string; userAgent?: string }): void {
  selected = options.userAgent ?? buildUserAgent(options.integration);
}

export function cliUserAgent(): string {
  return selected ?? buildUserAgent();
}
