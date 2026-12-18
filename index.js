/**
 * Global Instruction — host half.
 * - Stores one profile-wide instruction + enabled flag under DSH_HOME.
 * - Injects the text as the very first system-prompt section (order -100),
 *   skipped entirely for the Strict Mode preset.
 * - Exposes a `global_instruction` agent tool and a local same-origin HTTP
 *   bridge for the plugin-page editor and the JARVIS status pill.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const name = 'global-instruction'

const BRIDGE_PATH = '/api/dsh-global-instruction/state'
const SECTION_NAME = 'global-instruction:context'
const TOOL_NAME = 'global_instruction'

function stateFile() {
  const home = process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
  return path.join(home, 'global-instruction.json')
}

export function readState() {
  try {
    const raw = JSON.parse(fs.readFileSync(stateFile(), 'utf8'))
    return {
      enabled: raw?.enabled !== false,
      instruction: typeof raw?.instruction === 'string' ? raw.instruction : '',
    }
  } catch {
    return { enabled: true, instruction: '' }
  }
}

export function writeState(state) {
  const file = stateFile()
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(state), 'utf8')
  fs.renameSync(tmp, file)
}

/** A session belongs to the Strict Mode preset: the global section must not leak into it. */
function isStrict(ctx, session) {
  try {
    const preset = ctx?.agentPresets?.presetForSession?.(session)
    return preset === 'strict' || preset?.id === 'strict'
  } catch {
    return false
  }
}

function activeText(sctx, session) {
  if (isStrict(sctx, session)) return ''
  const state = readState()
  if (!state.enabled) return ''
  return state.instruction.trim() === '' ? '' : state.instruction
}

function publicState(state) {
  return {
    enabled: state.enabled,
    instruction: state.instruction,
    length: state.instruction.length,
  }
}

function writeJson(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'referrer-policy': 'no-referrer',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(body))
}

async function readJsonBody(req) {
  // No character/size cap: the instruction is intentionally unbounded.
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  if (chunks.length === 0) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new Error('invalid JSON body')
  }
}

function localSameOrigin(req) {
  const host = req.headers.host
  if (typeof host !== 'string' || host === '') return false
  if (req.headers['sec-fetch-site'] === 'cross-site') return false
  const origin = req.headers.origin
  if (origin !== undefined) {
    try {
      if (new URL(origin).host !== host) return false
    } catch {
      return false
    }
  }
  const remote = req.socket?.remoteAddress ?? ''
  return remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1'
}

function authRejection(connection, req) {
  if (connection === undefined || connection === null) return undefined
  try {
    if (typeof connection.admit === 'function') {
      const admission = connection.admit(req)
      if (admission && typeof admission === 'object') {
        if ('rejection' in admission) return admission.rejection
        if ('peer' in admission) return undefined
      }
      return 503
    }
    if (typeof connection.requestRejection === 'function') {
      return connection.requestRejection(req) ?? undefined
    }
  } catch {
    return 503
  }
  return undefined
}

export function apply(ctx) {
  // 1. Prompt injection, above every other non-strict section.
  ctx.inject(['systemPrompt', 'agentPresets'], (sctx) => {
    sctx.effect(
      () =>
        sctx.systemPrompt.section({
          name: SECTION_NAME,
          order: -100,
          interpolate: false,
          text: (assemble) => activeText(sctx, assemble?.session),
        }),
      'global-instruction: top prompt section',
    )
  })

  // 2. Agent tool: read / update / toggle the shared instruction.
  ctx.inject(['tools'], (sctx) => {
    sctx.effect(
      () =>
        sctx.tools.register({
          name: TOOL_NAME,
          description:
            'Read, replace, or toggle the profile-global instruction that is placed above all other ' +
            'system-prompt sections for every non-Strict session. Actions: "get" returns the current ' +
            'state; "set" replaces the instruction text (and optionally the enabled flag); "toggle" ' +
            'flips the enabled flag. The text has no character limit and applies to the next model step.',
          parameters: {
            type: 'object',
            properties: {
              action: {
                type: 'string',
                enum: ['get', 'set', 'toggle'],
                description: 'Operation to perform.',
              },
              instruction: {
                type: 'string',
                description: 'Replacement instruction text (required for set). Empty string is allowed.',
              },
              enabled: {
                type: 'boolean',
                description: 'Optional enabled flag to apply together with set.',
              },
            },
            required: ['action'],
            additionalProperties: false,
          },
          output: {
            schema: {
              type: 'object',
              properties: {
                enabled: { type: 'boolean' },
                length: { type: 'number' },
                instruction: { type: 'string' },
              },
            },
            render(args, value) {
              const state = value && typeof value === 'object' ? value : {}
              const flag = state.enabled ? 'ON' : 'OFF'
              const body = typeof state.instruction === 'string' ? state.instruction : ''
              return [
                {
                  type: 'text',
                  text:
                    `Global Instruction: ${flag} (${Number(state.length) || 0} chars)\n` +
                    '---\n' +
                    (body === '' ? '(empty)' : body),
                },
              ]
            },
          },
          host: 'independent',
          async execute(args, exec) {
            const input = args && typeof args === 'object' ? args : {}
            const current = readState()
            if (input.action === 'get') return publicState(current)
            if (input.action === 'toggle') {
              const next = { enabled: !current.enabled, instruction: current.instruction }
              writeState(next)
              return publicState(next)
            }
            if (input.action === 'set') {
              if (typeof input.instruction !== 'string') {
                throw new Error('set requires an "instruction" string')
              }
              const next = {
                enabled: typeof input.enabled === 'boolean' ? input.enabled : current.enabled,
                instruction: input.instruction,
              }
              writeState(next)
              return publicState(next)
            }
            throw new Error('action must be one of: get, set, toggle')
          },
        }),
      'global-instruction: agent tool',
    )
  })

  // 3. Local HTTP bridge for the plugin page editor and the JARVIS pill.
  ctx.inject(['webServer'], (sctx) => {
    let connectionContext = sctx
    if (typeof sctx.inject === 'function') {
      sctx.inject(['connection.authentication'], (actx) => {
        connectionContext = actx
        actx.effect(() => () => {
          if (connectionContext === actx) connectionContext = sctx
        }, 'global-instruction: bridge auth context')
      })
    }
    sctx.effect(
      () =>
        sctx.get('webServer').register({
          kind: 'exact',
          path: BRIDGE_PATH,
          handler: async (req, res) => {
            if (!localSameOrigin(req)) {
              writeJson(res, 403, { ok: false, error: 'requests must come from the local GUI' })
              return
            }
            let connection
            try {
              connection = connectionContext.get('connection')
            } catch {
              connection = undefined
            }
            const rejection = authRejection(connection, req)
            if (rejection !== undefined) {
              writeJson(res, rejection, { ok: false, error: 'host authentication required' })
              return
            }
            if (req.method === 'GET') {
              writeJson(res, 200, { ok: true, ...publicState(readState()) })
              return
            }
            if (req.method !== 'POST') {
              writeJson(res, 405, { ok: false, error: 'method not allowed' })
              return
            }
            let body
            try {
              body = await readJsonBody(req)
            } catch (error) {
              writeJson(res, 400, { ok: false, error: String(error?.message ?? error) })
              return
            }
            const current = readState()
            const next = { ...current }
            if (typeof body.instruction === 'string') next.instruction = body.instruction
            if (typeof body.enabled === 'boolean') next.enabled = body.enabled
            try {
              writeState(next)
            } catch (error) {
              writeJson(res, 500, { ok: false, error: `could not save: ${error?.message ?? error}` })
              return
            }
            writeJson(res, 200, { ok: true, saved: true, ...publicState(next) })
          },
        }),
      'global-instruction: state bridge',
    )
  })
}

export default apply
