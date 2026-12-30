import { storeJson } from './fileModels/store.json'
import { i18n } from './i18n'
import { sdk } from './sdk'
import {
  hashPassword,
  ASSETS_PATH,
  DB_USER,
  appEnv,
  appMounts,
  dbMounts,
  dropDependentKeys,
  existingKeyIds,
  postgresEnv,
  sqlOn,
  uiPort,
  withDependentKeyLock,
  withOwnerPasswordLock,
} from './utils'

export const main = sdk.setupMain(async ({ effects }) => {
  console.info(i18n('Starting AirTrail'))

  const postgresPassword = await storeJson
    .read((s) => s.postgresPassword)
    .const(effects)
  if (!postgresPassword) {
    throw new Error('store.json is missing its generated database password')
  }

  const owner = await storeJson
    .read((s) => ({ username: s.ownerUsername, password: s.ownerPassword }))
    .once()
  if (!owner?.username || !owner.password) {
    throw new Error('No owner account has been set up')
  }
  // The pending password setup applied in this run, for owner-applied to clear.
  let applied: string | undefined

  const env = appEnv(postgresPassword)

  const postgresSub = sdk.SubContainer.of(
    effects,
    { imageId: 'postgres' },
    dbMounts,
    'postgres',
  )
  const appSub = sdk.SubContainer.of(
    effects,
    { imageId: 'airtrail' },
    appMounts,
    'airtrail',
  )

  return (
    sdk.Daemons.of(effects)
      .addDaemon('postgres', {
        subcontainer: postgresSub,
        exec: {
          command: sdk.useEntrypoint(['-c', 'listen_addresses=127.0.0.1']),
          env: postgresEnv(postgresPassword),
        },
        ready: {
          display: null,
          fn: async () => {
            const { exitCode } = await postgresSub.exec([
              'pg_isready',
              '-q',
              '-h',
              '127.0.0.1',
              '-U',
              DB_USER,
              '-t',
              '15',
            ])
            return exitCode === 0
              ? { result: 'success', message: null }
              : {
                  result: 'failure',
                  message: i18n('The database is not accepting connections'),
                }
          },
        },
        requires: [],
      })
      .addOneshot('migrate', {
        subcontainer: appSub,
        exec: { command: ['node', 'docker/migrate.js'], cwd: '/app', env },
        requires: ['postgres'],
      })
      // Reads the store when it runs, under the lock Set Owner Password takes, so neither overwrites the other.
      .addOneshot('setup', {
        subcontainer: appSub,
        exec: {
          fn: (sub) =>
            withOwnerPasswordLock(async () => {
              const s = await storeJson.read().once()
              applied = s?.ownerPasswordPending ? s.ownerPassword : undefined
              const res = await sub.exec(
                ['node', `${ASSETS_PATH}/accounts.mjs`],
                {
                  cwd: '/app',
                  env: {
                    ...env,
                    STARTOS_TASK: 'set-owner',
                    STARTOS_USERNAME: s?.ownerUsername,
                    STARTOS_PASSWORD_HASH: s?.ownerPassword
                      ? await hashPassword(s.ownerPassword)
                      : undefined,
                    STARTOS_APPLY: applied ? 'true' : 'false',
                  },
                },
              )
              if (res.stdout.toString()) console.log(res.stdout.toString())
              if (res.stderr.toString()) console.error(res.stderr.toString())
              if (res.exitCode !== 0) {
                throw new Error(`accounts.mjs exited with ${res.exitCode}`)
              }
              return null
            }),
        },
        requires: ['migrate'],
      })
      .addOneshot('owner-applied', {
        subcontainer: null,
        exec: {
          fn: async () => {
            if (applied) {
              await storeJson.update(effects, (s) =>
                s && s.ownerPassword === applied
                  ? {
                      ...s,
                      dependentKeys: s.dependentKeys ?? [],
                      ownerPasswordPending: false,
                    }
                  : null,
              )
            }
            return null
          },
        },
        requires: ['setup'],
      })
      // Forgets keys of uninstalled services, and records whose key a user deleted in AirTrail.
      .addOneshot('reconcile-dependent-keys', {
        subcontainer: postgresSub,
        exec: {
          fn: () =>
            withDependentKeyLock(async () => {
              const sql = sqlOn(postgresSub, postgresPassword)
              const installed = new Set(await sdk.getInstalledPackages(effects))
              await dropDependentKeys(
                effects,
                sql,
                (k) => !installed.has(k.packageId),
              )
              const keyIds = (
                (await storeJson.read((s) => s.dependentKeys).once()) ?? []
              ).flatMap((k) => (k.keyId ? [k.keyId] : []))
              const live = new Set(await existingKeyIds(sql, keyIds))
              await dropDependentKeys(
                effects,
                sql,
                (k) => !!k.keyId && !live.has(k.keyId),
              )
              return null
            }),
        },
        requires: ['owner-applied'],
      })
      .addDaemon('airtrail', {
        subcontainer: appSub,
        exec: {
          command: sdk.useEntrypoint(),
          cwd: '/app',
          env,
        },
        ready: {
          display: i18n('Web Interface'),
          gracePeriod: 300_000,
          // AirTrail opens its port only after its first data download, finished or failed.
          fn: () =>
            sdk.healthCheck.checkPortListening(effects, uiPort, {
              successMessage: i18n('The web interface is ready'),
              errorMessage: i18n('The web interface is not ready'),
            }),
        },
        requires: ['owner-applied'],
      })
  )
})
