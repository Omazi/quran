import { deviceAccountService, deviceAnonymousAuth, type AccountService } from '@/data/auth';
import {
  createAccountProfileGateway,
  createSupabaseRest,
  type AccountProfileGateway,
} from '@/data/social';
import { readBuildEnvironment, readSupabaseConfig } from '@/data/sync';

export interface AccountWiring {
  /** Null where the phone has no account (no project in the build, no keychain: the web). */
  readonly service: AccountService | null;
  readonly profiles: AccountProfileGateway | null;
}

let wiring: AccountWiring | undefined;

/**
 * The account flow of this phone: the same session as the Proches tab and the sync
 * (`deviceAnonymousAuth`), the profile on the project with that session's token.
 */
export function deviceAccountWiring(): AccountWiring {
  if (wiring === undefined) {
    const device = deviceAnonymousAuth();
    const config = readSupabaseConfig(readBuildEnvironment());
    wiring = {
      service: deviceAccountService(),
      profiles:
        device === null || config === null
          ? null
          : createAccountProfileGateway({
              rest: createSupabaseRest({ config, getAccessToken: device.getAccessToken }),
              myId: async () => (await device.current())?.userId ?? null,
            }),
    };
  }
  return wiring;
}
