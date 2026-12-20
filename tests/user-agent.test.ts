import { expect, it } from 'vitest';
import { version } from '../package.json';
import { buildUserAgent } from '../src/lib/user-agent.js';
import { VERSION } from '../src/lib/version.js';

it('keeps the CLI version in sync with package.json', () => {
  expect(VERSION).toBe(version);
});

const base = `0xarchive-cli/${version} (node/${process.versions.node}; ${process.platform}/${process.arch})`;

it('only emits fixed agent IDs and strips unsafe or empty tags', () => {
  expect(buildUserAgent(' !/', {})).toBe(base);
  expect(buildUserAgent(undefined, { REPL_ID: 'workspace' })).toBe(base);
  expect(buildUserAgent(undefined, { AI_AGENT: 'replit' })).toBe(`${base} agent/replit`);
  expect(buildUserAgent('', { OPENCODE: '0', CURSOR_EXTENSION_HOST_ROLE: 'editor' })).toBe(base);
  expect(buildUserAgent('A'.repeat(41), { CODEX_THREAD_ID: 'private' }))
    .toBe(`${base} agent/codex integration/${'a'.repeat(40)}`);
  expect(buildUserAgent(undefined, { AI_AGENT: 'private/secret' })).toBe(`${base} agent/other`);
  expect(buildUserAgent(undefined, { AI_AGENT: ' github-copilot-cli ' })).toBe(`${base} agent/copilot`);
  expect(buildUserAgent(undefined, { CLAUDECODE: '1' })).toBe(`${base} agent/claude-code`);
  expect(buildUserAgent(undefined, { CURSOR_TRACE_ID: 'private' })).toBe(`${base} agent/cursor`);
});

it.each(['DO_NOT_TRACK', 'OXARCHIVE_NO_AGENT_DETECT'])('honors %s=1', (flag) => {
  const env = { [flag]: '1', AI_AGENT: 'cursor', OXARCHIVE_INTEGRATION: 'Env._- /\r\n' };
  expect(buildUserAgent(undefined, env)).toBe(`${base} integration/env._-`);
});
