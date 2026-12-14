import { lifecycle, type Hooks, type Mode, type Platform } from './lifecycle'
import { connectCrazy } from './crazy'
import { connectYandex } from './yandex'
export type { Hooks, Mode, Platform } from './lifecycle'

declare const __WG_V2_HOST__: Mode

/** Build-time constants keep SDK URLs out of standalone and Basic builds. */
export async function connectPlatform(hooks: Hooks): Promise<Platform> {
  const connection = lifecycle(__WG_V2_HOST__, hooks)
  try {
    if (__WG_V2_HOST__ === 'crazy') await connectCrazy(connection)
    if (__WG_V2_HOST__ === 'yandex') await connectYandex(connection)
  } catch {
    hooks.warning('sdk')
  }
  return connection.host
}
